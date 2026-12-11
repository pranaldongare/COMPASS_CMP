"""Notices - the R&D User brings one, the Privacy Office writes it, all roles read.

`/checklist` returns exactly what is blocking publication, so the UI shows a list
rather than a failed submit. It is readable by anybody who can read the notice,
because the person being blocked is usually the author, not the DPO.

The split is by act, not by resource, which is why two guards appear on routes
over the same rows. The author *brings* a notice: they check a document, import
it, or copy one the office has approved, and that is `NoticeAuthor`. The office
*writes* it - composing one, editing its wording, attaching, narrowing or
removing a purpose, and writing the text of a rendition - and every one of those
is `RequireDPO`, as are approving a language and publishing.

It used to be the other way round, with assembly belonging to the author on the
argument that they are the one who knows what the study collects. That argument
is still why they bring it; it was never an argument for them composing the
words. `tests/unit/api/test_who_writes_a_notice.py` holds the line, and a route
added without being placed on one side fails it.

`/publish` runs in one transaction: validate all Rule 3 elements, generate
`recipients_text` from the project's sites, compute `content_hash` per language,
set published. After this the text is immutable; edits create a new version.
"""

from __future__ import annotations

from datetime import datetime
from importlib.resources import files
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile, status
from pydantic import Field

from cmp.api.dependencies import (
    Paging,
    RequireDPO,
    RequireResource,
    reject_unknown_filters,
)
from cmp.core.config import settings
from cmp.core.enums import NoticeAudience
from cmp.core.errors import BadRequest, NotFound, ValidationFailed
from cmp.core.pagination import PageRequest
from cmp.db.pool import connection, transaction
from cmp.db.repositories import notices as repo
from cmp.db.repositories import projects as project_repo
from cmp.domain.notices import importer, plain, templates
from cmp.domain.notices import service as service
from cmp.schemas.common import (
    Acknowledged,
    CodeText,
    HttpUrl,
    NoticeText,
    Out,
    Page,
    Schema,
)
from cmp.validation import describe_format

router = APIRouter(tags=["notices"])

#: The template the parser is written against. Versioned in the filename so a
#: document filled in from an older one is identifiable at a glance.
TEMPLATE_FILENAME = "DPDP_Consent_Notice_Template_v0_2.docx"

NoticeReader = Annotated[Any, Depends(RequireResource("notice"))]

#: Who may put a notice on a project: the DPO anywhere, the R&D User on their own.
#:
#: The R&D User still brings the notice, because they are the one who knows what
#: the study collects - but they bring it as a filled-in document, or by picking
#: one the Privacy Office has already written and approved. Both of those are
#: writes, and this is the guard on them.
#:
#: What they no longer do is compose one: the wording, the purposes attached to
#: it and the text of each rendition are the Privacy Office's, and those routes
#: take `RequireDPO` below. The division is by *act*, not by resource, which is
#: why this guard and that one both appear on notice routes.
NoticeAuthor = Annotated[Any, Depends(RequireResource("notice", write=True))]


class NoticeOut(Out):
    notice_uuid: UUID
    notice_code: str
    version: int
    #: The project this notice belongs to. Carried because a notice is always
    #: reached from somewhere and always has to lead back: without these the
    #: detail page's only way out was the whole notices list, which is not where
    #: the reader came from and not where the rest of the work is.
    project_uuid: UUID
    project_name: str
    withdraw_url: str
    exercise_rights_url: str
    board_complaint_url: str
    dpo_contact: str
    recipients_text: str | None
    status: str
    #: An instruction to whoever collects against this notice. Shown to the DCO
    #: and never served to a data principal - it is a note to the collector, not
    #: part of the notice they are given.
    note: str | None = None
    applicable_to: str | None = None
    change_class: str | None
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime
    purpose_count: int | None = None
    language_count: int | None = None
    #: The template it was made from (`TPL-0007`), if any. A copy: the template
    #: changing afterwards changes nothing here.
    template_code: str | None = None


class NoticeIn(Schema):
    withdraw_url: HttpUrl
    exercise_rights_url: HttpUrl
    board_complaint_url: HttpUrl = Field(
        description="The Data Protection Board portal, NOT the internal grievance form"
    )
    dpo_contact: Annotated[str, Field(min_length=3, max_length=255)]
    #: Who this notice addresses. One value, not a set: a notice written for
    #: employees and for the public at once is two notices with different
    #: obligations wearing one name, and the reader can only be one of them.
    #:
    #: Required before publication, which is checked by the state machine rather
    #: than here - a notice can be started before that is settled.
    applicable_to: NoticeAudience | None = None
    #: A note to whoever collects against this notice. Never served to a data
    #: principal.
    note: Annotated[str | None, Field(default=None, max_length=4000)] = None
    #: Optional. Generated from the project name and the year when omitted - a
    #: DPO cannot see the other projects' codes, so asking them to invent a
    #: unique one is asking them to guess.
    notice_code: CodeText | None = None
    change_class: str | None = None
    #: The text a data subject actually reads. Optional here only so a notice can
    #: be started before the wording exists; publication still refuses without a
    #: rendition, so nothing gets served empty. Unbounded above on purpose - see
    #: `NoticeText`.
    rendered_text: NoticeText | None = None
    language_code: Annotated[str | None, Field(default=None, max_length=40)] = None


class NoticeCopyIn(Schema):
    """Start this project's notice from one that already exists."""

    source_notice_uuid: UUID


class NoticeFromTemplateIn(Schema):
    """Start this project's notice from a template the DPO wrote (0044)."""

    #: The ID the DPO gave out: `TPL-0007`. Case and spacing are forgiven.
    template_code: Annotated[str, Field(min_length=3, max_length=20)]


class NoticeUpdate(Schema):
    withdraw_url: HttpUrl | None = None
    exercise_rights_url: HttpUrl | None = None
    board_complaint_url: HttpUrl | None = None
    dpo_contact: Annotated[str | None, Field(default=None, max_length=255)] = None
    applicable_to: NoticeAudience | None = None
    note: Annotated[str | None, Field(default=None, max_length=4000)] = None
    change_class: str | None = None


class AttachPurpose(Schema):
    purpose_uuid: UUID
    display_order: Annotated[int, Field(default=0, ge=0, le=999)] = 0
    is_mandatory: bool = False


class LanguageIn(Schema):
    rendered_text: NoticeText


class PurposeOnNotice(Out):
    """A purpose as it appears on a notice.

    Declared explicitly so the repository's internal `purpose_id` is filtered out
    rather than serialised. Integer primary keys never appear in a response.
    """

    purpose_uuid: UUID
    purpose_code: str
    name: str
    description: str
    uses: str
    lawful_basis: str
    s7_clause: str | None = None
    data_categories: list[str]
    retention_period: Any
    retention_basis: str
    erasure_trigger: str
    cross_border_permitted: bool
    permitted_for_minors: bool
    status: str
    display_order: int
    is_mandatory: bool

    # Rule 3(b) as *this notice* states it. `data_categories` and `uses` above
    # are already the resolved values - the override where one exists, the
    # purpose's own otherwise - so a reader of this model never has to know
    # which. These four say where the resolved value came from, which is what a
    # DPO editing the notice needs and nobody else does.
    purpose_data_categories: list[str]
    purpose_uses: str
    is_overridden: bool = False
    overridden_at: datetime | None = None
    overridden_by_name: str | None = None


class Checklist(Out):
    publishable: bool
    blocking: list[str]
    purpose_count: int
    language_count: int
    approved_language_count: int
    site_count: int


notice_paging = Paging(repo.LIST_SORTS, "-created_at")


class NoticeListRow(Out):
    notice_uuid: UUID
    notice_code: str
    version: int
    status: str
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime
    project_uuid: UUID
    project_name: str
    purpose_count: int
    language_count: int
    unapproved_languages: int


@router.get("/notices", response_model=Page[NoticeListRow], summary="All notices in scope")
async def list_all_notices(
    request: Request,
    principal: NoticeReader,
    page: Annotated[PageRequest, Depends(notice_paging)],
    notice_status: Annotated[str | None, Query(alias="status")] = None,
    project: Annotated[UUID | None, Query()] = None,
    languages: Annotated[str | None, Query()] = None,
) -> dict[str, Any]:
    """Cross-project notice list. `languages=unapproved`: text awaiting approval.

    The per-project route answers "what does this project have". The console's
    Notices section asks "what is outstanding anywhere", which cannot be
    assembled client-side without one request per project.
    """
    reject_unknown_filters(request, {"status", "project", "languages"})
    if languages not in (None, "", "unapproved"):
        raise ValidationFailed("Only languages=unapproved is supported", field="languages")
    async with connection() as conn:
        items, cursor, total = await repo.list_all(
            conn,
            page,
            role=principal.role,
            user_id=principal.user_id,
            status=notice_status,
            project_uuid=str(project) if project else None,
            unapproved_languages=languages == "unapproved",
        )
    return {"items": items, "next_cursor": cursor, "total": total}


class CopySourceOut(Out):
    notice_uuid: UUID
    notice_code: str
    version: int
    status: str
    published_at: datetime | None
    created_at: datetime
    project_uuid: UUID
    project_name: str
    purpose_count: int
    language_count: int


@router.get(
    "/notices/copy-sources",
    response_model=list[CopySourceOut],
    summary="Notices a new one may start from",
)
async def list_copy_sources(principal: NoticeAuthor) -> list[dict[str, Any]]:
    """Every approved or published notice, from every project, whoever wrote it.

    For "Use an existing notice". Wider than `GET /notices` for an R&D User,
    who otherwise sees only their own projects' notices, and on purpose: text
    the Privacy Office has approved for one study is what another study should
    start from. It carries what the picker shows and nothing more, and copying
    one still brings no legal approval with it.
    """
    async with connection() as conn:
        return await repo.copy_sources(conn)


@router.get("/projects/{project_uuid}/notices", response_model=list[NoticeOut])
async def list_notices(project_uuid: UUID, principal: NoticeReader) -> list[dict[str, Any]]:
    async with connection() as conn:
        project = await project_repo.require(
            conn, str(project_uuid), role=principal.role, user_id=principal.user_id
        )
        return await repo.list_for_project(conn, project["project_id"])


@router.post(
    "/projects/{project_uuid}/notices",
    response_model=NoticeOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_notice(
    project_uuid: UUID, body: NoticeIn, principal: RequireDPO
) -> dict[str, Any]:
    async with transaction() as conn:
        return await service.create(
            conn,
            project_uuid=str(project_uuid),
            actor_id=principal.user_id,
            role=principal.role,
            notice_code=body.notice_code,
            withdraw_url=body.withdraw_url,
            exercise_rights_url=body.exercise_rights_url,
            board_complaint_url=body.board_complaint_url,
            dpo_contact=body.dpo_contact,
            applicable_to=body.applicable_to or None,
            note=body.note,
            change_class=body.change_class,
            language_code=body.language_code,
            rendered_text=body.rendered_text,
        )


@router.post(
    "/projects/{project_uuid}/notices/copy",
    response_model=NoticeOut,
    status_code=status.HTTP_201_CREATED,
    summary="Copy an existing notice into this project",
)
async def copy_notice(
    project_uuid: UUID, body: NoticeCopyIn, principal: NoticeAuthor
) -> dict[str, Any]:
    """A copy, never a shared row.

    `notice.project_id` is single-valued and every consent artefact records the
    notice it was served from, so two projects sharing one notice row would make
    "which text did she agree to, for which project" unanswerable. The copy
    arrives as a fresh draft with its own code, carrying the purposes and the
    renditions but not the legal approvals.
    """
    async with transaction() as conn:
        return await service.copy_from(
            conn,
            project_uuid=str(project_uuid),
            source_notice_uuid=str(body.source_notice_uuid),
            actor_id=principal.user_id,
            role=principal.role,
        )


@router.post(
    "/projects/{project_uuid}/notices/from-template",
    response_model=NoticeOut,
    status_code=status.HTTP_201_CREATED,
    summary="Make this project's notice from a template, by its ID",
)
async def notice_from_template(
    project_uuid: UUID, body: NoticeFromTemplateIn, principal: NoticeAuthor
) -> dict[str, Any]:
    """The template's links, contact, audience, purposes and text, copied into
    a fresh draft with this project's own code. Then approved and published
    like any notice. A retired template is refused (409 `template_retired`)."""
    async with transaction() as conn:
        return await templates.apply(
            conn,
            project_uuid=str(project_uuid),
            template_code=body.template_code,
            actor_id=principal.user_id,
            role=principal.role,
        )


async def _require_notice(conn: Any, notice_uuid: str, principal: Any) -> dict[str, Any]:
    notice = await repo.by_uuid(conn, notice_uuid, role=principal.role, user_id=principal.user_id)
    if not notice:
        raise NotFound("Notice")
    return notice


@router.get("/notices/{notice_uuid}", response_model=NoticeOut)
async def get_notice(notice_uuid: UUID, principal: NoticeReader) -> dict[str, Any]:
    async with connection() as conn:
        return await _require_notice(conn, str(notice_uuid), principal)


@router.put("/notices/{notice_uuid}", response_model=NoticeOut, summary="Draft only")
async def update_notice(
    notice_uuid: UUID, body: NoticeUpdate, principal: RequireDPO
) -> dict[str, Any]:
    async with transaction() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        return await service.update(
            conn,
            notice_id=notice["notice_id"],
            withdraw_url=body.withdraw_url,
            exercise_rights_url=body.exercise_rights_url,
            board_complaint_url=body.board_complaint_url,
            dpo_contact=body.dpo_contact,
            applicable_to=body.applicable_to or None,
            note=body.note,
            change_class=body.change_class,
        )


@router.delete(
    "/notices/{notice_uuid}",
    response_model=Acknowledged,
    summary="Delete a draft that never reached anyone",
)
async def delete_notice(notice_uuid: UUID, principal: NoticeAuthor) -> dict[str, Any]:
    """409 `notice_not_draft` once published - start a new version instead -
    and 409 `notice_in_use` if a consent link or a consent points at it."""
    async with transaction() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        await service.delete_draft(conn, notice)
    return {"ok": True, "message": f"{notice['notice_code']} v{notice['version']} deleted."}


@router.post(
    "/notices/{notice_uuid}/new-version",
    response_model=NoticeOut,
    status_code=status.HTTP_201_CREATED,
    summary="Start the next version of a published notice",
)
async def start_new_version(notice_uuid: UUID, principal: NoticeAuthor) -> dict[str, Any]:
    """A draft with the same code and the next number, carrying the purposes,
    renditions and links. Publishing it supersedes the version in force. 409
    `draft_exists` while another version of the code is being drafted."""
    async with transaction() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        return await service.new_version(
            conn, source=notice, actor_id=principal.user_id, role=principal.role
        )


@router.get("/notices/{notice_uuid}/versions", response_model=list[NoticeOut])
async def notice_versions(notice_uuid: UUID, principal: NoticeReader) -> list[dict[str, Any]]:
    async with connection() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        return await repo.versions(conn, notice["notice_code"])


@router.get("/notices/{notice_uuid}/purposes", response_model=list[PurposeOnNotice])
async def list_notice_purposes(notice_uuid: UUID, principal: NoticeReader) -> list[dict[str, Any]]:
    async with connection() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        return await repo.purposes_of(conn, notice["notice_id"])


@router.post("/notices/{notice_uuid}/purposes", status_code=status.HTTP_201_CREATED)
async def attach_purpose(
    notice_uuid: UUID, body: AttachPurpose, principal: RequireDPO
) -> dict[str, Any]:
    """`is_mandatory = true` should be rare and should make you uncomfortable.

    If a purpose cannot be refused, ask whether it belongs in this notice at all.
    """
    async with transaction() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        row = await service.attach_purpose(
            conn,
            notice_id=notice["notice_id"],
            purpose_uuid=str(body.purpose_uuid),
            display_order=body.display_order,
            is_mandatory=body.is_mandatory,
        )
    return {
        **row,
        "warning": (
            "A mandatory purpose cannot be refused. Consider whether it belongs in this notice."
            if body.is_mandatory
            else None
        ),
    }


class PurposeOverride(Schema):
    """Rule 3(b), for this notice only.

    Both fields null clears the override and the notice reverts to the purpose's
    own wording. That is the same operation as "reset", so there is no separate
    endpoint for it.
    """

    #: Rule 3(b)(i): the personal data to be collected, itemised. Must be a
    #: subset of the purpose's own list - a notice narrows, never widens.
    data_categories: list[str] | None = None
    #: Rule 3(b)(ii): the specific uses this notice enables.
    uses: Annotated[str | None, Field(default=None, max_length=20_000)] = None


@router.put(
    "/notices/{notice_uuid}/purposes/{purpose_uuid}",
    summary="Narrow Rule 3(b) for this notice",
)
async def override_purpose(
    notice_uuid: UUID,
    purpose_uuid: UUID,
    body: PurposeOverride,
    principal: RequireDPO,
) -> dict[str, Any]:
    """State Rule 3(b) more narrowly on this notice than the purpose does.

    A purpose is shared reference data: the same "Loyalty enrolment" is attached
    to every notice that needs it, and its `data_categories` list covers every
    collection it might serve. A specific project usually takes less than that,
    and until now the only way to say so was to edit the shared purpose - which
    changed every other notice using it.

    **The override may only narrow.** `data_categories` must be a subset of the
    purpose's, and the check is here rather than in a constraint because "is
    this list contained in that one" is not a CHECK worth writing in SQL. The
    rule matters: a notice that promised *more* than its purpose permits would
    be collecting outside the basis it cites, which is the failure this whole
    system exists to prevent.

    `uses` is free text and cannot be checked mechanically, so it is attributed
    instead - `overridden_by` and `overridden_at` are recorded, and the audit
    event carries both texts. A human reviews it; the record says who.

    Draft notices only. A published notice is frozen and hashed; changing what
    it says is a new version, not an edit.
    """
    async with transaction() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        await service.override_purpose(
            conn,
            notice,
            str(purpose_uuid),
            data_categories=body.data_categories,
            uses=body.uses,
            actor_id=principal.user_id,
        )

        return {
            "ok": True,
            "message": (
                "Reverted to the purpose's own wording."
                if body.data_categories is None and body.uses is None
                else "This notice now states Rule 3(b) more narrowly than its purpose."
            ),
        }


@router.delete(
    "/notices/{notice_uuid}/purposes/{purpose_uuid}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Draft only",
)
async def detach_purpose(notice_uuid: UUID, purpose_uuid: UUID, principal: RequireDPO) -> None:
    async with transaction() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        await service.detach_purpose(
            conn, notice_id=notice["notice_id"], purpose_uuid=str(purpose_uuid)
        )


@router.get("/notices/{notice_uuid}/languages")
async def list_languages(notice_uuid: UUID, principal: NoticeReader) -> list[dict[str, Any]]:
    """Every rendition of this notice, with its text.

    The text is included, and its absence was a real gap rather than a saving:
    without it there was nowhere in the console to *read* a notice, and the
    editor opened blank because the form had nothing to prefill from. Both
    symptoms, one missing column.

    It is not sensitive - this is the text a data principal is shown, and anyone
    reaching this endpoint can already read the notice. Volume is not a concern
    either: a notice has at most a handful of renditions, and they are the
    content of the page asking for them.
    """
    async with connection() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        return await repo.languages_of(conn, notice["notice_id"], with_text=True)


@router.post("/notices/{notice_uuid}/languages", status_code=status.HTTP_201_CREATED)
async def add_language(
    notice_uuid: UUID,
    body: LanguageIn,
    principal: RequireDPO,
    language_code: Annotated[str, Query()],
) -> dict[str, Any]:
    async with transaction() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        return await service.set_language(
            conn,
            notice_id=notice["notice_id"],
            language_code=language_code,
            rendered_text=body.rendered_text,
            actor_id=principal.user_id,
        )


@router.put("/notices/{notice_uuid}/languages/{code}", summary="Draft only")
async def update_language(
    notice_uuid: UUID, code: str, body: LanguageIn, principal: RequireDPO
) -> dict[str, Any]:
    """Replacing the text clears the approval.

    Text that changed after a lawyer signed it off has not been signed off.
    """
    async with transaction() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        return await service.set_language(
            conn,
            notice_id=notice["notice_id"],
            language_code=code,
            rendered_text=body.rendered_text,
            actor_id=principal.user_id,
        )


@router.post("/notices/{notice_uuid}/languages/{code}/approve", response_model=Acknowledged)
async def approve_language(notice_uuid: UUID, code: str, principal: RequireDPO) -> dict[str, Any]:
    """Approval is per language, not once per notice."""
    async with transaction() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        row = await service.approve_language(
            conn,
            notice_id=notice["notice_id"],
            language_code=code,
            actor_id=principal.user_id,
        )
    return {"ok": True, "message": f"'{code}' approved (sha256 {row['content_hash'][:12]}…)."}


@router.get("/notices/{notice_uuid}/checklist", response_model=Checklist)
async def checklist(notice_uuid: UUID, principal: NoticeReader) -> dict[str, Any]:
    async with connection() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        return await service.checklist(conn, notice["notice_id"])


@router.get("/notices/{notice_uuid}/preview")
async def preview(
    notice_uuid: UUID,
    principal: NoticeReader,
    language_code: Annotated[str | None, Query()] = None,
) -> dict[str, Any]:
    async with connection() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        return await service.preview(conn, notice["notice_id"], language_code)


@router.post("/notices/{notice_uuid}/publish", response_model=NoticeOut)
async def publish(notice_uuid: UUID, principal: RequireDPO) -> dict[str, Any]:
    async with transaction() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        await service.publish(conn, notice_id=notice["notice_id"], actor_id=principal.user_id)
        return await _require_notice(conn, str(notice_uuid), principal)


# --------------------------------------------------------------- from a document
#
# A notice is drafted in Word by people whose job is its wording, and the wording
# is the part that must survive intact. Retyping it into a form is where a notice
# and the document it was approved as start to differ, so the document itself is
# what gets uploaded.
#
# Two steps, like the manifest importer: a dry run that reports what the file
# says and writes nothing, then the import. Both run the same parse, so the
# preview is a rehearsal rather than a second opinion.


async def _read_document(document: UploadFile) -> bytes:
    payload = await _read_upload(document)
    # A .docx is a zip; the magic bytes are the check that survives a browser
    # guessing the content type wrong, which they do for Office files.
    if not payload.startswith(b"PK"):
        raise ValidationFailed(_not_a_docx(payload), field="document")
    return payload


async def _read_upload(document: UploadFile) -> bytes:
    payload = await document.read()
    if not payload:
        raise ValidationFailed("The document is empty", field="document")
    if len(payload) > settings.max_upload_bytes:
        raise BadRequest(
            f"The document exceeds {settings.max_upload_bytes // (1024 * 1024)} MB",
            code="payload_too_large",
            field="document",
        )
    return payload


def _not_a_docx(payload: bytes) -> str:
    """Why this file cannot be read, in terms its uploader can act on.

    The refusal used to say only what the file was not, which leaves somebody
    holding a document Word produced and no idea what to change. Naming what
    they actually uploaded is the whole difference, and for the one case that is
    not careless - a .doc - the answer is a menu item rather than a new file.
    """
    what = describe_format(payload)
    if what and what.startswith("a .doc,"):
        return (
            "That is a .doc, the format Word used before 2007, and this reads .docx. "
            "Open it in Word, choose Save As, and pick 'Word Document (.docx)'."
        )
    named = f"That is {what}, not a .docx file. " if what else "That is not a .docx file. "
    return (
        named + "The notice's wording is read out of the document itself, so the Word "
        "file is what has to be uploaded here. Fill in the notice template and upload "
        "that - or, to start from a PDF or text file, choose it in the upload dialog and "
        "its wording fills the New notice form instead."
    )


@router.post(
    "/projects/{project_uuid}/notices/import/validate",
    summary="Dry run - reports what the document says, writes nothing",
)
async def validate_notice_document(
    project_uuid: UUID,
    principal: NoticeAuthor,
    document: Annotated[UploadFile, File(description=".docx notice template, max 25 MB")],
) -> dict[str, Any]:
    payload = await _read_document(document)
    async with connection() as conn:
        return await importer.preview(
            conn,
            project_uuid=str(project_uuid),
            actor_id=principal.user_id,
            role=principal.role,
            payload=payload,
        )


@router.post(
    "/projects/{project_uuid}/notices/import",
    response_model=NoticeOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create the notice and its purposes from an uploaded document",
)
async def import_notice_document(
    project_uuid: UUID,
    principal: NoticeAuthor,
    document: Annotated[UploadFile, File(description=".docx notice template, max 25 MB")],
) -> dict[str, Any]:
    """The purposes arrive as drafts and the notice cannot publish until the DPO
    activates them - see `attach_purpose` for why that is not a deadlock."""
    payload = await _read_document(document)
    async with transaction() as conn:
        return await importer.commit(
            conn,
            project_uuid=str(project_uuid),
            actor_id=principal.user_id,
            role=principal.role,
            payload=payload,
        )


@router.post(
    "/projects/{project_uuid}/notices/import/text",
    summary="The wording of a PDF or text file, for the composing form - writes nothing",
)
async def extract_notice_text(
    project_uuid: UUID,
    principal: RequireDPO,
    document: Annotated[UploadFile, File(description=".pdf or .txt, max 25 MB")],
) -> dict[str, Any]:
    """A PDF or a text file carries the words but not the template's tables, so
    only the words come back: they fill the New notice form's English text, and
    the links, contact and purposes are filled in there (testing, 2026-12-11).

    422 `no_text_layer` for a scan - an empty text would look like a read.
    """
    payload = await _read_upload(document)
    async with connection() as conn:
        await project_repo.require(
            conn, str(project_uuid), role=principal.role, user_id=principal.user_id
        )
    read = plain.extract(payload, document.filename)
    return {
        "rendered_text": read.text,
        "kind": read.kind,
        "pages": read.pages,
        "characters": len(read.text),
        "warnings": read.warnings,
    }


@router.post(
    "/notices/{notice_uuid}/purposes/activate",
    response_model=Acknowledged,
    summary="Activate every draft purpose on this notice",
)
async def activate_notice_purposes(notice_uuid: UUID, principal: RequireDPO) -> dict[str, Any]:
    """The DPO's sign-off on purposes that arrived with an uploaded document.

    One call rather than one per purpose: a notice imported from a template
    carries nine of them, and nine identical approvals is a click count, not a
    review. What is being approved is the set, which is how the DPO reads it.
    """
    async with transaction() as conn:
        notice = await _require_notice(conn, str(notice_uuid), principal)
        drafted = await service.activate_drafted_purposes(conn, notice)

        if not drafted:
            return {"ok": True, "message": "Every purpose on this notice is already active."}
        return {
            "ok": True,
            "message": f"{drafted} purpose(s) activated. The notice can now be published.",
        }


@router.get(
    "/notices/import/template",
    summary="The notice document to fill in",
)
async def notice_document_template(principal: NoticeReader) -> Response:
    """The .docx an R&D User fills in and uploads back.

    Shipped rather than described. The parser needs a header block, a
    data-category table and a purpose table carrying particular columns, and a
    person given that as a list of requirements produces a document that fails
    on the first upload. Handing them the file removes the guessing.

    Not cached: the columns in it are the columns the parser requires, and a
    stale copy in a proxy is a template that disagrees with the validator.
    """
    path = files("cmp.domain.notices.assets") / TEMPLATE_FILENAME
    return Response(
        content=path.read_bytes(),
        media_type=("application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
        headers={
            "Content-Disposition": f'attachment; filename="{TEMPLATE_FILENAME}"',
            "Cache-Control": "no-store",
        },
    )
