"""The consent flow - capture, withdrawal, and the link that carries them.

The rules that make an artefact evidence rather than a row:

* **The subject comes from the session, never from the request body.** There is
  no code path by which any role records consent for someone else.
* **`served_at <= affirmative_action_at`.** s.5(1): the notice must be given
  before or with the request for consent. A record where she acted before the
  text rendered is defective on its face, and the database refuses it.
* **The content hash is copied at capture.** Not referenced - copied. INV-4.
* **Withdrawal supersedes, never edits.** The old artefact stays exactly as it
  was; a new one points back at it. The chain is the record.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

from cmp.auth.authentication import otp
from cmp.auth.rate_limit import service as ratelimit
from cmp.core.config import settings
from cmp.core.enums import ActionType, LanguageCode
from cmp.core.errors import (
    AccountNotFound,
    BadRequest,
    Conflict,
    ConsentDefective,
    Forbidden,
    LinkInvalid,
    NotFound,
    RateLimited,
    ValidationFailed,
)
from cmp.core.logging import get_logger
from cmp.core.security import new_token, seal_token, token_fingerprint
from cmp.db.redis import K_NOTICE_SERVED, get_redis, key
from cmp.db.repositories import consent as repo
from cmp.db.repositories import notices as notice_repo
from cmp.db.repositories import projects as project_repo
from cmp.db.repositories import users as user_repo
from cmp.db.sql import Conn
from cmp.domain.audit import service as audit
from cmp.domain.audit.service import Event
from cmp.domain.users import age
from cmp.validation import normalise_contact, normalise_mobile
from cmp.validation.choices import choice

log = get_logger("cmp.consent")


def receipt_contact(user: dict[str, Any]) -> str | None:
    """Where a receipt goes: a verified contact, email first, else the mobile.

    A data principal may have registered with a mobile alone, so a receipt
    addressed to `user["email"]` would go to nobody. An unverified contact is
    skipped for the opposite reason - it may belong to somebody else.
    """
    email = user.get("email")
    if email and user.get("email_verified_at"):
        return str(email)
    mobile = user.get("mobile")
    if mobile and user.get("mobile_verified_at"):
        return str(mobile)
    # Legacy rows predate per-medium verification stamps; fall back to
    # whichever contact exists rather than sending nothing.
    if email and not user.get("mobile_verified_at"):
        return str(email)
    return str(mobile) if mobile else (str(email) if email else None)


# --------------------------------------------------------------------- links
def link_path(token: str) -> str:
    """The public path a token is served at.

    One definition, because it is now built in three places - minting,
    reminting, and re-displaying a sealed link - and three string literals
    would eventually disagree about the prefix.
    """
    return f"/c/{token}"


async def create_link(
    conn: Conn,
    *,
    site_uuid: str,
    expires_at: datetime,
    max_uses: int | None,
    actor_id: int,
    role: str,
    audience_mode: str = "otp",
) -> dict[str, Any]:
    """Mint a site's consent link.

    `expires_at` is required and has no default and no maximum. The absence of a
    pre-fill is the control: someone has to decide how long this link should
    live, and a default would be chosen once and never revisited.
    """
    site = await project_repo.site_by_uuid(conn, site_uuid, role=role, user_id=actor_id)
    if not site:
        raise NotFound("Site")
    if site["status"] != "active":
        raise Conflict("That site is not active", code="site_inactive")
    if site["project_status"] != "approved":
        raise Conflict(
            "A consent link may only exist for a project in approved",
            code="project_not_approved",
            details={"status": site["project_status"]},
        )
    if expires_at <= datetime.now(UTC):
        raise ValidationFailed("expires_at must be in the future", field="expires_at")
    # A suspended processor's collection has stopped; a new link would restart it.
    from cmp.domain.registry import service as registry_service

    await registry_service.refuse_suspended_site(conn, int(site["site_id"]))

    project = await project_repo.require(
        conn, str(site["project_uuid"]), role=role, user_id=actor_id
    )
    notices = await notice_repo.list_for_project(conn, project["project_id"])
    published = [n for n in notices if n["status"] == "published"]
    if not published:
        raise Conflict("The project has no published notice to serve", code="no_published_notice")
    notice = max(published, key=lambda n: n["version"])

    # Two forms of the token go in. The keyed digest is what a request is
    # matched against, and is all that authenticates. The sealed copy exists so
    # the URL can be shown again to whoever has to share it - encrypted under a
    # key that lives in the secret manager, so a dump of this table on its own
    # still yields nothing usable.
    raw = new_token(32)
    link = await repo.create_link(
        conn,
        notice_id=notice["notice_id"],
        site_id=site["site_id"],
        token_stored=token_fingerprint(raw)[:64],
        token_sealed=seal_token(raw),
        expires_at=expires_at,
        max_uses=max_uses,
        created_by=actor_id,
        audience_mode=audience_mode,
    )
    await audit.record(
        conn,
        event=Event.LINK_CREATED,
        entity_type="consent_link",
        entity_id=link["link_id"],
        detail={
            "site": site_uuid,
            "notice": str(notice["notice_uuid"]),
            "expires_at": expires_at.isoformat(),
            "max_uses": max_uses,
            "audience_mode": audience_mode,
        },
    )
    return {**link, "token": raw, "site_uuid": site_uuid, "notice_uuid": notice["notice_uuid"]}


async def resolve_link(conn: Conn, token: str) -> dict[str, Any]:
    """Validate a link token.

    Every failure returns the same error. Distinguishing expired from revoked
    from unknown tells a token-guesser which of their guesses was structurally
    valid.
    """
    link = await repo.link_by_token(conn, token_fingerprint(token)[:64])
    if not link:
        raise LinkInvalid()

    now = datetime.now(UTC)
    if (
        link["status"] != "active"
        or link["expires_at"] <= now
        or (link["max_uses"] is not None and link["use_count"] >= link["max_uses"])
        or link["notice_status"] not in ("published", "superseded")
        or link["project_status"] != "approved"
        or link["site_status"] != "active"
    ):
        raise LinkInvalid()

    return link


async def register_subject(
    conn: Conn,
    *,
    token: str,
    full_name: str,
    mobile: str,
    email: str | None,
    adult_confirmed: bool,
) -> dict[str, Any]:
    """Create or recognise the person behind a link.

    A new account is created with the person's confirmation that they are 18
    or over, as sign-up does (0078), and without it nothing is written and no
    use of the link is spent. An existing account is recognised and *not*
    updated: this call is unauthenticated, and knowing somebody's number is not
    being them. Her confirmation, if the register has none, is asked once she
    has signed in.

    `registered_via_link_id` is the audit trail for an open link. If a link
    circulates beyond its intended population this identifies everyone who came
    through it - including anyone who registered and abandoned before consenting,
    who otherwise leaves no artefact to trace.
    """
    link = await resolve_link(conn, token)
    if signs_in_with_the_organisation(link):
        # An `sso` link enrols through the organisation's account, never a form
        # (ADR 0034).
        raise Conflict("This link signs you in with your organisation account.", code="sso_link")
    mobile = normalise_mobile(mobile)
    email = email.strip().lower() if email and email.strip() else None
    if not mobile:
        raise ValidationFailed("A mobile number is required", field="mobile")
    existing = await user_repo.by_contact(conn, mobile)
    if not existing and email:
        existing = await user_repo.by_contact(conn, email)
    if existing:
        if existing["role"] != "data_subject":
            # A staff account arriving through a consent link is either a mistake
            # or an attempt to bind staff identity to a subject record.
            raise Conflict(
                "Those details belong to a staff account. Sign in instead.",
                code="staff_account",
            )
        user = existing
        created = False
    else:
        age.require_adult_confirmation(adult_confirmed)
        consumed = await repo.increment_use(conn, link["link_id"])
        if not consumed:
            raise LinkInvalid()
        user = await user_repo.create(
            conn,
            full_name=full_name,
            email=email,
            mobile=mobile,
            # Never an employee ID from an unauthenticated form: only an
            # assertion the organisation signed carries one (ADR 0034, F-8).
            organization_id=None,
            role="data_subject",
            # The link's category says who it reaches - a candidate, a visitor
            # - else external (open point OP-8). A hint, never a permission.
            person_type=link.get("default_person_type") or "external",
            status="pending",
            registered_via_link_id=link["link_id"],
            adult_confirmed=True,
        )
        created = True
        await audit.record(
            conn,
            event=Event.USER_ADULT_CONFIRMED,
            entity_type="auth_user",
            entity_id=user["id"],
            subject_user_id=user["id"],
            actor_user_id=user["id"],
            detail={"where": "consent_link", "link": str(link["link_uuid"])},
        )

    await audit.record(
        conn,
        event=Event.SUBJECT_REGISTERED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        actor_user_id=user["id"],
        detail={
            "link": str(link["link_uuid"]),
            "new_account": created,
            **({"adult_confirmed": True} if created else {}),
            # An employee link followed by a code, the organisation's sign-in
            # not being connected: nothing vouched for the employment (ADR 0044).
            **({"employee_link_by_code": True} if link.get("audience_mode") == "sso" else {}),
        },
    )
    return {"user": user, "link": link, "created": created}


def signs_in_with_the_organisation(link: dict[str, Any]) -> bool:
    """Whether this link's people sign in with their organisation account.

    A link made for employees (`audience_mode = sso`) does so only once the
    organisation's sign-in is connected (`SSO_ENABLED`; in development, the
    stand-in, `SSO_MOCK`). Until then it takes the normal route, as every
    other link does: a form for a new person and a one-time code (ADR 0044,
    2026-11-17). The link itself is not changed, so the day the sign-in is
    connected the same link asks for it.
    """
    return link.get("audience_mode") == "sso" and (settings.sso_enabled or settings.sso_mock)


async def send_contact_code(conn: Conn, *, token: str, contact: str) -> None:
    link = await resolve_link(conn, token)
    contact = normalise_contact(contact)
    if signs_in_with_the_organisation(link):
        # An `sso` link signs in through the organisation; a code is never
        # sent on it, and the reply is the same sentence as ever (ADR 0034).
        log.info("consent.code_requested_on_sso_link")
        return

    await ratelimit.enforce(
        "consent_otp_contact",
        ratelimit.contact_key(contact),
        limit=settings.otp_requests_per_contact_per_hour,
        window_s=3600,
        message="Too many code requests for this contact.",
    )
    await ratelimit.enforce(
        "consent_otp_token",
        str(link["link_uuid"]),
        limit=settings.otp_requests_per_token_per_hour,
        window_s=3600,
        message="Too many code requests for this link.",
    )

    # A code goes only to somebody who already has an account. The link
    # authenticates the person in front of it; it does not enrol them, and
    # sending a code to a number nobody has claimed is a text message to a
    # stranger that no later step could have accepted anyway - `verify` has
    # always refused a contact with no account behind it.
    #
    # Any account, including a member of staff's: every person the register
    # knows can be a data principal, and the session the code earns carries a
    # data principal's powers and no others (`open_principal_session`).
    #
    # A contact no account carries is told so (`AccountNotFound`, the product
    # owner's decision of 2026-11-16, as on the portal's sign-in), and the page
    # sends the person to register and back. An account that is switched off
    # is answered as if a code went.
    # Before the lookup, so an outage answers a stranger as it answers her.
    from cmp.tasks.dispatch import ensure_broker

    await ensure_broker()
    user = await user_repo.by_contact(conn, contact)
    if not user:
        log.info("consent.code_requested_for_unknown_contact")
        raise AccountNotFound(field="contact")
    if user["status"] not in ("active", "pending"):
        log.info("consent.code_requested_for_inactive_account")
        return

    issued = await otp.issue(otp.Scope.CONSENT_LINK, f"{link['link_uuid']}:{contact}")
    from cmp.tasks.authentication import send_consent_code
    from cmp.tasks.dispatch import dispatch_required

    dispatch_required(send_consent_code, contact, issued.code, link["project_name"])


async def verify_contact_code(conn: Conn, *, token: str, contact: str, code: str) -> dict[str, Any]:
    """Verify the code and establish the subject session.

    This is what makes `POST /c/{token}/consent` safe: the subject is taken from
    the session established here, never from the request body.
    """
    link = await resolve_link(conn, token)
    contact = normalise_contact(contact)
    try:
        await otp.require(otp.Scope.CONSENT_LINK, f"{link['link_uuid']}:{contact}", code)
    except (BadRequest, RateLimited):
        # A spent budget too: five tries end in "too many" only where a code
        # was sent, which `send_contact_code` does only for a contact the
        # register knows. The code is discarded with its budget, so guessing
        # stays bounded by the limits on asking for one.
        raise BadRequest("Invalid or expired code", code="otp_invalid", field="code") from None

    user = await user_repo.by_contact(conn, contact)
    if not user:
        raise NotFound("Registration")

    # The medium the code went to, the contact typed: a second email is the
    # second email, never the first, which no code went to.
    medium = user_repo.medium_of(user, contact)
    if medium:
        user = await user_repo.mark_contact_verified(conn, user["id"], medium)

    # An account that is already active belongs to a data principal the register
    # knows, and one contact she has just proved authenticates her - which is
    # exactly the rule the portal's own sign-in applies. Holding out for a medium
    # she gave once and never answered would leave her standing at a counter
    # unable to consent, with nothing on the screen that could fix it.
    #
    # A `pending` account is the other case, and the rule still holds there: it
    # is mid-enrolment, every medium it was created with has to answer, and the
    # account - and the session - waits for the last of them.
    #
    # Only a data principal's row is ever pending here in that sense. On a staff
    # row `pending` is a console account its owner has not set a password on,
    # which says nothing about whether the person may consent.
    enrolling = user["status"] == "pending" and user["role"] == "data_subject"
    remaining = user_repo.unverified_mediums(user) if enrolling else []
    complete = not remaining
    if complete and enrolling:
        user = await user_repo.set_status(conn, user["id"], "active")

    await audit.record(
        conn,
        event=Event.OTP_VERIFIED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        actor_user_id=user["id"],
        detail={"flow": "consent_link", "link": str(link["link_uuid"]), "complete": complete},
    )
    return {"user": user, "link": link, "complete": complete, "remaining": remaining}


#: Said on an employee-only link to somebody VerifyEmail found not employed now.
NOT_AN_EMPLOYEE = (
    "This link is for the organisation's current employees, and the organisation does not "
    "list you as one. Your other consents and your rights are not affected."
)


async def _refuse_former_employee(conn: Conn, link: dict[str, Any], user_id: int | None) -> None:
    """An employee-only link (`audience_mode = sso`) refuses a person VerifyEmail
    last said is not an active employee (ADR 0046). Never asked, or no answer:
    the link is followed as before - the portal fails open."""
    if user_id is None or link.get("audience_mode") != "sso":
        return
    from cmp.domain.employees import check as employees

    if await employees.refuses_employee_link(conn, user_id):
        raise Forbidden(NOT_AN_EMPLOYEE)


async def serve_notice(
    conn: Conn, *, token: str, language_code: str, user_id: int | None
) -> dict[str, Any]:
    """Render the notice and stamp `served_at`.

    The timestamp returned here is what the subsequent consent call must carry.
    It is not taken from the client: a client-supplied `served_at` could claim
    the notice was shown at any convenient moment.
    """
    # A language the platform does not know is the caller's mistake (422),
    # not a failed cast (500).
    language_code = choice(LanguageCode, language_code, field="language_code").value
    link = await resolve_link(conn, token)
    await _refuse_former_employee(conn, link, user_id)
    language = await notice_repo.language_row(
        conn, notice_id=link["notice_id"], language_code=language_code
    )
    if not language:
        raise NotFound("Language rendition")
    if language["approved_at"] is None:
        raise Conflict(
            "That language rendition is not legally approved", code="language_unapproved"
        )

    purposes = await notice_repo.purposes_of(conn, link["notice_id"])
    served_at = datetime.now(UTC)

    if user_id:
        await audit.record(
            conn,
            event=Event.NOTICE_SERVED,
            entity_type="notice",
            entity_id=link["notice_id"],
            subject_user_id=user_id,
            actor_user_id=user_id,
            detail={
                "language": language_code,
                "sha256": language["content_hash"],
                "link": str(link["link_uuid"]),
            },
        )
        await _record_serving(
            user_id=user_id,
            link_id=link["link_id"],
            notice_language_id=language["notice_language_id"],
            served_at=served_at,
            content_hash=language["content_hash"],
        )

    return {
        "notice": {
            "uuid": link["notice_uuid"],
            "code": link["notice_code"],
            "version": link["version"],
            "withdraw_url": link["withdraw_url"],
            "exercise_rights_url": link["exercise_rights_url"],
            "board_complaint_url": link["board_complaint_url"],
            "dpo_contact": link["dpo_contact"],
            "recipients_text": link["recipients_text"],
        },
        "project_name": link["project_name"],
        "site_label": link["site_label"],
        "language_code": language_code,
        "rendered_text": language["rendered_text"],
        "content_hash": language["content_hash"],
        # Strip the integer id before this leaves the process: the public flow
        # has no response model to filter it for us.
        "purposes": [{k: v for k, v in p.items() if k != "purpose_id"} for p in purposes],
        "served_at": served_at,
    }


#: How long a rendering of the notice stays good for. Past this the page has
#: been open long enough that the text may have changed under her, and she is
#: asked to reload it. Also the lifetime of the server's serving record.
NOTICE_SERVING_TTL = timedelta(hours=6)


def _serving_key(*, user_id: int, link_id: int, notice_language_id: int) -> str:
    return key(K_NOTICE_SERVED, user_id, link_id, notice_language_id)


async def _record_serving(
    *, user_id: int, link_id: int, notice_language_id: int, served_at: datetime, content_hash: str
) -> None:
    """The server's own note that this person was shown this text, now.

    Written by `serve_notice`, read by `capture`. The moment is the server's,
    and it is bound to the person, the link and the rendition, so a consent
    cannot claim a serving that did not happen or happened to somebody else.
    """
    r = get_redis()
    await r.setex(
        _serving_key(user_id=user_id, link_id=link_id, notice_language_id=notice_language_id),
        int(NOTICE_SERVING_TTL.total_seconds()),
        f"{served_at.isoformat()}|{content_hash}",
    )


async def _served_at_for(
    *, user_id: int, link_id: int, notice_language_id: int, content_hash: str
) -> datetime:
    """When this person was last shown this rendition, or a refusal.

    No record means the notice was never rendered to her through the link
    (s.5(1) has nothing to stand on), or was rendered more than
    `NOTICE_SERVING_TTL` ago and the record has lapsed. Both answer the same
    way: reload the notice.
    """
    r = get_redis()
    stored = await r.get(
        _serving_key(user_id=user_id, link_id=link_id, notice_language_id=notice_language_id)
    )
    if not stored:
        raise ConsentDefective(
            "Read the notice before recording a decision, or reload it if this page "
            "has been open a while.",
            code="notice_not_served",
        )
    stamp, _, hashed = str(stored).partition("|")
    if hashed != content_hash:
        # Cannot happen while a published rendition is frozen; kept so that a
        # future un-freezing cannot quietly serve one text and record another.
        raise ConsentDefective(
            "The notice changed since it was shown. Reload it and try again.",
            code="notice_stale",
        )
    return datetime.fromisoformat(stamp)


async def capture(
    conn: Conn,
    *,
    token: str,
    user_id: int,
    language_code: str,
    grants: dict[str, bool],
    action_type: str,
    ip_address: str | None,
) -> dict[str, Any]:
    """Write the artefact and its grants.

    One transaction. A grant row without its artefact, or an artefact without its
    grants, is not a partial record - it is an unanswerable question about what
    somebody agreed to.

    `served_at` is the server's own record from `serve_notice`, never a value
    from the request: the notice must have been rendered to this person,
    through this link, in this language, within `NOTICE_SERVING_TTL`.
    """
    language_code = choice(LanguageCode, language_code, field="language_code").value
    action_type = choice(ActionType, action_type, field="action_type").value
    link = await resolve_link(conn, token)
    await _refuse_former_employee(conn, link, user_id)
    language = await notice_repo.language_row(
        conn, notice_id=link["notice_id"], language_code=language_code
    )
    if not language:
        raise NotFound("Language rendition")
    if language["approved_at"] is None:
        # `serve_notice` refuses this too; checked again here so the capture
        # path does not depend on the caller having gone through it.
        raise Conflict(
            "That language rendition is not legally approved", code="language_unapproved"
        )

    served_at = await _served_at_for(
        user_id=user_id,
        link_id=link["link_id"],
        notice_language_id=language["notice_language_id"],
        content_hash=language["content_hash"],
    )
    now = datetime.now(UTC)
    if served_at > now + timedelta(seconds=1):
        raise ConsentDefective("served_at is after the affirmative action (s.5(1))")
    if (now - served_at) > NOTICE_SERVING_TTL:
        raise ConsentDefective(
            "This page has been open too long. Reload the notice and try again.",
            code="notice_stale",
        )

    purposes = await notice_repo.purposes_of(conn, link["notice_id"])
    by_uuid = {str(p["purpose_uuid"]): p for p in purposes}

    unknown = sorted(set(grants) - set(by_uuid))
    if unknown:
        raise ValidationFailed(
            "A purpose in the request is not part of this notice",
            field="grants",
            details={"unknown": unknown},
        )

    missing = sorted(set(by_uuid) - set(grants))
    if missing:
        # Silence is not consent. Every purpose must carry an explicit answer.
        raise ValidationFailed(
            "Every purpose on the notice must be answered",
            field="grants",
            details={"unanswered": missing},
        )

    # A mandatory purpose cannot be refused on its own: accepting the rest
    # while refusing what the project depends on is not a choice the notice
    # offers. Refusing everything is - it is the whole-notice refusal the
    # portal offers, and a declined artefact like any other (review UX-1).
    refusing_everything = not any(grants.values())
    for uuid_, purpose in by_uuid.items():
        if purpose["is_mandatory"] and not grants[uuid_] and not refusing_everything:
            raise ValidationFailed(
                f"'{purpose['name']}' cannot be refused on this notice",
                field="grants",
            )

    # Section 9, before anything is written: a known adult, or no artefact at
    # all - not for a grant, and not for a refusal either. See
    # `cmp.domain.users.age` for why an unknown age waits and a child is refused
    # whatever the purpose says.
    await age.require_an_adult(conn, user_id=user_id)

    # Serialise per (person, notice) before reading what is current. Two first
    # captures racing would each see nothing current and each write a root;
    # migration 0023 makes the second a constraint violation, and this lock
    # makes it a supersession instead, which is what she meant. The lock is
    # transaction-scoped and released at commit or rollback.
    await repo.lock_capture(conn, user_id=user_id, notice_id=link["notice_id"])

    existing = await repo.current_for_user_notice(
        conn, user_id=user_id, notice_id=link["notice_id"]
    )

    artefact = await repo.create_artefact(
        conn,
        auth_user_id=user_id,
        notice_id=link["notice_id"],
        notice_language_id=language["notice_language_id"],
        notice_content_hash=language["content_hash"],  # copied, not referenced
        link_id=link["link_id"],
        served_at=served_at,
        affirmative_action_at=now,
        action_type=action_type,
        ip_address=ip_address,
        is_withdrawal=False,
        supersedes_consent_id=existing["consent_id"] if existing else None,
    )
    await repo.add_grants(
        conn,
        artefact["consent_id"],
        {by_uuid[u]["purpose_id"]: v for u, v in grants.items()},
    )

    any_granted = any(grants.values())
    await audit.record(
        conn,
        event=Event.CONSENT_GIVEN if any_granted else Event.CONSENT_DECLINED,
        entity_type="consent_artefact",
        entity_id=artefact["consent_id"],
        subject_user_id=user_id,
        actor_user_id=user_id,
        detail={
            "notice": str(link["notice_uuid"]),
            "language": language_code,
            "sha256": language["content_hash"],
            "granted": sorted(u for u, v in grants.items() if v),
            "refused": sorted(u for u, v in grants.items() if not v),
            # str(): a UUID object is not JSON, and this line is only reached on a
            # second decision on the same notice, which nothing exercised before.
            "supersedes": str(existing["consent_uuid"]) if existing else None,
        },
    )

    user = await user_repo.by_id(conn, user_id)
    contact = receipt_contact(user) if user else None
    if contact and any_granted:
        # Optional: the artefact is written. A receipt that could not be queued
        # must not tell her the consent failed.
        from cmp.tasks.dispatch import dispatch_optional
        from cmp.tasks.notifications import send_consent_receipt

        dispatch_optional(
            send_consent_receipt,
            contact,
            str(artefact["consent_uuid"]),
            link["project_name"],
            [by_uuid[u]["name"] for u, v in grants.items() if v],
            # Her record, as the file the receipt carries (2026-10-08): nothing
            # here names her.
            {
                "notice": f"{link['notice_code']} v{link['version']}",
                "language": language_code,
                "sha256": language["content_hash"],
                "at": now.isoformat(),
                "action": action_type,
                "refused": [by_uuid[u]["name"] for u, v in grants.items() if not v],
            },
        )

    if existing:
        # A second decision on the same notice may change what DataVault may
        # use her assets for (0071). The worker works that out from what was
        # saved; this only has it look now. It cannot fail the capture.
        _datavault_look_soon()

    log.info(
        "consent.captured",
        consent=str(artefact["consent_uuid"]),
        granted=sum(1 for v in grants.values() if v),
        total=len(grants),
    )
    return {**artefact, "project_name": link["project_name"], "notice_uuid": link["notice_uuid"]}


def _datavault_look_soon() -> None:
    """Have the worker read this consent for DataVault once it is saved,
    instead of at the next minute's run (`cmp.domain.datavault.consent_changes`).
    Nothing of DataVault's is read or written here, and nothing here can
    raise: the consent is saved whatever becomes of this."""
    try:
        from cmp.domain.datavault import consent_changes

        consent_changes.nudge()
    except Exception:
        log.warning("consent.datavault_nudge_failed")


async def _tell_hr_respondents(
    conn: Conn,
    *,
    notice_id: int,
    user: dict[str, Any] | None,
    consent_reference: str,
    stopped: list[str],
    continuing: list[str],
) -> int:
    """On an HR activity, each of its respondents is told to stop processing
    (ADR 0033): one email per account, queued now and sent after commit, so a
    withdrawal that rolls back tells nobody. The participant is named by her
    employee ID - sealed here, opened only as the message is written - or her
    principal ID, never by name."""
    from cmp.db.repositories import hr_activities as activity_repo

    respondents = await activity_repo.respondents_for_notice(conn, notice_id)
    if not respondents or not user:
        return 0
    from cmp.tasks.dispatch import dispatch_optional
    from cmp.tasks.notifications import send_hr_withdrawal_notice

    principal_ref = str(user.get("organization_id") or user["uuid"])
    for r in respondents:
        dispatch_optional(
            send_hr_withdrawal_notice,
            str(r["email"]),
            str(r["project_name"]),
            str(r["category_name"]),
            principal_ref,
            stopped,
            continuing,
            consent_reference,
            str(r["project_uuid"]),
        )
    log.info("consent.hr_respondents_told", count=len(respondents))
    return len(respondents)


async def withdraw(
    conn: Conn,
    *,
    consent_uuid: str,
    user_id: int,
    purpose_uuids: list[str] | None,
    withdraw_all: bool,
    ip_address: str | None,
) -> dict[str, Any]:
    """Withdraw some or all purposes.

    A new artefact supersedes the old one, carrying the same notice and the same
    copied hash - because what she is withdrawing from is the text she saw, not
    whatever the notice says now.

    The response states what stops, what continues, and that data already
    collected is not reached by this release.
    """
    current = await repo.artefact_by_uuid(conn, consent_uuid)
    if not current or current["auth_user_id"] != user_id:
        # Scope in the query result, not a separate permission check.
        raise NotFound("Consent record")

    # The same lock as a capture (review ARCH-9, 2026-11-20): every writer of
    # this person's chain on this notice waits for the one before it, then
    # reads the head. Without it, a capture or a second withdrawal landing
    # between the read and the insert made this one a constraint violation -
    # a 500 - instead of the "superseded" answer below.
    await repo.lock_capture(conn, user_id=user_id, notice_id=int(current["notice_id"]))
    live = await repo.current_for_user_notice(conn, user_id=user_id, notice_id=current["notice_id"])
    if not live or live["consent_id"] != current["consent_id"]:
        raise Conflict(
            "This consent record has been superseded. Withdraw the current one.",
            code="consent_superseded",
        )

    grants = await repo.grants_of(conn, current["consent_id"])
    by_uuid = {str(g["purpose_uuid"]): g for g in grants}

    if withdraw_all:
        targets = set(by_uuid)
    else:
        targets = set(purpose_uuids or [])
        unknown = sorted(targets - set(by_uuid))
        if unknown:
            raise ValidationFailed(
                "A purpose in the request is not part of this consent",
                field="purposes",
                details={"unknown": unknown},
            )
    if not targets:
        raise ValidationFailed("Name at least one purpose, or set all", field="purposes")

    new_grants: dict[str, bool] = {}
    for uuid_, grant in by_uuid.items():
        new_grants[uuid_] = False if uuid_ in targets else bool(grant["granted"])

    now = datetime.now(UTC)
    artefact = await repo.create_artefact(
        conn,
        auth_user_id=user_id,
        notice_id=current["notice_id"],
        notice_language_id=current["notice_language_id"],
        notice_content_hash=current["notice_content_hash"],
        link_id=current["link_id"],
        served_at=now,
        affirmative_action_at=now,
        action_type="button_press",
        ip_address=ip_address,
        is_withdrawal=True,
        supersedes_consent_id=current["consent_id"],
    )

    from cmp.db.repositories import registry as registry_repo

    purpose_ids: dict[int, bool] = {}
    for uuid_, granted in new_grants.items():
        purpose = await registry_repo.purpose_by_uuid(conn, uuid_)
        if purpose:
            purpose_ids[purpose["purpose_id"]] = granted
    await repo.add_grants(conn, artefact["consent_id"], purpose_ids)

    stopped = [by_uuid[u]["name"] for u in targets]
    continuing = [g["name"] for u, g in by_uuid.items() if new_grants[u]]

    # A purpose on a s.7 basis does not stop because consent was withdrawn -
    # consent was never what authorised it. Saying otherwise is a promise the
    # platform cannot keep.
    other_basis = [
        by_uuid[u]["name"] for u in targets if by_uuid[u]["lawful_basis"] == "legitimate_use_s7"
    ]

    await audit.record(
        conn,
        event=Event.CONSENT_WITHDRAWN,
        entity_type="consent_artefact",
        entity_id=artefact["consent_id"],
        subject_user_id=user_id,
        actor_user_id=user_id,
        detail={"supersedes": consent_uuid, "withdrawn": sorted(targets), "all": withdraw_all},
    )

    user = await user_repo.by_id(conn, user_id)
    contact = receipt_contact(user) if user else None
    if contact:
        from cmp.tasks.dispatch import dispatch_optional
        from cmp.tasks.notifications import send_withdrawal_confirmation

        dispatch_optional(
            send_withdrawal_confirmation,
            contact,
            str(artefact["consent_uuid"]),
            stopped,
            continuing,
        )
    await _tell_hr_respondents(
        conn,
        notice_id=int(current["notice_id"]),
        user=user,
        consent_reference=str(artefact["consent_uuid"]),
        stopped=stopped,
        continuing=continuing,
    )
    # And on an R&D project, its owner and collector (2026-11-20).
    from cmp.domain import alerts

    await alerts.rnd_withdrawal(
        conn,
        notice_id=int(current["notice_id"]),
        user=user,
        consent_reference=str(artefact["consent_uuid"]),
        stopped=stopped,
        continuing=continuing,
    )
    # DataVault is told to restrict the assets held under it (0071): by the
    # worker, from what was saved here. This only has it look now.
    _datavault_look_soon()

    return {
        "consent_uuid": artefact["consent_uuid"],
        "supersedes": consent_uuid,
        "withdrawn_at": artefact["affirmative_action_at"],
        "stopped": stopped,
        "continuing": continuing,
        "continuing_under_other_basis": other_basis,
        "note": (
            "Processing for the purposes listed under 'stopped' ceases within a "
            "reasonable period. Data already collected is not deleted by this "
            "withdrawal - to ask for erasure, make a rights request."
        ),
    }


# ------------------------------------------- moved from the router (ARCH-5)
async def _link_in_scope(conn: Conn, link_uuid: str, *, role: Any, user_id: int) -> dict[str, Any]:
    link = await repo.link_by_uuid(conn, link_uuid, role=role, user_id=user_id)
    if not link:
        raise NotFound("Consent link")
    return link


#: Not given: the link's own value is kept.
_KEEP: Any = object()


async def change_link_terms(
    conn: Conn,
    link_uuid: str,
    *,
    expires_at: datetime,
    max_uses: Any = _KEEP,
    reason: str,
    role: Any,
    actor_id: int,
) -> dict[str, Any]:
    """Move a link's expiry - later or sooner - and its use limit, keeping its
    URL (2026-11-30). A link that has run out is renewed this way, so the
    address already handed out works again; a revoked one is not, because
    revoking is for a link that must stop. The reason, and the terms before
    and after, are on the trail."""
    link = await _link_in_scope(conn, link_uuid, role=role, user_id=actor_id)
    if link["status"] == "revoked":
        raise Conflict(
            "A revoked link stays revoked. Make a new one from its site.", code="link_revoked"
        )
    if expires_at <= datetime.now(UTC):
        raise ValidationFailed("Choose a date and time in the future.", field="expires_at")
    note = (reason or "").strip()
    if not note:
        raise ValidationFailed("Say why the terms change.", field="reason")
    uses = link["max_uses"] if max_uses is _KEEP else max_uses
    if uses is not None and uses < int(link["use_count"] or 0):
        raise ValidationFailed(
            f"The link has been used {link['use_count']} times already: the limit cannot be "
            "lower than that.",
            field="max_uses",
        )
    if link["status"] == "expired":
        # Renewing puts a link back in front of people: only where a new one
        # could be made - a live site, an approved project.
        site = await project_repo.site_by_uuid(
            conn, str(link["site_uuid"]), role=role, user_id=actor_id
        )
        if not site or site["status"] != "active":
            raise Conflict(
                "Its site is not active, so the link cannot be renewed.", code="site_inactive"
            )
        if site["project_status"] != "approved":
            raise Conflict(
                "Its project is not approved, so the link cannot be renewed.",
                code="project_not_approved",
            )
    changed = await repo.set_link_terms(
        conn, int(link["link_id"]), expires_at=expires_at, max_uses=uses
    )
    if changed is None:
        raise Conflict("That link can no longer be changed.", code="link_not_active")
    await audit.record(
        conn,
        event=Event.LINK_TERMS_CHANGED,
        entity_type="consent_link",
        entity_id=int(link["link_id"]),
        detail={
            "site": str(link["site_uuid"]),
            "renewed": link["status"] == "expired",
            "expires_before": link["expires_at"].isoformat(),
            "expires_after": expires_at.isoformat(),
            "max_uses_before": link["max_uses"],
            "max_uses_after": uses,
            # The words are on the change, sealed (ADR 0015).
            "reason_given": True,
        },
    )
    await repo.add_link_change(
        conn,
        link_id=int(link["link_id"]),
        changed_by=actor_id,
        renewed=link["status"] == "expired",
        expires_before=link["expires_at"],
        expires_after=expires_at,
        max_uses_before=link["max_uses"],
        max_uses_after=uses,
        reason=note,
    )
    return {**link, **changed}


async def replace_link(
    conn: Conn,
    link_uuid: str,
    *,
    role: Any,
    actor_id: int,
    expires_at: datetime | None = None,
    max_uses: Any = _KEEP,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Revoke a live link and mint its replacement, in one transaction.

    Returns the old link and the new one. A revoke without its replacement
    would leave a site with no way to collect; a mint without the revoke would
    leave two live links for one site, and the older one is exactly the one
    nobody is tracking. The old link stays in the register as `revoked`.

    The replacement keeps the old link's expiry and use limit unless new ones
    are given (2026-11-30).
    """
    link = await _link_in_scope(conn, link_uuid, role=role, user_id=actor_id)
    revoked = await repo.revoke_link(conn, link["link_id"], actor_id)
    if not revoked:
        raise Conflict(
            "That link is not active, so there is nothing to replace. "
            "Mint a new one from the site instead.",
            code="link_not_active",
        )
    fresh = await create_link(
        conn,
        site_uuid=str(link["site_uuid"]),
        # The original's terms, unless the person replacing it chose new ones.
        expires_at=expires_at or link["expires_at"],
        max_uses=link["max_uses"] if max_uses is _KEEP else max_uses,
        actor_id=actor_id,
        role=role,
        audience_mode=str(link.get("audience_mode") or "otp"),
    )
    await audit.record(
        conn,
        event=Event.LINK_REMINTED,
        entity_type="consent_link",
        entity_id=fresh["link_id"],
        detail={
            "replaced": str(link["link_uuid"]),
            "site": str(link["site_uuid"]),
            "uses_on_replaced": link["use_count"],
        },
    )
    return link, fresh


async def revoke_link(conn: Conn, link_uuid: str, *, role: Any, actor_id: int) -> None:
    link = await _link_in_scope(conn, link_uuid, role=role, user_id=actor_id)
    revoked = await repo.revoke_link(conn, link["link_id"], actor_id)
    if not revoked:
        raise Conflict("That link is not active", code="link_not_active")
    await audit.record(
        conn,
        event=Event.LINK_REVOKED,
        entity_type="consent_link",
        entity_id=link["link_id"],
    )


async def record_link_opened(conn: Conn, token: str) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Resolve a link for its public page, and record that it was opened.

    Returns the link and its notice's languages.
    """
    link = await resolve_link(conn, token)
    languages = await notice_repo.languages_of(conn, link["notice_id"])
    await audit.record(
        conn,
        event=Event.LINK_OPENED,
        entity_type="consent_link",
        entity_id=link["link_id"],
    )
    return link, languages
