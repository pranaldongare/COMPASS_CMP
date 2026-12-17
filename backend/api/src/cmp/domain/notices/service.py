"""Notice authoring and publication.

Publication is the moment the platform makes a promise it must keep. In one
transaction it validates every Rule 3 element, generates `recipients_text` from
the project's sites, computes a sha256 per language rendition, and marks the
notice published. After that the text is immutable - the database refuses an edit
(migration 0002) and this module offers no path to one.

`content_hash` is what makes INV-4 work. Each consent artefact copies the hash of
the exact rendition served, so "show me what she agreed to" is answerable from
the artefact alone, and a later correction cannot silently repoint her record at
words she never saw.
"""

from __future__ import annotations

import re
import secrets
from datetime import UTC, datetime
from typing import Any

from cmp.core.enums import LanguageCode
from cmp.core.errors import Conflict, NotFound, NoticeImmutable, NoticeIncomplete, ValidationFailed
from cmp.core.logging import get_logger
from cmp.core.security import content_hash
from cmp.db.repositories import consent as consent_repo
from cmp.db.repositories import notices as repo
from cmp.db.repositories import projects as project_repo
from cmp.db.repositories import registry as registry_repo
from cmp.db.sql import Conn
from cmp.domain.audit import service as audit
from cmp.domain.audit.service import Event
from cmp.validation import choice

log = get_logger("cmp.notices")

DRAFT_STATES = ("draft", "approved")


def _slug(text: str, *, limit: int = 20) -> str:
    """A short, stable, upper-case token from a project name.

    Only the characters `notice_code` accepts survive; runs of anything else
    collapse to a single dash.

    Truncation happens on word boundaries, not mid-word. "Fix Verification Study"
    becoming FIX-VERIFICATION reads as an abbreviation somebody chose;
    FIX-VERIFICATION-S reads as a bug, and the code is going to appear on
    printed consent records.
    """
    words = [w for w in re.split(r"[^A-Za-z0-9]+", text.upper()) if w]
    if not words:
        return "NOTICE"

    # The first word is taken whatever its length, then cut to the limit: a
    # project named after one very long word still has to produce a code, and a
    # cut there is better than an empty slug.
    out = [words[0][:limit]]
    used = len(out[0])

    for word in words[1:]:
        cost = len(word) + 1  # the joining dash
        if used + cost > limit:
            break
        out.append(word)
        used += cost

    return "-".join(out)


async def generate_code(conn: Conn, *, project_name: str, prefix: str = "NTC") -> str:
    """Mint a notice code nobody has to think about.

    A notice code is an internal identifier that has to be stable across versions
    and unique across the platform. Asking a DPO to invent one is asking them to
    do a uniqueness check in their head; they cannot see the other projects'
    codes, so the only feedback they get is a constraint violation on submit.

    The shape is NTC-<project>-<year>, with a numeric suffix only where that is
    already taken. The suffix is a collision breaker, not a version: versions live
    in `notice.version` and share the code.

    An HR activity's notice is `HR-<activity>-<year>` (open point F-6): codes
    are unique across both offices, and an office's session cannot see the
    other's to step around them, so each office mints in its own namespace.
    """
    base = f"{prefix}-{_slug(project_name)}-{datetime.now(UTC).year}"

    if await repo.max_version(conn, base) == 0:
        return base

    # Bounded rather than a while-true. The base is the project name's first
    # words, so different projects whose names start alike share it - which is
    # how one base came to hold twenty-six codes (2026-10-09). Past the numbers,
    # a short random suffix, checked like the rest.
    for suffix in range(2, 27):
        candidate = f"{base}-{suffix}"
        if await repo.max_version(conn, candidate) == 0:
            return candidate
    for _ in range(5):
        candidate = f"{base}-{secrets.token_hex(2).upper()}"
        if await repo.max_version(conn, candidate) == 0:
            return candidate

    raise ValidationFailed(
        "Could not generate a unique notice code for this project. Give one explicitly.",
        field="notice_code",
    )


async def create(
    conn: Conn,
    *,
    project_uuid: str,
    actor_id: int,
    role: str,
    withdraw_url: str,
    exercise_rights_url: str,
    board_complaint_url: str,
    dpo_contact: str,
    applicable_to: str | None = None,
    note: str | None = None,
    notice_code: str | None = None,
    change_class: str | None = None,
    language_code: str | None = None,
    rendered_text: str | None = None,
) -> dict[str, Any]:
    """Create a draft notice, optionally with its first rendition already in it.

    `notice_code` is generated when omitted - see `generate_code`.

    `rendered_text` is the notice a data subject actually reads. Accepting it here
    means one screen instead of two: a DPO who has the text in front of them can
    put it in without first saving an empty shell and then hunting for the
    language editor.
    """
    project = await project_repo.require(conn, project_uuid, role=role, user_id=actor_id)

    code = notice_code or await generate_code(conn, project_name=project["project_name"])
    # A code names one project's notice through its versions. Another
    # project's code would make this the next version of *their* notice, and
    # publishing it would replace their notice rather than this project's.
    owners = await repo.projects_of_code(conn, code)
    if owners and owners != {project["project_id"]}:
        raise Conflict(
            f"{code} is another project's notice code. Leave the code empty to have "
            "one generated, or use this project's own.",
            code="notice_code_taken",
            field="notice_code",
        )
    version = await repo.max_version(conn, code) + 1

    notice = await repo.create(
        conn,
        project_id=project["project_id"],
        notice_code=code,
        version=version,
        withdraw_url=withdraw_url,
        exercise_rights_url=exercise_rights_url,
        board_complaint_url=board_complaint_url,
        dpo_contact=dpo_contact,
        applicable_to=applicable_to,
        note=note,
        change_class=change_class,
    )
    await audit.record(
        conn,
        event=Event.NOTICE_CREATED,
        entity_type="notice",
        entity_id=notice["notice_id"],
        detail={
            "project": project_uuid,
            "notice_code": code,
            "version": version,
            "code_generated": notice_code is None,
        },
    )

    if rendered_text and rendered_text.strip():
        await set_language(
            conn,
            notice_id=notice["notice_id"],
            language_code=language_code or "english",
            rendered_text=rendered_text,
            actor_id=actor_id,
        )
        notice = await repo.by_id(conn, notice["notice_id"]) or notice

    return notice


async def copy_from(
    conn: Conn,
    *,
    project_uuid: str,
    source_notice_uuid: str,
    actor_id: int,
    role: str,
) -> dict[str, Any]:
    """Start a project's notice from one that already exists.

    A copy, never a shared row. `notice.project_id` is single-valued and the
    consent artefact records which notice was served, so two projects pointing at
    one notice would make "which text did she agree to, for which project"
    unanswerable. Copying keeps every artefact pointing at exactly one notice.

    Purposes and language renditions come across. Approvals do not: a lawyer
    approved that text for that project's recipients, and carrying the approval
    over would launder a sign-off nobody gave.
    """
    project = await project_repo.require(conn, project_uuid, role=role, user_id=actor_id)
    source = await repo.by_uuid(conn, source_notice_uuid, role=role, user_id=actor_id)
    if not source:
        # Outside the caller's own projects, a notice whose text the Privacy
        # Office has approved is still a starting point - the picker offers
        # every one (`repo.copy_sources`). Anything else stays its project's.
        source = await repo.copy_source(conn, source_notice_uuid)
    if not source:
        raise NotFound("Notice")

    code = await generate_code(conn, project_name=project["project_name"])
    notice = await repo.create(
        conn,
        project_id=project["project_id"],
        notice_code=code,
        version=1,
        withdraw_url=source["withdraw_url"],
        exercise_rights_url=source["exercise_rights_url"],
        board_complaint_url=source["board_complaint_url"],
        dpo_contact=source["dpo_contact"],
        # The audience and the collector's note travel with the copy: a notice
        # copied for a second project addresses the same people and needs the
        # same instruction, and re-answering both from memory is how they drift.
        applicable_to=source["applicable_to"],
        note=source["note"],
        change_class=None,
    )

    # The Rule 3(b) narrowing travels with the purposes: a copy that dropped it
    # would itemise more than the notice it came from, a widening nobody chose.
    await repo.copy_purposes(
        conn, from_notice_id=source["notice_id"], to_notice_id=notice["notice_id"]
    )
    purposes = await repo.purposes_of(conn, notice["notice_id"])

    languages = await repo.languages_of(conn, source["notice_id"], with_text=True)
    for language in languages:
        await set_language(
            conn,
            notice_id=notice["notice_id"],
            language_code=language["language_code"],
            rendered_text=language["rendered_text"],
            actor_id=actor_id,
        )

    await audit.record(
        conn,
        event=Event.NOTICE_CREATED,
        entity_type="notice",
        entity_id=notice["notice_id"],
        detail={
            "project": project_uuid,
            "notice_code": code,
            "copied_from": source_notice_uuid,
            "purposes": len(purposes),
            "languages": len(languages),
        },
    )
    return await repo.by_id(conn, notice["notice_id"]) or notice


async def delete_draft(conn: Conn, notice: dict[str, Any]) -> None:
    """Delete a notice that never reached anyone (testing, 2026-12-11).

    Only one still being written: never published, with no consent link minted
    against it and no consent given under it. Anything else is evidence - a
    data principal was, or could have been, shown it - and stays. A published
    notice is replaced by a new version, not deleted.
    """
    locked = await repo.lock(conn, notice["notice_id"])
    if locked["status"] not in DRAFT_STATES or notice.get("published_at"):
        raise Conflict(
            "Only a draft notice can be deleted. Start a new version to change a published one.",
            code="notice_not_draft",
        )
    blockers = await repo.delete_blockers(conn, notice["notice_id"])
    if blockers["links"] or blockers["consents"] or blockers["is_current"]:
        raise Conflict(
            "This notice has been used - a consent link or a consent points at it - "
            "so it is kept as evidence.",
            code="notice_in_use",
        )
    await repo.delete_draft(conn, notice["notice_id"])
    await audit.record(
        conn,
        event=Event.NOTICE_DELETED,
        entity_type="notice",
        entity_id=notice["notice_id"],
        detail={
            "notice_code": locked["notice_code"],
            "version": locked["version"],
            "project": str(notice.get("project_uuid") or ""),
        },
    )


async def new_version(
    conn: Conn, *, source: dict[str, Any], actor_id: int, role: str
) -> dict[str, Any]:
    """A draft of the next version, starting from this one (testing, 2026-12-11).

    The same code, so publishing it supersedes the version in force and moves
    its live links (`publish`). Purposes, renditions and links carry over; the
    approvals do not, as with a copy. One draft per code at a time: two would
    race to supersede the same version.
    """
    if source["status"] == "superseded":
        # A later version corrected this one; drafting from it would bring
        # back the words that were corrected away.
        raise Conflict(
            "A later version replaced this notice. Start from the version in force.",
            code="notice_superseded",
        )
    if source["status"] != "published":
        raise Conflict("This notice is still a draft - edit it instead.", code="notice_is_draft")
    # One caller at a time per code: two clicks would both see no draft and
    # race to the same version number.
    await repo.lock_code(conn, source["notice_code"])
    open_draft = await repo.open_draft_of_code(conn, source["notice_code"])
    if open_draft:
        raise Conflict(
            f"Version {open_draft['version']} of {source['notice_code']} is already "
            "being drafted. Finish or delete it first.",
            code="draft_exists",
            details={"notice_uuid": str(open_draft["notice_uuid"])},
        )
    refs = await repo.template_refs(conn, source["notice_id"])
    version = await repo.max_version(conn, source["notice_code"]) + 1
    notice = await repo.create(
        conn,
        project_id=source["project_id"],
        notice_code=source["notice_code"],
        version=version,
        withdraw_url=source["withdraw_url"],
        exercise_rights_url=source["exercise_rights_url"],
        board_complaint_url=source["board_complaint_url"],
        dpo_contact=source["dpo_contact"],
        applicable_to=source["applicable_to"],
        note=source["note"],
        change_class=None,
        template_id=refs["template_id"],
        template_version_id=refs["template_version_id"],
    )
    # The Rule 3(b) narrowing travels with the purposes: a copy that dropped it
    # would itemise more than the notice it came from, a widening nobody chose.
    await repo.copy_purposes(
        conn, from_notice_id=source["notice_id"], to_notice_id=notice["notice_id"]
    )
    languages = await repo.languages_of(conn, source["notice_id"], with_text=True)
    for language in languages:
        await set_language(
            conn,
            notice_id=notice["notice_id"],
            language_code=language["language_code"],
            rendered_text=language["rendered_text"],
            actor_id=actor_id,
        )
    await audit.record(
        conn,
        event=Event.NOTICE_CREATED,
        entity_type="notice",
        entity_id=notice["notice_id"],
        detail={
            "notice_code": source["notice_code"],
            "version": version,
            "new_version_of": str(source["notice_uuid"]),
        },
    )
    return await repo.by_id(conn, notice["notice_id"]) or notice


async def _require_draft(conn: Conn, notice_id: int) -> dict[str, Any]:
    locked = await repo.lock(conn, notice_id)
    if locked["status"] not in DRAFT_STATES:
        raise NoticeImmutable(
            "A published notice cannot be edited. Create a new version.",
            details={"status": locked["status"]},
        )
    return locked


async def update(conn: Conn, *, notice_id: int, **fields: Any) -> dict[str, Any]:
    await _require_draft(conn, notice_id)
    updated = await repo.update_draft(conn, notice_id, **fields)
    await audit.record(
        conn,
        event=Event.NOTICE_UPDATED,
        entity_type="notice",
        entity_id=notice_id,
        detail={"fields": sorted(k for k, v in fields.items() if v is not None)},
    )
    return updated


async def attach_purpose(
    conn: Conn,
    *,
    notice_id: int,
    purpose_uuid: str,
    display_order: int = 0,
    is_mandatory: bool = False,
    allow_draft: bool = False,
) -> dict[str, Any]:
    """Put a purpose on a draft notice.

    `allow_draft` exists for one caller: the document importer, which creates a
    notice and its purposes together out of an uploaded file. Those purposes
    arrive as drafts, because activating a purpose is the DPO's act and an R&D
    User who could do it by uploading a file would be approving their own.

    Attaching them anyway is what stops that being a deadlock. The notice is
    assembled by whoever wrote it and cannot *publish* until the DPO has
    activated every purpose on it - exactly the shape a language rendition
    already has, where R&D supplies the text and it blocks publication until it
    is legally approved. `checklist` is where that block lives.
    """
    await _require_draft(conn, notice_id)

    purpose = await registry_repo.purpose_by_uuid(conn, purpose_uuid)
    if not purpose:
        raise NotFound("Purpose")
    permitted = {"active", "draft"} if allow_draft else {"active"}
    if purpose["status"] not in permitted:
        raise ValidationFailed(
            "Only an active purpose may be attached to a notice",
            field="purpose_uuid",
            details={"status": purpose["status"]},
        )

    row = await repo.attach_purpose(
        conn,
        notice_id=notice_id,
        purpose_id=purpose["purpose_id"],
        display_order=display_order,
        is_mandatory=is_mandatory,
    )
    await audit.record(
        conn,
        event=Event.NOTICE_PURPOSE_ATTACHED,
        entity_type="notice_purpose",
        entity_id=row["notice_purpose_id"],
        detail={"notice_id": notice_id, "purpose": purpose_uuid, "is_mandatory": is_mandatory},
    )
    return row


async def detach_purpose(conn: Conn, *, notice_id: int, purpose_uuid: str) -> None:
    await _require_draft(conn, notice_id)
    purpose = await registry_repo.purpose_by_uuid(conn, purpose_uuid)
    if not purpose:
        raise NotFound("Purpose")

    removed = await repo.detach_purpose(conn, notice_id=notice_id, purpose_id=purpose["purpose_id"])
    if not removed:
        raise NotFound("Purpose on this notice")
    await audit.record(
        conn,
        event=Event.NOTICE_PURPOSE_DETACHED,
        entity_type="notice_purpose",
        entity_id=purpose["purpose_id"],
        detail={"notice_id": notice_id, "purpose": purpose_uuid},
        # The row is gone; whose it was is the notice's.
        office_of=("notice", notice_id),
    )


async def set_language(
    conn: Conn, *, notice_id: int, language_code: str, rendered_text: str, actor_id: int
) -> dict[str, Any]:
    """Store a rendition and its hash.

    Re-uploading a rendition clears its approval: text that changed after a
    lawyer signed it off has not been signed off.
    """
    language = choice(LanguageCode, language_code, field="language_code")
    await _require_draft(conn, notice_id)
    digest = content_hash(rendered_text)

    row = await repo.upsert_language(
        conn,
        notice_id=notice_id,
        language_code=language.value,
        rendered_text=rendered_text,
        content_hash=digest,
        created_by=actor_id,
    )
    await audit.record(
        conn,
        event=Event.NOTICE_LANGUAGE_ADDED,
        entity_type="notice_language",
        entity_id=row["notice_language_id"],
        detail={"notice_id": notice_id, "language": language_code, "sha256": digest},
    )
    return row


async def approve_language(
    conn: Conn, *, notice_id: int, language_code: str, actor_id: int
) -> dict[str, Any]:
    """Approval is per language, not once per notice.

    A DPO who reads English and approves eight renditions has approved one.
    A published notice's approvals are part of what was served, and stay.
    """
    language_code = choice(LanguageCode, language_code, field="language_code").value
    await _require_draft(conn, notice_id)
    row = await repo.approve_language(
        conn, notice_id=notice_id, language_code=language_code, approved_by=actor_id
    )
    if not row:
        raise NotFound("Language rendition")

    await audit.record(
        conn,
        event=Event.NOTICE_LANGUAGE_APPROVED,
        entity_type="notice_language",
        entity_id=notice_id,
        detail={"language": language_code, "sha256": row["content_hash"]},
    )
    return row


async def checklist(conn: Conn, notice_id: int) -> dict[str, Any]:
    """Exactly what is blocking publication.

    The UI shows a list, not a failed submit. Every item names the thing the
    reader has to go and fix, in the words the screen uses for it, so a line can
    be read by whoever is blocked and linked to by whatever is showing it. It
    used to name the database column instead, which told a DPO that
    `board_complaint_url is empty` about a field their screen calls the Board
    complaint URL.
    """
    notice = await repo.by_id(conn, notice_id)
    if not notice:
        raise NotFound("Notice")

    purposes = await repo.purposes_of(conn, notice_id)
    languages = await repo.languages_of(conn, notice_id)
    # Deliberately unfiltered. The recipient list is what a data principal
    # reads, and one that named only the places its reader runs would be a
    # notice that lied to her about where her data goes.
    sites = await project_repo.list_sites(conn, notice["project_id"])

    blocking: list[str] = []

    for field, label in (
        ("withdraw_url", "the withdrawal URL is missing"),
        ("exercise_rights_url", "the rights URL is missing"),
        ("board_complaint_url", "the Board complaint URL is missing"),
        ("dpo_contact", "the DPO contact is missing"),
    ):
        if not (notice.get(field) or "").strip():
            blocking.append(label)

    # Who the notice addresses. Not one of the URL checks above because it is a
    # choice from a fixed set rather than free text, so "empty after trimming"
    # is not the question - it is either answered or it is not.
    if not notice.get("applicable_to"):
        blocking.append("the notice does not say who it addresses")

    if not purposes:
        blocking.append("no purposes are attached")
    if not languages:
        blocking.append("the notice has no text yet")

    # A purpose that arrived with an uploaded notice document is a draft until
    # the DPO activates it. Blocking here rather than at attachment is what lets
    # an R&D User assemble the notice from the document without also being able
    # to approve the purposes in it.
    for purpose in purposes:
        if purpose["status"] != "active":
            blocking.append(
                f"the purpose {purpose['purpose_code']} is {purpose['status']}, not activated"
            )

    for lang in languages:
        if lang["approved_at"] is None:
            blocking.append(f"the {lang['language_code']} text is not legally approved")

    if notice["status"] in ("published", "superseded"):
        blocking.append(f"this notice is already {notice['status']}")

    # A site is deliberately NOT blocking. Sites are the R&D User's to add - they
    # know where collection will actually happen - and a notice can be lawful and
    # complete before any site exists. Requiring one here made the DPO invent a
    # placeholder site to get past their own screen, which is worse than an empty
    # recipients line: it puts a fiction in the notice a data subject reads.
    # The count is still reported so the DPO can see the gap and chase it.

    return {
        "publishable": not blocking,
        "blocking": blocking,
        "purpose_count": len(purposes),
        "language_count": len(languages),
        "approved_language_count": sum(1 for x in languages if x["approved_at"]),
        "site_count": len(sites),
    }


async def publish(conn: Conn, *, notice_id: int, actor_id: int) -> dict[str, Any]:
    """One transaction: validate -> generate recipients -> freeze hashes -> publish."""
    locked = await repo.lock(conn, notice_id)
    if locked["status"] in ("published", "superseded"):
        raise NoticeImmutable("This notice is already published")

    state = await checklist(conn, notice_id)
    if not state["publishable"]:
        raise NoticeIncomplete(
            state["blocking"][0],
            details={"blocking": state["blocking"]},
        )

    recipients = await repo.recipients_text(conn, locked["project_id"])

    # Recompute every hash from the stored text at the moment of publication.
    # Trusting a hash computed at upload time would freeze a digest of text that
    # may have been replaced since.
    languages = await repo.languages_of(conn, notice_id, with_text=True)
    for lang in languages:
        recomputed = content_hash(lang["rendered_text"])
        if recomputed != lang["content_hash"]:
            raise Conflict(
                f"Stored hash for '{lang['language_code']}' does not match its text",
                code="notice_hash_mismatch",
            )

    # One notice is in force on a project. Publishing this one supersedes
    # whichever other is published on the project - a later version of the
    # same code, or a notice that arrived under a code of its own ("New
    # notice", "Use an existing notice", an upload). Before this, only the
    # same code was superseded, and a second notice left two in force.
    # Superseded first: the database allows one published notice per project.
    replaced = [
        prior
        for prior in await repo.list_for_project(conn, locked["project_id"])
        if prior["notice_id"] != notice_id and prior["status"] == "published"
    ]
    for prior in replaced:
        await repo.supersede(conn, prior["notice_id"])
        await audit.record(
            conn,
            event=Event.NOTICE_SUPERSEDED,
            entity_type="notice",
            entity_id=prior["notice_id"],
            detail={"superseded_by": notice_id},
        )

    published = await repo.publish(
        conn, notice_id, recipients_text=recipients, approved_by=actor_id
    )
    await project_repo.set_current_notice(conn, locked["project_id"], notice_id)
    # The replaced notice's live links now serve this one (decided with the
    # product owner, 2026-09-29); consents already given keep their notice.
    links_moved = await consent_repo.move_links_to_notice(
        conn,
        from_notice_ids=[int(prior["notice_id"]) for prior in replaced],
        to_notice_id=notice_id,
    )

    await audit.record(
        conn,
        event=Event.NOTICE_PUBLISHED,
        entity_type="notice",
        entity_id=notice_id,
        detail={
            "notice_code": locked["notice_code"],
            "version": locked["version"],
            "languages": {x["language_code"]: x["content_hash"] for x in languages},
            "recipients_text": recipients,
            "replaced": [str(prior["notice_uuid"]) for prior in replaced],
            "links_moved": links_moved,
        },
    )
    log.info(
        "notice.published",
        notice_id=notice_id,
        version=locked["version"],
        languages=len(languages),
    )
    return published


async def publish_current(conn: Conn, *, project_id: int, actor_id: int) -> dict[str, Any] | None:
    """Publish the project's draft notice as part of in_draft -> under_process.

    Called by the transition, so publication and the status change share one
    transaction: a project cannot end up under process with an unpublished notice.

    The postcondition is *the project has a published notice*, not *this call
    published one*. A DPO who published the notice from the notice screen before
    moving the project has already satisfied it, and refusing the transition then
    would be the system insisting on its own preferred order of operations.
    """
    notices = await repo.list_for_project(conn, project_id)
    drafts = [n for n in notices if n["status"] in DRAFT_STATES]

    if not drafts:
        already = [n for n in notices if n["status"] == "published"]
        if already:
            return max(already, key=lambda n: n["version"])
        raise NoticeIncomplete("The project has no notice to publish")

    # The most recently created draft. Versions alone cannot tell two drafts
    # apart when each arrived under its own code at version 1.
    newest = max(drafts, key=lambda n: (n["created_at"], n["notice_id"]))
    return await publish(conn, notice_id=newest["notice_id"], actor_id=actor_id)


async def preview(conn: Conn, notice_id: int, language_code: str | None = None) -> dict[str, Any]:
    """Render what a data subject would see, without publishing anything."""
    notice = await repo.by_id(conn, notice_id)
    if not notice:
        raise NotFound("Notice")

    purposes = await repo.purposes_of(conn, notice_id)
    languages = await repo.languages_of(conn, notice_id, with_text=True)
    chosen = None
    if language_code:
        chosen = next((x for x in languages if x["language_code"] == language_code), None)
    elif languages:
        chosen = languages[0]

    return {
        "notice": {
            k: notice[k]
            for k in (
                "notice_uuid",
                "notice_code",
                "version",
                "status",
                "withdraw_url",
                "exercise_rights_url",
                "board_complaint_url",
                "dpo_contact",
                "recipients_text",
            )
        },
        "project_name": notice["project_name"],
        "purposes": [{k: v for k, v in x.items() if k != "purpose_id"} for x in purposes],
        "available_languages": [x["language_code"] for x in languages],
        "language_code": chosen["language_code"] if chosen else None,
        "rendered_text": chosen["rendered_text"] if chosen else None,
        "content_hash": chosen["content_hash"] if chosen else None,
        "recipients_preview": await repo.recipients_text(conn, notice["project_id"]),
    }


# ------------------------------------------- moved from the router (ARCH-5)
async def override_purpose(
    conn: Conn,
    notice: dict[str, Any],
    purpose_uuid: str,
    *,
    data_categories: list[str] | None,
    uses: str | None,
    actor_id: int,
) -> None:
    """State Rule 3(b) more narrowly on this notice than the purpose does.

    **The override may only narrow.** `data_categories` must be a subset of
    the purpose's: a notice that promised *more* than its purpose permits would
    be collecting outside the basis it cites. `uses` is free text and cannot be
    checked mechanically, so it is attributed instead, and the audit event
    carries both texts. Draft notices only; both None reverts to the purpose's
    own wording.
    """
    if notice["status"] != "draft":
        raise Conflict(
            f"This notice is {notice['status']}. A published notice is frozen - "
            "changing what it says is a new version.",
            code="notice_not_draft",
        )

    attached = await repo.purposes_of(conn, notice["notice_id"])
    purpose = next((p for p in attached if str(p["purpose_uuid"]) == purpose_uuid), None)
    if purpose is None:
        raise NotFound("Purpose on this notice")

    if data_categories is not None:
        if not data_categories:
            raise ValidationFailed(
                "Rule 3(b)(i) requires the data itemised. An empty list is not a "
                "narrowing, it is a notice that itemises nothing.",
                field="data_categories",
            )
        widened = sorted(set(data_categories) - set(purpose["purpose_data_categories"]))
        if widened:
            raise ValidationFailed(
                "A notice can narrow what its purpose covers, never widen it. "
                f"Not covered by '{purpose['purpose_code']}': {', '.join(widened)}.",
                field="data_categories",
            )

    await repo.set_purpose_override(
        conn,
        notice_id=notice["notice_id"],
        purpose_id=purpose["purpose_id"],
        data_categories=data_categories,
        uses=uses,
        actor_id=actor_id,
    )
    await audit.record(
        conn,
        event=Event.NOTICE_PURPOSE_OVERRIDDEN,
        entity_type="notice",
        entity_id=notice["notice_id"],
        detail={
            "purpose": purpose_uuid,
            "purpose_code": purpose["purpose_code"],
            "cleared": data_categories is None and uses is None,
            "data_categories": data_categories,
            "uses": uses,
            "purpose_data_categories": purpose["purpose_data_categories"],
        },
    )


async def activate_drafted_purposes(conn: Conn, notice: dict[str, Any]) -> int:
    """Activate every draft purpose on a notice - the DPO's sign-off on the set
    an uploaded document brought. Returns how many there were."""
    attached = await repo.purposes_of(conn, notice["notice_id"])
    drafted = [p for p in attached if p["status"] == "draft"]
    for purpose in drafted:
        await registry_repo.set_purpose_status(conn, purpose["purpose_id"], "active")
        await audit.record(
            conn,
            event=Event.PURPOSE_ACTIVATED,
            entity_type="purpose",
            entity_id=purpose["purpose_id"],
            detail={
                "code": purpose["purpose_code"],
                "via": "notice",
                "notice_id": notice["notice_id"],
            },
        )
    return len(drafted)
