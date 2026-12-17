"""Rights requests: the only writer.

Every change to a request passes through here, so the audit row and the change
it describes share one transaction - a request that moved without a trail, or
a trail that names a move that rolled back, cannot happen.

The flows this implements are the five on the Privacy Engineering diagrams:
access (s.11), erasure (s.12(3)) with redaction for assets holding more than
one person, nomination (s.14) and grievance (s.13). Correction (s.12) shares
the generic path. Where the diagrams leave a question open, the default taken
here is stated at the point it applies, and it is always the one that can be
widened later without unwinding a record.
"""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from typing import Any, Final

from cmp.auth.authentication import otp
from cmp.auth.rate_limit import service as ratelimit
from cmp.core import offices
from cmp.core.config import settings
from cmp.core.enums import Disposition, NominationStatus
from cmp.core.enums import RightsItemState as ItemState
from cmp.core.enums import RightsRequestChannel as Channel
from cmp.core.enums import RightsRequestOutcome as Outcome
from cmp.core.enums import RightsRequestStatus as Status
from cmp.core.enums import RightsRequestType as Kind
from cmp.core.enums import RightsScopeDecision as Decision
from cmp.core.enums import RightsTicketStatus as Ticket
from cmp.core.errors import (
    BadRequest,
    Conflict,
    Forbidden,
    NotFound,
    RateLimited,
    ValidationFailed,
)
from cmp.core.logging import get_logger
from cmp.core.permissions import OFFICE_TITLES, Role
from cmp.core.portal_address import portal_base
from cmp.core.security import new_token, token_fingerprint
from cmp.db.repositories import breach_tickets as breach_ticket_repo
from cmp.db.repositories import holdings
from cmp.db.repositories import legal_holds as hold_repo
from cmp.db.repositories import registry as registry_repo
from cmp.db.repositories import rights as repo
from cmp.db.repositories import users as user_repo
from cmp.db.sql import Conn
from cmp.domain.audit import service as audit
from cmp.domain.audit.service import Event
from cmp.domain.breach import access
from cmp.domain.rights import clock, erasure, execution, public_reports, reach
from cmp.domain.rights import state_machine as sm
from cmp.domain.rights.scope import consent_scope, scope_text
from cmp.domain.rights.state_machine import RequestFacts
from cmp.infrastructure.dkms import DkmsUnavailable, opened, seal, unseal_value
from cmp.infrastructure.dkms.blind import index_of
from cmp.validation import choice, mask_contact, normalise_contact, normalise_mobile

log = get_logger("cmp.rights")

Row = dict[str, Any]

#: The one message a stranger gets from the public form, whatever happened.
#: Whether we hold records for the contact, whether a code went out, whether
#: it verified: none of it is confirmed to the person typing. The code goes to
#: the contact held for them, never to the one typed (an account's email before
#: its mobile, or the address a dismissed report came from), so the sentence
#: says where to look without saying whether anybody matched.
NEUTRAL_MESSAGE = (
    "Thank you. Your request has been recorded. If we hold records for the contact "
    "you gave, a verification code has been sent to the contact we hold for you."
)

#: A request with no account has a code only by the register: the address a
#: dismissed report came from (0065). Which it is, is the officers' to know, so
#: anybody else is refused in words that do not depend on it.
OFFICERS_ONLY: Final = (
    "Only the DPO or the Legal office can send or confirm a code for a request with no account."
)


# --------------------------------------------------------------------- facts
def facts_of(row: Row) -> RequestFacts:
    """The snapshot the state machine decides on."""
    return RequestFacts(
        request_type=str(row["request_type"]),
        verified=row["verification_status"] == "verified",
        verification_failed=row["verification_status"] == "failed",
        classified=row["classified_at"] is not None,
        intent_confirmed=row["intent_confirmed_at"] is not None,
        nominee=row["channel"] == Channel.NOMINEE,
        event_evidenced=row["trigger_evidenced_at"] is not None,
        about_dpo=bool(row["about_dpo"]),
        office_known=row.get("office_code") is not None,
        reviewer_assigned=row["reviewer_user_id"] is not None,
        holders_confirmed=int(row["holders_confirmed"] or 0),
        tickets_issued=int(row["tickets_issued"] or 0),
        tickets_outstanding=int(row["tickets_outstanding"] or 0),
        tickets_unescalated=int(row["tickets_unescalated"] or 0),
        tickets_to_review=int(row.get("tickets_to_review") or 0),
        holders_unsent=int(row.get("holders_unsent") or 0),
        items_undecided=int(row["items_undecided"] or 0),
    )


def clock_of(row: Row) -> dict[str, Any]:
    return clock.compute(
        row["received_at"], row["due_at"], closed=row["status"] == Status.CLOSED
    ).as_dict()


async def require(conn: Conn, request_uuid: str, *, role: Role | str, user_id: int) -> Row:
    """The scoped lookup. Out of scope is 404, never 403."""
    row = await repo.by_uuid(conn, request_uuid, role=role, user_id=user_id)
    if not row:
        raise NotFound("Rights request")
    return row


async def reload(conn: Conn, row: Row) -> Row:
    fresh = await repo.by_id(conn, int(row["request_id"]))
    assert fresh is not None
    return fresh


def _may_act(row: Row, role: Role | str) -> None:
    if not sm.may_act(role, facts_of(row)):
        raise Forbidden("This request is not yours to act on")


def _open(row: Row) -> None:
    if row["status"] == Status.CLOSED:
        raise Conflict(
            f"{row['reference']} is closed. Disagreement with the outcome is a grievance, "
            "which is a new request linked to this one.",
            code="request_closed",
        )


def _before_collation(row: Row) -> None:
    _open(row)
    if Status(row["status"]) not in sm.OPEN_BEFORE_COLLATION:
        raise Conflict(
            "A response is being prepared. Finish it rather than closing the request early.",
            code="request_collating",
        )


async def _record(
    conn: Conn,
    row: Row,
    event: str,
    *,
    detail: dict[str, Any] | None = None,
    actor_user_id: int | None = None,
    entity_type: str = "rights_request",
    entity_id: int | None = None,
) -> None:
    await audit.record(
        conn,
        event=event,
        entity_type=entity_type,
        entity_id=entity_id if entity_id is not None else int(row["request_id"]),
        subject_user_id=row.get("subject_user_id"),
        actor_user_id=actor_user_id,
        detail={"reference": row["reference"], **(detail or {})},
    )


async def adopt_for_account(conn: Conn, *, user_id: int, contact: str) -> int:
    """At a code sign-in to the portal: the requests made with this contact and
    no account behind it become this account's, so they are on her "My
    requests" - a refusal and its reason included. A member of staff's made on
    the public form before it matched staff accounts were never joined
    (2026-12-07). Returns how many."""
    rows = await repo.adopt_by_contact(conn, user_id=user_id, contact=contact)
    for row in rows:
        await _record(conn, row, Event.RIGHTS_ACCOUNT_LINKED, actor_user_id=user_id)
    return len(rows)


def contact_for(row: Row) -> str | None:
    """Where a message about this request goes.

    A nominee acting is written to, not the principal - she may be exactly as
    incapacitated as claimed. Otherwise the stored contact where there is one,
    and what was typed on the form where there is not.
    """
    if row["channel"] == Channel.NOMINEE:
        return row.get("nominee_contact")
    return row.get("subject_email") or row.get("submitted_contact")


def _dispatch(task_name: str, *args: Any) -> None:
    """Queue a notification without failing the request that queued it."""
    from cmp.tasks import dispatch
    from cmp.tasks.notifications import rights as tasks

    dispatch.dispatch_optional(getattr(tasks, task_name), *args)


# ------------------------------------------------------------------- receipt
#: The requests the Privacy Office takes (DPO, 2026-10-07): access, erasure
#: and a grievance, each about everything held - never one project or consent.
#: Correction is not taken as a request; a person corrects their own name
#: from their account (S3-05). Rows of another kind from before keep it.
TAKEN: Final = (Kind.ACCESS, Kind.ERASURE, Kind.GRIEVANCE)


def taken(request_type: Kind | str, *, field: str = "request_type") -> Kind:
    """The kind, if it is one the office takes; otherwise a refusal that says
    which it does - and, for a correction, where she can make one."""
    if str(request_type) not in {k.value for k in Kind}:
        raise ValidationFailed("Choose access, erasure or grievance", field=field)
    kind = Kind(str(request_type))
    if kind not in TAKEN:
        raise ValidationFailed(
            "Requests are for access, erasure or a grievance. A correction to your name "
            "can be made from your account.",
            field=field,
        )
    return kind


async def create(
    conn: Conn,
    *,
    request_type: Kind | str,
    channel: Channel | str,
    request_text: str,
    submitted_contact: str,
    submitted_name: str | None = None,
    subject_user_id: int | None = None,
    actor_id: int | None = None,
    verification_method: str | None = None,
    verification_note: str | None = None,
    linked_request_id: int | None = None,
    nomination_id: int | None = None,
    trigger_event: str | None = None,
    trigger_evidence_ref: str | None = None,
    trigger_evidence_hash: str | None = None,
    about_dpo: bool = False,
    consent_id: int | None = None,
    office: str | None = None,
) -> Row:
    """Make the record. Dashboard, notice link, email, nominee: all the same row.

    `consent_id` confines the request to one consent: what she asks about, and
    everything done in answer, is the data under that consent and no other.

    `office` places it with an office (ADR 0032, 0055); left out, it is worked
    out on receipt (`office_for`), and a request no office can be named for
    goes to the shared intake, where both see it until one claims it.

    The clock starts here. `due_at` is computed from the published period and
    written to the row, so the deadline of this request is what it was told,
    whatever the setting says later.
    """
    kind = taken(request_type)
    now = datetime.now(UTC)
    verified = verification_method in ("session", "code", "manual")
    row = await repo.create(
        conn,
        request_type=kind.value,
        channel=Channel(channel).value,
        subject_user_id=subject_user_id,
        submitted_name=submitted_name,
        submitted_contact=submitted_contact,
        request_text=request_text,
        due_at=clock.due_for(kind, now),
        created_by=actor_id,
        verification_method=verification_method,
        verification_status="verified" if verified else "pending",
        verified_by=actor_id if verification_method == "manual" else None,
        verification_note=verification_note,
        linked_request_id=linked_request_id,
        nomination_id=nomination_id,
        trigger_event=trigger_event,
        trigger_evidence_ref=trigger_evidence_ref,
        trigger_evidence_hash=trigger_evidence_hash,
        about_dpo=about_dpo,
        consent_id=consent_id,
        office=office
        or await office_for(
            conn,
            channel=Channel(channel),
            subject_user_id=subject_user_id,
            consent_id=consent_id,
            linked_request_id=linked_request_id,
        ),
    )
    full = await reload(conn, row)
    await _record(
        conn,
        full,
        Event.RIGHTS_REQUEST_RECEIVED,
        actor_user_id=actor_id,
        detail={
            "request_type": kind.value,
            "channel": str(channel),
            "due_at": full["due_at"].isoformat(),
            "verification": full["verification_status"],
            "linked": full.get("linked_reference"),
            "confined_to_consent": str(full["consent_uuid"]) if full.get("consent_id") else None,
        },
    )
    if verified:
        full = await acknowledge(conn, full, actor_id=actor_id)
    # The office is told a request arrived; administrators, if it is a
    # grievance about the DPO (2026-10-08).
    from cmp.domain import alerts

    await alerts.rights_received(conn, full)
    if full.get("about_dpo"):
        await alerts.grievance_about_dpo(conn, full)
    return full


async def office_for(
    conn: Conn,
    *,
    channel: Channel,
    subject_user_id: int | None,
    consent_id: int | None,
    linked_request_id: int | None,
) -> str | None:
    """Which office a request belongs to, from what is known on receipt
    (`hr-track.md` §5): the office of the consent it is confined to; the
    office of the request it follows (a dispute, a re-run); the one office
    whose notices she holds a current consent on. Nothing - the public form,
    a stranger, standing in both offices - is the shared intake (None)."""
    if consent_id is not None:
        return await repo.office_of_consent(conn, consent_id)
    if linked_request_id is not None:
        linked = await repo.by_id(conn, linked_request_id)
        if linked and linked.get("office_code"):
            return str(linked["office_code"])
    if channel == Channel.PUBLIC_FORM or subject_user_id is None:
        return None
    standing = await repo.standing_offices(conn, subject_user_id)
    return standing[0] if len(standing) == 1 else None


async def offices_of(conn: Conn, subject_user_id: int) -> list[str]:
    """The offices her requests can go to: those whose notices she holds a
    current consent on. Two, and the portal asks her which (or both)."""
    return await repo.standing_offices(conn, subject_user_id)


async def claim(
    conn: Conn, row: Row, *, role: Role | str, office: str | None, actor_id: int
) -> Row:
    """Out of the shared intake, into the claiming officer's office's queue.
    Once: a request an office holds is moved by transfer, never claimed."""
    _may_act(row, role)
    _open(row)
    if not office:
        raise Forbidden("Only an office's officer claims a request")
    if row.get("office_code") is not None:
        raise Conflict(
            f"This request is already with the {OFFICE_TITLES[str(row['office_code'])]}",
            code="already_claimed",
        )
    if not await repo.claim(conn, int(row["request_id"]), office=office, claimed_by=actor_id):
        raise Conflict("Another office claimed it first", code="already_claimed")
    row = await reload(conn, row)
    await _record(
        conn, row, Event.RIGHTS_CLAIMED, actor_user_id=actor_id, detail={"office": office}
    )
    return row


async def transfer(
    conn: Conn, row: Row, *, role: Role | str, to_office: str, reason: str, actor_id: int
) -> Row:
    """To the other office, with the reason (`hr-track.md` §5). D0, the due
    date and the checkpoints do not move; holders derived so far stay. The
    receiving office's officers are emailed. The request leaves the sender's
    view with the statement that moves it."""
    _may_act(row, role)
    _open(row)
    if to_office not in offices.CODES:
        raise ValidationFailed("Choose rnd or hr", field="office")
    to = to_office
    current = row.get("office_code")
    if current is None:
        raise Conflict(
            "A request in the shared intake is claimed, not transferred", code="unclaimed"
        )
    if to == current:
        raise ValidationFailed("It is already this office's", field="office")
    reason = (reason or "").strip()
    if not reason:
        raise ValidationFailed("Say why it belongs to the other office", field="reason")
    await repo.transfer(
        conn, int(row["request_id"]), to_office=to, transferred_by=actor_id, reason=reason
    )
    moved = await reload(conn, row)
    await _record(
        conn,
        moved,
        Event.RIGHTS_TRANSFERRED,
        actor_user_id=actor_id,
        detail={"from": current, "to": to},
    )
    from cmp.domain import alerts

    await alerts.rights_transferred(conn, moved, from_office=str(current))
    return moved


async def acknowledge(conn: Conn, row: Row, *, actor_id: int | None) -> Row:
    """Reference number, expected date, and what she will receive.

    Idempotent: the first acknowledgement sets the timestamp; a re-send keeps
    it, because "when was she told" is the date the clock checkpoint is about.
    """
    if row["acknowledged_at"] is None:
        await repo.update(conn, int(row["request_id"]), acknowledged_at=datetime.now(UTC))
        row = await reload(conn, row)
    await _record(conn, row, Event.RIGHTS_ACKNOWLEDGED, actor_user_id=actor_id)
    for contact in _acknowledge_to(row):
        _dispatch(
            "send_rights_acknowledgement",
            contact,
            row["reference"],
            str(row["request_type"]),
            row["due_at"].date().isoformat(),
            clock.response_period_days(str(row["request_type"])),
        )
    return row


def _acknowledge_to(row: Row) -> list[str]:
    """Who is told a request has been received.

    The requester, by `contact_for` - for a nominee's request that is the
    nominee, because the principal may be exactly as incapacitated as claimed.

    And, where the claim is incapacity rather than death, the principal as
    well. Her account stays open, the request appears in her own list, and
    somebody exercising her rights in her name is a thing she should hear
    about from us rather than discover. Incapacity is also the claim she might
    be in a position to dispute. On a death claim there is nobody to write to,
    and writing anyway would be its own cruelty.
    """
    # Her own word on an incapacity claim is "Your nominee made a request for
    # you" (`alerts.nominee_request_made`, 2026-11-20), queued as the nominee
    # submits; an acknowledgement of a request she did not make would mislead.
    return [c for c in (contact_for(row),) if c]


# -------------------------------------------------------------- public form
async def submit_public(
    conn: Conn,
    *,
    request_type: Kind | str,
    contact: str,
    name: str | None,
    request_text: str,
    ip_address: str | None,
) -> dict[str, Any]:
    """A request from somebody who is not signed in.

    Recorded whether or not the contact matches anyone. If it does, a code goes
    to the *stored* channel for that person - never to the contact typed on the
    form, which is the whole point of verifying - and the reply is the same
    neutral sentence either way.

    A contact that matches no account, but is the address a dismissed report
    from the public link came from, is one we hold records for too (0065): the
    code goes to the address stored on the report, so the neutral sentence
    stays true for that reporter.
    """
    contact = contact.strip()
    await ratelimit.enforce(
        "rights_public_contact",
        ratelimit.contact_key(contact),
        limit=settings.otp_requests_per_contact_per_hour,
        window_s=3600,
        message="Too many requests for this contact. Try again later.",
    )
    if ip_address:
        await ratelimit.enforce(
            "rights_public_ip", ip_address, limit=20, window_s=3600, fail_open=True
        )

    matched = await user_repo.by_contact(conn, contact)
    subject_id = (
        # Any account, not only a data principal's (2026-12-07): a member of
        # staff is a data principal on the portal like anybody else, and a
        # request made with her own contact is hers. The code goes to that
        # contact all the same.
        int(matched["id"]) if matched else None
    )
    row = await create(
        conn,
        request_type=request_type,
        channel=Channel.PUBLIC_FORM,
        request_text=request_text,
        submitted_contact=contact,
        submitted_name=name,
        subject_user_id=subject_id,
    )
    if subject_id is not None and matched is not None:
        await _issue_code(conn, row, to=str(matched.get("email") or matched.get("mobile")))
    elif subject_id is None and (held := await public_reports.reporter_address(conn, contact)):
        await _issue_code(conn, row, to=held)
    return {"reference": row["reference"], "message": NEUTRAL_MESSAGE}


async def _issue_code(conn: Conn, row: Row, *, to: str) -> None:
    issued = await otp.issue(otp.Scope.RIGHTS_VERIFY, row["reference"])
    _dispatch("send_rights_verification_code", to, issued.code, row["reference"])
    await _record(conn, row, Event.RIGHTS_VERIFICATION_CODE_SENT, actor_user_id=None)


async def verify_public_code(conn: Conn, *, reference: str, code: str) -> dict[str, Any]:
    """The second half of the public form. One message for every failure."""
    row = await repo.by_reference(conn, reference.strip().upper())
    refused = BadRequest("Invalid or expired code", code="otp_invalid", field="code")
    if (
        not row
        or row["verification_status"] != "pending"
        or (
            row["subject_user_id"] is None
            and not await public_reports.reporter_address_for(conn, row)
        )
    ):
        # No code was ever issued for this reference. Same words as a wrong code:
        # distinguishing them would say whether the contact matched somebody.
        raise refused
    try:
        await otp.require(otp.Scope.RIGHTS_VERIFY, row["reference"], code)
    except (BadRequest, RateLimited):
        # A spent budget too, and a code of the wrong length, which a stranger is
        # never told apart from a wrong one: five tries answered "too many" would
        # say a code was issued, so that the contact is somebody's or sent a
        # report an office dismissed. The code is discarded with its budget, so
        # guessing stays bounded, and the route's limit per IP address is what
        # stops more tries.
        raise refused from None
    # The code proves that whoever made this request holds the address it went
    # to; it does not prove the address is the account holder's. An account can
    # carry an address somebody else typed (a nominee's, attached here by
    # `users.by_contact`), so nothing is stamped on the account: a stamp would
    # let that account's later requests find the address's dismissed reports.
    row = await _mark_verified(conn, row, method="code", actor_id=None, note=None)
    return {
        "ok": True,
        "reference": row["reference"],
        "message": (
            "Thank you, your identity is verified. You will hear from us by "
            f"{row['due_at'].date().isoformat()}."
        ),
    }


async def _mark_verified(
    conn: Conn, row: Row, *, method: str, actor_id: int | None, note: str | None
) -> Row:
    await repo.update(
        conn,
        int(row["request_id"]),
        verification_status="verified",
        verification_method=method,
        verified_at=datetime.now(UTC),
        verified_by=actor_id,
        verification_note=note,
    )
    row = await reload(conn, row)
    await _record(
        conn, row, Event.RIGHTS_VERIFIED, actor_user_id=actor_id, detail={"method": method}
    )
    return await acknowledge(conn, row, actor_id=actor_id)


# ------------------------------------------------------- staff: verification
async def code_channel(conn: Conn, row: Row, *, role: Role | str) -> bool | None:
    """Whether a code can go to a channel already held for this request: the
    account's, or, with no account, the address stored on a dismissed report
    the contact sent (0065). The console offers Send a code on it.

    None when the answer is not asked for: a role that does not read the
    register, which is the officers' (whether the contact sent a report is a
    fact about the register), a request no longer waiting for its identity to
    be verified, and a key service that did not answer, so the page opens
    anyway. Never the address."""
    if not public_reports.is_officer(role):
        return None
    if row["verification_status"] != "pending" or (
        Status(row["status"]) not in sm.OPEN_BEFORE_COLLATION
    ):
        return None
    if row["subject_user_id"] is not None:
        return True
    try:
        return await public_reports.reporter_address_for(conn, row) is not None
    except DkmsUnavailable:
        log.warning("rights.code_channel_unknown", reference=str(row["reference"]))
        return None


async def send_verification_code(conn: Conn, row: Row, *, role: Role | str, actor_id: int) -> Row:
    """A code to the channel we already hold for her - never one she supplies now.
    With no account, that is the address a dismissed report she sent came from,
    if the contact on the request is one (0065)."""
    _may_act(row, role)
    _before_collation(row)
    if row["verification_status"] == "verified":
        raise Conflict("Identity is already verified", code="already_verified")
    _officers_only_without_an_account(row, role)
    if row["subject_user_id"] is None and (
        held := await public_reports.reporter_address_for(conn, row)
    ):
        await _issue_code(conn, row, to=held)
        return await reload(conn, row)
    if row["subject_user_id"] is None:
        raise ValidationFailed(
            "The contact matches nobody we hold records for, so there is no stored channel "
            "to send a code to. Verify manually with a reason, or close as not verified.",
            field="subject_user_id",
        )
    to = row.get("subject_email") or row.get("subject_mobile")
    if not to:
        raise ValidationFailed("The account has no contact channel on file")
    await _issue_code(conn, row, to=str(to))
    return await reload(conn, row)


def _officers_only_without_an_account(row: Row, role: Role | str) -> None:
    """Send a code and Confirm, on a request with no account, are the officers'.

    Its only code is one to the address a dismissed report came from, so
    whether one was sent, or could be, says whether the contact sent such a
    report: a fact about the register, which `code_channel` keeps from anybody
    else. Asked of anybody else, the answer is the same whatever the register
    holds (a code to send, a wrong code's fifth try). Before anything is
    opened or a code is checked."""
    if row["subject_user_id"] is None and not public_reports.is_officer(role):
        raise Forbidden(OFFICERS_ONLY, code="officers_only")


async def confirm_verification_code(
    conn: Conn, row: Row, *, code: str, role: Role | str, actor_id: int
) -> Row:
    """An officer enters a code the requester read back over the phone."""
    _may_act(row, role)
    _before_collation(row)
    if row["verification_status"] == "verified":
        raise Conflict("Identity is already verified", code="already_verified")
    _officers_only_without_an_account(row, role)
    await otp.require(otp.Scope.RIGHTS_VERIFY, row["reference"], code)
    # Nothing stamped on the account, for the reason `verify_public_code` gives.
    return await _mark_verified(conn, row, method="code", actor_id=actor_id, note=None)


async def verify_manually(
    conn: Conn, row: Row, *, note: str, role: Role | str, actor_id: int
) -> Row:
    """Manual, with the reason recorded. The reason is the control."""
    _may_act(row, role)
    _before_collation(row)
    if not note.strip():
        raise ValidationFailed("Say how identity was established", field="note")
    if row["verification_status"] == "verified":
        raise Conflict("Identity is already verified", code="already_verified")
    return await _mark_verified(conn, row, method="manual", actor_id=actor_id, note=note.strip())


async def fail_verification(
    conn: Conn, row: Row, *, note: str | None, role: Role | str, actor_id: int | None
) -> Row:
    """No match, or verification not satisfied. Closed and audited.

    Nothing is confirmed either way to the requester: the message they get is
    neutral, and they may try again with a new request. It goes to the contact
    the request carries - for a form filled in by somebody we hold no account
    for, that is the address they typed. The wording says only that identity
    was not verified, never whether the contact matched anyone, so a probe
    learns nothing from it; and a person who genuinely asked and mistyped a
    code learns that the request is closed and can try again.
    """
    if actor_id is not None:
        _may_act(row, role)
    _before_collation(row)
    now = datetime.now(UTC)
    await repo.update(
        conn,
        int(row["request_id"]),
        verification_status="failed",
        verification_note=note,
        status=Status.CLOSED.value,
        outcome=Outcome.NOT_VERIFIED.value,
        closed_at=now,
    )
    row = await reload(conn, row)
    await _record(conn, row, Event.RIGHTS_VERIFICATION_FAILED, actor_user_id=actor_id)
    await _record(
        conn, row, Event.RIGHTS_CLOSED, actor_user_id=actor_id, detail={"outcome": "not_verified"}
    )
    contact = contact_for(row)
    if contact:
        _dispatch(
            "send_rights_closed",
            contact,
            row["reference"],
            "not_verified",
            "We could not verify the identity behind this request, so it has been closed. "
            "You may submit a new request at any time.",
        )
    return row


# ------------------------------------------------------ staff: classification
async def classify(
    conn: Conn,
    row: Row,
    *,
    request_type: Kind | str,
    note: str | None,
    role: Role | str,
    actor_id: int,
) -> Row:
    """Confirm what this is. The DPO can reclassify anything that arrived as free text.

    The clock is not restarted by a reclassification: it started when the
    request arrived, whatever it was called.
    """
    _may_act(row, role)
    _before_collation(row)
    # Confirming a request from before as what it is stays possible; turning
    # anything into a kind the office no longer takes does not.
    kind = (
        choice(Kind, request_type, field="request_type")
        if str(request_type) == row["request_type"]
        else taken(request_type)
    )
    if kind.value != row["request_type"] and Status(row["status"]) is not Status.RECEIVED:
        # What was settled before work began - erasure rather than withdrawal,
        # a reviewer for a complaint about the office - was settled for the
        # kind it was. A different kind is a different request.
        raise Conflict(
            "Work on this request has started, so its kind can no longer change. "
            "Refuse it and ask for a new request of the right kind.",
            code="classification_settled",
        )
    cols: dict[str, Any] = {"classified_at": datetime.now(UTC), "classified_by": actor_id}
    if kind.value != row["request_type"]:
        cols["original_type"] = row["original_type"] or row["request_type"]
        cols["request_type"] = kind.value
    await repo.update(conn, int(row["request_id"]), **cols)
    row = await reload(conn, row)
    await _record(
        conn,
        row,
        Event.RIGHTS_CLASSIFIED,
        actor_user_id=actor_id,
        # Whether a note was given, never its words: free text stays out of
        # the trail she reads (ADR 0015).
        detail={"request_type": kind.value, "note_given": bool(note and note.strip())},
    )
    return row


async def refuse(
    conn: Conn,
    row: Row,
    *,
    reason: str,
    role: Role | str,
    actor_id: int,
    files: list[dict[str, Any]] | None = None,
) -> Row:
    """Not a rights request, or refused. A refusal is still a response.

    Reason given in writing, plus the grievance route - the notification
    carries both, because a refusal without a route onward is a dead end the
    Act does not permit.

    `files` go with it as they go with a response (2026-11-12): the letter
    the reason rests on, the retention schedule, the order. Already in
    storage; kept on the request, named in the mail, and downloaded from her
    account for as long as a response's files are.
    """
    _may_act(row, role)
    _before_collation(row)
    if not reason.strip():
        raise ValidationFailed("A refusal needs its reason, in writing", field="reason")
    now = datetime.now(UTC)
    # Their names as she reads them in the mail, and as the trail keeps them:
    # sealed, like the file's own row - a name can say whose letter it is.
    released: list[str] = []
    on_trail: list[str] = []
    for f in files or []:
        kept = await repo.add_response_file(
            conn,
            int(row["request_id"]),
            file_ref=str(f["ref"]),
            file_hash=str(f["hash"]),
            file_name=str(f["name"]),
            size_bytes=int(f["size"]),
            content_type=f.get("content_type"),
            uploaded_by=actor_id,
        )
        released.append(str(f["name"]))
        on_trail.append(str(kept["file_name"]))
    # An account is where they are downloaded from, on a response's window. A
    # request with no account behind it has nowhere to read them, and the
    # mail says so.
    has_account = row.get("subject_user_id") is not None
    expires = (
        now + timedelta(days=settings.rights_download_ttl_days)
        if released and has_account
        else None
    )
    await repo.update(
        conn,
        int(row["request_id"]),
        status=Status.CLOSED.value,
        outcome=Outcome.REFUSED.value,
        refusal_reason=reason.strip(),
        response_text=reason.strip(),
        responded_at=now,
        responded_by=actor_id,
        download_expires_at=expires,
        closed_at=now,
    )
    row = await reload(conn, row)
    await _record(
        conn,
        row,
        Event.RIGHTS_CLOSED,
        actor_user_id=actor_id,
        detail={"outcome": "refused", "files_released": on_trail},
    )
    contact = contact_for(row)
    if contact:
        _dispatch(
            "send_rights_closed",
            contact,
            row["reference"],
            "refused",
            reason.strip() + _files_note(released, expires),
        )
    return row


def _files_note(names: list[str], expires: datetime | None) -> str:
    """What a closing mail says of the documents that go with it: their names,
    and where they are - her account until the date, or, for a request with no
    account behind it, the office that holds them."""
    if not names:
        return ""
    listed = "\n".join(f"- {name}" for name in names)
    count = "1 document goes" if len(names) == 1 else f"{len(names)} documents go"
    where = (
        f"Download from your account until {expires.date().isoformat()}: "
        f"{portal_base()}/my-requests"
        if expires
        else "Reply to this message and the office will send them to you."
    )
    return f"\n\n{count} with this decision:\n{listed}\n{where}"


async def reclassify_as_withdrawal(
    conn: Conn, row: Row, *, note: str | None, role: Role | str, actor_id: int
) -> Row:
    """She meant withdrawal.

    Different right, different outcome: withdrawal stops processing going
    forward and does not reach data already collected. Handled under s.6(4),
    from her own consent record, not under s.12(3) here.
    """
    _may_act(row, role)
    _before_collation(row)
    if row["request_type"] != Kind.ERASURE:
        raise Conflict("Only an erasure request can turn out to be a withdrawal")
    now = datetime.now(UTC)
    explanation = (
        "Withdrawing consent stops future processing for the purposes withdrawn. It does "
        "not delete data already collected - that is erasure, which is a separate request. "
        "You can withdraw from your consent record at any time; if you also want data "
        "erased, submit an erasure request and we will confirm which you mean."
    )
    await repo.update(
        conn,
        int(row["request_id"]),
        status=Status.CLOSED.value,
        outcome=Outcome.RECLASSIFIED_WITHDRAWAL.value,
        response_text=explanation,
        responded_at=now,
        responded_by=actor_id,
        closed_at=now,
    )
    row = await reload(conn, row)
    await _record(
        conn,
        row,
        Event.RIGHTS_CLOSED,
        actor_user_id=actor_id,
        detail={"outcome": "reclassified_withdrawal", "note_given": bool(note and note.strip())},
    )
    contact = contact_for(row)
    if contact:
        _dispatch(
            "send_rights_closed", contact, row["reference"], "reclassified_withdrawal", explanation
        )
    return row


async def confirm_intent(conn: Conn, row: Row, *, role: Role | str, actor_id: int) -> Row:
    """Erasure, not withdrawal: the DPO confirms which she means before anything is deleted."""
    _may_act(row, role)
    _before_collation(row)
    if row["request_type"] != Kind.ERASURE:
        raise Conflict("Only an erasure request carries this confirmation")
    await repo.update(conn, int(row["request_id"]), intent_confirmed_at=datetime.now(UTC))
    row = await reload(conn, row)
    await _record(conn, row, Event.RIGHTS_INTENT_CONFIRMED, actor_user_id=actor_id)
    return row


async def record_event_evidence(
    conn: Conn, row: Row, *, evidenced: bool, note: str | None, role: Role | str, actor_id: int
) -> Row:
    """Is the triggering event - death or incapacity - evidenced to our standard?

    The Act gives no standard of proof, so ours has to be published and applied
    consistently; the note records how this case met it or did not. A refusal
    goes to the nominee with the reason. She is not contacted.
    """
    _may_act(row, role)
    _before_collation(row)
    if row["channel"] != Channel.NOMINEE:
        raise Conflict("Only a request made by a nominee carries a triggering event")
    if evidenced:
        await repo.update(conn, int(row["request_id"]), trigger_evidenced_at=datetime.now(UTC))
        row = await reload(conn, row)
        await _record(
            conn,
            row,
            Event.RIGHTS_EVENT_EVIDENCED,
            actor_user_id=actor_id,
            detail={"note_given": bool(note and note.strip())},
        )
        if row["trigger_event"] == "death":
            await _close_account_on_death(conn, row, actor_id=actor_id)
        return row
    return await refuse(
        conn,
        row,
        reason=(
            "The event that would let a nominee act - death or incapacity - is not "
            "evidenced to the standard we publish."
            + (f" {note.strip()}" if note and note.strip() else "")
        ),
        role=role,
        actor_id=actor_id,
    )


async def _close_account_on_death(conn: Conn, row: Row, *, actor_id: int) -> None:
    """Death evidenced: the principal's account is deactivated and every
    session ended. Incapacity is different - the principal keeps the account
    and can follow what the nominee does. A claim alone does not do this;
    the DPO's finding that the event is evidenced does, which is why it sits
    here and not at the moment the nominee files."""
    principal_id = row.get("subject_user_id")
    if principal_id is None:
        return
    user = await user_repo.by_id(conn, int(principal_id))
    if not user or user["status"] == "deactivated":
        return
    await user_repo.set_status(conn, int(principal_id), "deactivated")
    from cmp.auth.sessions import service as sessions

    revoked = await sessions.revoke_all(int(principal_id))
    await audit.record(
        conn,
        event=Event.USER_DEACTIVATED,
        entity_type="auth_user",
        entity_id=int(principal_id),
        subject_user_id=int(principal_id),
        actor_user_id=actor_id,
        detail={
            "cause": "death evidenced on a nominee's request",
            "reference": row["reference"],
            "sessions_revoked": revoked,
        },
    )


async def escalate(conn: Conn, row: Row, *, role: Role | str, actor_id: int) -> Row:
    """The complaint is about the DPO. Accountability cannot review itself.

    Marking it hands the request to the administrator's scope and locks the
    DPO out of deciding it. Who the independent reviewer should be is an open
    question for Legal; the administrator is the default because it is the one
    role that already supervises the platform and holds no project.
    """
    _may_act(row, role)
    _open(row)
    if row["request_type"] != Kind.GRIEVANCE:
        raise Conflict("Only a grievance can be escalated to an independent reviewer")
    await repo.update(
        conn,
        int(row["request_id"]),
        escalated_at=row["escalated_at"] or datetime.now(UTC),
        about_dpo=True,
    )
    row = await reload(conn, row)
    await _record(conn, row, Event.RIGHTS_ESCALATED, actor_user_id=actor_id)
    from cmp.domain import alerts

    await alerts.grievance_about_dpo(conn, row)
    return row


async def assign_reviewer(
    conn: Conn, row: Row, *, reviewer_uuid: str, role: Role | str, actor_id: int
) -> Row:
    """An administrator names the reviewer for a grievance about an office -
    the DPO's or the Legal office's (0055 keeps `about_dpo` as the column)."""
    if Role(role) is not Role.ADMIN:
        raise Forbidden("Only an administrator assigns the independent reviewer")
    _open(row)
    if not row["about_dpo"]:
        raise Conflict("This grievance is not about the office, so the office reviews it")
    reviewer = await user_repo.by_uuid(conn, reviewer_uuid)
    if not reviewer or reviewer["status"] != "active":
        raise NotFound("User")
    if reviewer["role"] in (Role.DPO.value, Role.LEGAL.value):
        raise ValidationFailed(
            "The reviewer of a complaint about an office cannot be an office's officer",
            field="reviewer_uuid",
        )
    if reviewer["role"] != Role.ADMIN.value:
        raise ValidationFailed(
            "Only an administrator can reach escalated grievances; choose one",
            field="reviewer_uuid",
        )
    await repo.update(
        conn,
        int(row["request_id"]),
        reviewer_user_id=reviewer["id"],
        escalated_at=row["escalated_at"] or datetime.now(UTC),
    )
    row = await reload(conn, row)
    await _record(
        conn,
        row,
        Event.RIGHTS_REVIEWER_ASSIGNED,
        actor_user_id=actor_id,
        detail={"reviewer": reviewer_uuid},
    )
    from cmp.domain import alerts

    await alerts.reviewer_assigned(conn, request=row, reviewer=reviewer)
    return row


# --------------------------------------------------------------- transitions
def transitions(row: Row, *, role: Role | str) -> list[dict[str, object]]:
    return sm.available(row["status"], role, facts_of(row))


async def transition(
    conn: Conn, row: Row, *, to: str, reason: str | None, role: Role | str, actor_id: int
) -> Row:
    """Move a request along the path. The state machine is the gate."""
    choice(Status, to, field="to")
    match = sm.validate(
        current=row["status"], target=to, role=role, facts=facts_of(row), reason=reason
    )
    if match.via == "respond":
        raise Conflict("Closure is made by responding, which records the outcome as well")
    before = row["status"]
    detail: dict[str, Any] = {"from": before, "to": match.to.value, "reason_given": bool(reason)}
    if before == Status.COLLATING:
        # Back from collating (2026-10-08): the reason is a code, kept on the
        # trail - a holder to add, more needed from one, or other.
        if (reason or "").strip() not in sm.BACK_REASONS:
            raise ValidationFailed(
                "Say why it goes back: new_holder, more_from_holder or other", field="reason"
            )
        detail["why"] = (reason or "").strip()
    await repo.update(conn, int(row["request_id"]), status=match.to.value)
    row = await reload(conn, row)
    await _record(conn, row, Event.RIGHTS_STATUS_CHANGED, actor_user_id=actor_id, detail=detail)
    if before == Status.RECEIVED and row["status"] == Status.IN_PROGRESS:
        # Verified, classified and under way: the requester hears so, once.
        from cmp.domain import alerts

        await alerts.rights_in_progress(conn, request=row, contact=contact_for(row))
    return row


# ------------------------------------------------------------------- holders
async def _scope_ids(conn: Conn, row: Row) -> list[int] | None:
    """The consents a confined request reaches, or None for everything."""
    if not row.get("consent_id"):
        return None
    return await repo.consent_chain_ids(conn, int(row["consent_id"]))


def finds_holders_at_start(before: str, row: Row) -> bool:
    """Whether the platform reads the records for who holds her data by itself
    (the product owner, 2026-11-13): as work begins on a request the office
    has found valid - the move from received to in progress, which the state
    machine allows only once identity is verified, the request is classified,
    an office has it and, for an erasure, she has said she means erasure.

    Not for a grievance, which asks no holder anything; and not for a request
    with no person behind it, where there are no records to read and the
    office adds holders by hand. Not on the way back from collating either:
    the office is there for a reason of its own, and has the button."""
    return (
        before == Status.RECEIVED
        and row["status"] == Status.IN_PROGRESS
        and row["request_type"] != Kind.GRIEVANCE
        and row.get("subject_user_id") is not None
    )


async def derive_holders(
    conn: Conn, row: Row, *, role: Role | str, actor_id: int, automatic: bool = False
) -> list[Row]:
    """Who holds her data, from the records. The DPO confirms.

    Two readings. The processors that hold it: an export that carried her
    consent, an asset a source captured, an activity's category processors.
    And, since 0069, where a project or activity she gave consent in has none
    of those yet, who answers for it - a DCO Admin for a project, the HR PoC
    who runs an activity (the product owner, 2026-11-12) - because the first
    reading then finds nobody, and the page showed an empty list for a person
    with consents on record. One DCO Admin is named; where the office has
    several, the holder is found without one and the office chooses as it
    confirms. A consent with nobody at all is not dropped: `unowned_consents`
    lists it for the office to place by hand.

    A request confined to one consent names only the holders of data under it.

    `automatic`: read by the platform as work began (`finds_holders_at_start`)
    rather than by a press of "Find who holds the data"; the trail says which.
    Either way the same reading, and reading again refreshes what was found."""
    _may_act(row, role)
    _open(row)
    if row["subject_user_id"] is None:
        raise ValidationFailed(
            "Holders are derived from the records we hold about a person, and this request "
            "is not linked to one. Verify identity first, or add holders by hand."
        )
    scope_ids = await _scope_ids(conn, row)
    candidates = await holdings.holders_of_person(
        conn, int(row["subject_user_id"]), consent_ids=scope_ids
    )
    added = 0
    for c in candidates:
        result = await repo.add_holder(
            conn,
            int(row["request_id"]),
            processor_id=int(c["processor_id"]),
            label=str(c["legal_name"]),
            derived_from=(
                "export_line"
                if c["exports"]
                else "asset_consent"
                if c["assets"]
                else "activity_processor"
            ),
            evidence={
                "exports": list(c["exports"]),
                "assets": list(c["assets"]),
                "activities": list(c.get("activities") or []),
            },
        )
        if result.get("inserted"):
            added += 1
            if c["exports"] or c["assets"]:
                # Who answers for this processor, if the registry knows. The
                # officer can still pick another of its respondents when confirming.
                await _apply_respondent(conn, int(result["holder_id"]), int(c["processor_id"]))
            else:
                # An HR activity's: the category's respondent for it, else the
                # activity's HR PoC (open point F-15).
                await _apply_activity_respondent(
                    conn,
                    int(result["holder_id"]),
                    int(c["processor_id"]),
                    list(c.get("activities") or []),
                )
    owners = await holdings.owners_of_person(
        conn,
        int(row["subject_user_id"]),
        office_id=row.get("office_id"),
        consent_ids=scope_ids,
    )
    unowned = 0
    for o in owners:
        if not o["candidates"]:
            unowned += len(o["consents"])
            continue
        # One account to name: it answers in the console, as every account
        # that answers does. Several: the office chooses as it confirms.
        named = o["owner_id"] is not None
        result = await repo.add_holder(
            conn,
            int(row["request_id"]),
            processor_id=None,
            project_id=int(o["project_id"]),
            label=_owner_label(o),
            derived_from="project_owner",
            evidence={
                "project": str(o["project_uuid"]),
                "is_activity": bool(o["is_activity"]),
                "consents": [str(c["consent_uuid"]) for c in o["consents"]],
            },
            responder_user_id=int(o["owner_id"]) if named else None,
            responder_name=str(o["owner_name"]) if named else None,
            responder_contact=str(o["owner_email"]) if named else None,
            channel="portal" if named else "email",
        )
        if result.get("inserted"):
            added += 1
    await repo.update(conn, int(row["request_id"]), holders_derived_at=datetime.now(UTC))
    await _record(
        conn,
        row,
        Event.RIGHTS_HOLDERS_DERIVED,
        actor_user_id=actor_id,
        detail={
            "candidates": len(candidates),
            "owners": sum(1 for o in owners if o["candidates"]),
            "consents_without_owner": unowned,
            "added": added,
            "confined_to_consent": str(row["consent_uuid"]) if scope_ids is not None else None,
            # Only when it was: a press of the button leaves the row as it was.
            **({"automatic": True} if automatic else {}),
        },
    )
    return await repo.holders_of(conn, int(row["request_id"]))


def _owner_label(owner: Row) -> str:
    """Such a holder, as the table names it: the project or activity, and who
    is asked about it. The person is beside it, as who answers."""
    kind = "HR owner" if owner["is_activity"] else "DCO Admin"
    return f"{str(owner['project_name'])[:170]} · {kind}"


async def unowned_consents(conn: Conn, row: Row) -> list[dict[str, Any]]:
    """The consents nobody could be found for (0069): given in a project or
    activity no record names a holder for, and with nobody to answer for it -
    an office with no DCO Admin, an activity with no HR PoC. Listed once the
    records have been read, so the office sees what the list of holders does
    not cover and can add whoever holds it by hand. Empty before that, and
    for a request with no person behind it."""
    if row.get("holders_derived_at") is None or row.get("subject_user_id") is None:
        return []
    owners = await holdings.owners_of_person(
        conn,
        int(row["subject_user_id"]),
        office_id=row.get("office_id"),
        consent_ids=await _scope_ids(conn, row),
    )
    return [
        {
            "consent_uuid": str(c["consent_uuid"]),
            "project_uuid": str(o["project_uuid"]),
            "project_name": str(o["project_name"]),
            "is_activity": bool(o["is_activity"]),
            "notice_code": str(c["notice_code"]),
            "notice_version": int(c["notice_version"]),
            "at": c["at"],
            "withdrawal": bool(c["withdrawal"]),
        }
        for o in owners
        if not o["candidates"]
        for c in o["consents"]
    ]


def _ticket_email(raw: str | None) -> str | None:
    """A holder's address: the ticket is emailed to it, so it has to be one
    (2026-10-08). None when nothing was given."""
    if raw is None or not raw.strip():
        return None
    address = raw.strip()
    local, _, domain = address.partition("@")
    if not local or "." not in domain or " " in address or len(address) > 255:
        raise ValidationFailed(
            "Give an email address: the ticket is emailed to whoever answers",
            field="responder_contact",
        )
    return address


async def _has_respondents(conn: Conn, processor_id: int | None) -> bool:
    return bool(processor_id and await registry_repo.respondents_of(conn, processor_id))


def _reachable(holder: Row) -> bool:
    """Somebody to send the ticket to: an account, or an address."""
    return bool(holder.get("responder_user_id") or holder.get("responder_contact"))


async def add_holder(
    conn: Conn,
    row: Row,
    *,
    label: str,
    processor_uuid: str | None,
    responder_name: str | None,
    responder_contact: str | None,
    role: Role | str,
    actor_id: int,
) -> Row:
    """What the records miss, added and confirmed in one step - the DPO is the source."""
    _may_act(row, role)
    _open(row)
    processor_id: int | None = None
    if processor_uuid:
        processor = await registry_repo.processor_by_uuid(conn, processor_uuid)
        if not processor:
            raise NotFound("Processor")
        processor_id = int(processor["processor_id"])
        label = label.strip() or str(processor["legal_name"])
    if not label.strip():
        raise ValidationFailed("Name the holder", field="label")
    responder_contact = _ticket_email(responder_contact)
    if not responder_contact and not await _has_respondents(conn, processor_id):
        # The ticket is emailed once it is sent: whoever answers needs an
        # address now, or a processor that has registered respondents.
        raise ValidationFailed(
            "Give the email address of whoever answers for this holder",
            field="responder_contact",
        )
    result = await repo.add_holder(
        conn,
        int(row["request_id"]),
        processor_id=processor_id,
        label=label.strip(),
        derived_from="manual",
        evidence={},
        responder_name=responder_name,
        responder_contact=responder_contact,
    )
    await repo.update_holder(
        conn, int(result["holder_id"]), confirmed_at=datetime.now(UTC), confirmed_by=actor_id
    )
    if processor_id is not None and not (responder_name or responder_contact):
        await _apply_respondent(conn, int(result["holder_id"]), processor_id)
    await _record(
        conn,
        row,
        Event.RIGHTS_HOLDER_ADDED,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(result["holder_id"]),
        detail={"label": label.strip()},
    )
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), str(result["holder_uuid"]))
    assert holder is not None
    return holder


async def confirm_holder(
    conn: Conn,
    row: Row,
    *,
    holder_uuid: str,
    responder_name: str | None,
    responder_contact: str | None,
    role: Role | str,
    actor_id: int,
    respondent_uuid: str | None = None,
    responder_user_uuid: str | None = None,
) -> Row:
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    if holder["ticket_status"] != Ticket.PENDING and (
        respondent_uuid
        or responder_user_uuid
        or responder_name is not None
        or responder_contact is not None
    ):
        raise Conflict(
            "The ticket is sent: correct the email address on the ticket instead",
            code="ticket_already_sent",
        )
    responder_contact = _ticket_email(responder_contact)
    cols: dict[str, Any] = {}
    if holder["confirmed_at"] is None:
        cols.update(confirmed_at=datetime.now(UTC), confirmed_by=actor_id)
    if respondent_uuid:
        # One of the processor's registered respondents, chosen by the DPO.
        # Decides the channel with it: an account answers on the portal.
        if holder["processor_id"] is None:
            raise ValidationFailed(
                "Only a registered processor has respondents to choose from", field="respondent"
            )
        chosen = await registry_repo.respondent_by_uuid(
            conn, int(holder["processor_id"]), respondent_uuid
        )
        if chosen is None:
            raise NotFound("Respondent")
        cols.update(_respondent_columns(chosen))
    elif responder_user_uuid:
        cols.update(await _owner_account(conn, holder, responder_user_uuid))
    else:
        if responder_name is not None:
            cols["responder_name"] = responder_name
        if responder_contact is not None:
            cols["responder_contact"] = responder_contact
        if (responder_name or responder_contact) and holder.get("channel") == "portal":
            # Typing over an account's details means: not the portal after all.
            cols.update(respondent_id=None, responder_user_id=None, channel="email")
    await repo.update_holder(conn, int(holder["holder_id"]), **cols)
    if not _reachable({**holder, **cols}):
        raise ValidationFailed(
            f"Who answers for {holder['label']}? Choose a respondent, or give a name and an "
            "email address",
            field="responder_contact",
        )
    await _record(
        conn,
        row,
        Event.RIGHTS_HOLDER_CONFIRMED,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={"label": holder["label"]},
    )
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert fresh is not None
    return fresh


async def _owner_account(conn: Conn, holder: Row, user_uuid: str) -> dict[str, Any]:
    """The account the office chose to answer for a project or an activity
    (0069), as the holder's columns. Only for such a holder, and only one of
    the accounts that could have been found: a DCO Admin for a project, an HR
    PoC for an activity - an office with several DCO Admins says which here.
    Anybody else is typed, by name and address, as before."""
    if holder.get("project_id") is None:
        raise ValidationFailed(
            "Only a project's or an activity's holder is answered by a chosen account",
            field="responder_user_uuid",
        )
    wanted = Role.HR_USER if holder.get("is_activity") else Role.DCO_ADMIN
    account = await user_repo.by_uuid(conn, user_uuid)
    if not account or account["status"] != "active" or account["role"] != wanted.value:
        raise ValidationFailed(
            "Choose an active HR PoC"
            if holder.get("is_activity")
            else "Choose an active DCO Admin",
            field="responder_user_uuid",
        )
    return {
        "respondent_id": None,
        "responder_user_id": int(account["id"]),
        "responder_name": str(account["full_name"]),
        "responder_contact": str(account["email"]),
        "channel": "portal",
    }


def _default_instruction(row: Row) -> str:
    kind = Kind(row["request_type"])
    if kind is Kind.ERASURE:
        return (
            f"Erasure request {row['reference']}: for each item listed on this ticket, do "
            "what it says - erase it; where it also holds other people, remove the person "
            "named from it; or keep it until the date given - and erase anything else you "
            "hold for the person named. Return evidence of what was removed and how."
        )
    if kind is Kind.CORRECTION:
        return (
            f"Correction request {row['reference']}: correct the personal data you hold for "
            "the person named as instructed, and confirm what was changed."
        )
    return (
        f"Access request {row['reference']}: return a summary of the personal data you hold "
        "for the person named, the processing you carry out on it, and anyone you have "
        "shared it with. Use the structured return form."
    )


def default_instruction(row: Row) -> str:
    """What a ticket asks when the office writes nothing of its own: the
    standard words for the request's kind, and its confinement. Each holder's
    instruction starts from it (2026-10-08)."""
    text = _default_instruction(row)
    confinement = scope_text(consent_scope(row))
    return f"{text}\n\n{confinement}" if confinement else text


async def set_instruction(
    conn: Conn,
    row: Row,
    *,
    holder_uuid: str,
    instruction: str | None,
    role: Role | str,
    actor_id: int,
) -> Row:
    """This holder's own instruction, written before its ticket is sent.

    Kept on the holder (sealed, as the instruction always is) and sent with
    its ticket; empty goes back to the standard words. Once sent, what a
    ticket asks is fixed: anything more is a message on its thread.
    """
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    if holder["ticket_status"] != Ticket.PENDING:
        raise Conflict(
            "The ticket is sent: write to the holder on its thread instead",
            code="ticket_already_sent",
        )
    text = (instruction or "").strip() or None
    await repo.update_holder(conn, int(holder["holder_id"]), instruction=text)
    await _record(
        conn,
        row,
        Event.RIGHTS_HOLDER_INSTRUCTION_SET,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        # Whether there are words of the office's own; never the words.
        detail={"label": holder["label"], "own_words": text is not None},
    )
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert fresh is not None
    return fresh


async def issue_tickets(
    conn: Conn,
    row: Row,
    *,
    instruction: str | None,
    due_at: datetime | None,
    role: Role | str,
    actor_id: int,
) -> list[Row]:
    """One ticket per confirmed holder, with a named responder and an early date.

    The default due date is halfway through the period - early on purpose, so
    a holder that misses it can be escalated once and the response still go
    out on time. Issuing moves the request to awaiting holders.
    """
    _may_act(row, role)
    _open(row)
    if Status(row["status"]) not in (Status.IN_PROGRESS, Status.AWAITING_HOLDERS):
        raise Conflict("Tickets are issued once work has started and before collation")
    holders = await repo.holders_of(conn, int(row["request_id"]))
    to_issue = [
        h for h in holders if h["confirmed_at"] is not None and h["ticket_status"] == "pending"
    ]
    if not to_issue:
        raise Conflict(
            "No confirmed holder is waiting for a ticket. Confirm the holders first.",
            code="no_holders",
        )
    if row["request_type"] == Kind.ERASURE:
        await _refuse_under_hold(conn, row)
    nobody = [str(h["label"]) for h in to_issue if not _reachable(h)]
    if nobody:
        raise Conflict(
            "Give an email address to " + ", ".join(nobody) + " before sending: each "
            "ticket is emailed to whoever answers",
            code="holder_without_address",
        )
    when = due_at or clock.compute(row["received_at"], row["due_at"]).halfway_at
    if when > row["due_at"]:
        raise ValidationFailed("A ticket cannot fall due after the response itself", field="due_at")
    shared = (instruction or "").strip() or _default_instruction(row)
    scope = consent_scope(row)
    confinement = scope_text(scope)
    scope_ids = await _scope_ids(conn, row)
    now = datetime.now(UTC)
    for h in to_issue:
        # How this holder is reached is settled as its ticket goes (0049):
        # a console login - temporary if need be - or a link on the portal.
        h = await reach.place(conn, row, h, actor_id=actor_id)
        # The holder's own words where the office wrote them (2026-10-08),
        # otherwise what was written for all of them, or the standard words.
        own = await unseal_value("rights_request_holder", "instruction", h.get("instruction"))
        text = str(own).strip() if own and str(own).strip() else shared
        # A confined request says so on every ticket, whatever the DPO wrote:
        # the holder acts on the data under that consent and nothing else.
        if confinement and confinement not in text:
            text = f"{text}\n\n{confinement}"
        if row["request_type"] == Kind.ERASURE and h.get("processor_id"):
            # Items found before this holder was are its own once it is asked.
            await repo.link_items_to_holder(
                conn, int(row["request_id"]), int(h["holder_id"]), int(h["processor_id"])
            )
        # What the platform already knows, written for this holder, before it
        # is asked for anything. Kept on the holder as it stood on the day.
        brief: dict[str, Any] | None = None
        if row.get("subject_user_id") is not None:
            brief = await repo.holder_brief(
                conn,
                subject_user_id=int(row["subject_user_id"]),
                processor_id=int(h["processor_id"]) if h.get("processor_id") else None,
                # A project's or activity's owner is asked about that project.
                project_id=int(h["project_id"]) if h.get("project_id") else None,
                consent_ids=scope_ids,
                scope=scope,
            )
        await repo.update_holder(
            conn,
            int(h["holder_id"]),
            ticket_status=Ticket.ISSUED.value,
            instruction=text,
            issued_at=now,
            due_at=when,
            brief=brief,
        )
        prose = brief_text(await opened_brief(brief)) if brief is not None else ""
        if brief is not None:
            await repo.add_message(
                conn, int(h["holder_id"]), side="system", kind="brief", body=prose
            )
        await repo.add_message(
            conn,
            int(h["holder_id"]),
            side="office",
            kind="instruction",
            body=f"{text}\n\nPlease return by {when.date().isoformat()}.",
            author_user_id=actor_id,
        )
        await repo.mark_thread_read(conn, int(h["holder_id"]), side="office")
        await _record(
            conn,
            row,
            Event.RIGHTS_TICKET_ISSUED,
            actor_user_id=actor_id,
            entity_type="rights_request_holder",
            entity_id=int(h["holder_id"]),
            detail={"label": h["label"], "due_at": when.isoformat()},
        )
        await _deliver_ticket(
            conn,
            h,
            reference=str(row["reference"]),
            text=text,
            due=when,
            actor_id=actor_id,
            brief_text=prose,
        )
    if row["status"] == Status.IN_PROGRESS:
        fresh = await reload(conn, row)
        await transition(
            conn,
            fresh,
            to=Status.AWAITING_HOLDERS.value,
            reason=None,
            role=role,
            actor_id=actor_id,
        )
    return await repo.holders_of(conn, int(row["request_id"]))


async def _refuse_under_hold(conn: Conn, row: Row) -> None:
    """No erasure instruction goes to a holder while a legal hold covers her,
    or any asset in the request's scope - the same holds that stop the
    executor (`erasure.execute`)."""
    subject = row.get("subject_user_id")
    if subject is not None:
        # Serialised with a hold being placed on her (review ARCH-8).
        await hold_repo.lock_person(conn, int(subject))
        if await hold_repo.active_covering(conn, asset_id=None, subject_user_id=int(subject)):
            raise Conflict(
                "A legal hold covers this person. No erasure ticket goes out until it is released.",
                code="legal_hold",
            )
    for item in await repo.items_of(conn, int(row["request_id"])):
        if await hold_repo.active_covering(
            conn, asset_id=int(item["asset_id"]), subject_user_id=None
        ):
            raise Conflict(
                f"A legal hold covers {execution.label(item)}. No erasure ticket goes out "
                "until it is released, or the item is taken out of scope.",
                code="legal_hold",
            )


async def _settle(conn: Conn, row: Row, *, actor_id: int | None) -> None:
    """The last open ticket is back: the request moves on by itself.

    Issuing tickets moved the request to awaiting holders without anybody
    asking; the return of the last one moves it to collating the same way.
    Left where it was, the register kept saying "awaiting holders" about a
    request with nothing outstanding, and the DPO had to notice and move it
    by hand. Withdrawn tickets count as settled - they are not a gap.
    """
    fresh = await reload(conn, row)
    if Status(fresh["status"]) is not Status.AWAITING_HOLDERS:
        return
    if int(fresh["tickets_outstanding"] or 0) > 0:
        return
    # An answer counts once the office accepts it (0048).
    if int(fresh.get("tickets_to_review") or 0) > 0:
        return
    # A confirmed holder not yet sent its ticket is still to be asked.
    if int(fresh.get("holders_unsent") or 0) > 0:
        return
    await repo.update(conn, int(fresh["request_id"]), status=Status.COLLATING.value)
    fresh = await reload(conn, fresh)
    await _record(
        conn,
        fresh,
        Event.RIGHTS_STATUS_CHANGED,
        actor_user_id=actor_id,
        detail={
            "from": Status.AWAITING_HOLDERS.value,
            "to": Status.COLLATING.value,
            "cause": "Every answer has been accepted, or its ticket withdrawn",
            "automatic": True,
        },
    )


async def return_ticket(
    conn: Conn,
    row: Row,
    *,
    holder_uuid: str,
    summary: str,
    outcome: str,
    evidence_ref: str | None,
    evidence_hash: str | None,
    role: Role | str,
    actor_id: int,
    evidence_name: str | None = None,
) -> Row:
    """What came back: a confirmation of what was done and how - not an assurance.

    `outcome` is what the holder says it did - done, partial or failed - and
    only `done` counts as done (review DPDP-1).
    """
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    if holder["ticket_status"] not in (Ticket.ISSUED, Ticket.ESCALATED):
        raise Conflict("This holder has no open ticket to return", code="ticket_not_open")
    if not summary.strip():
        raise ValidationFailed("Record what the holder returned", field="summary")
    said = choice(execution.ReturnOutcome, outcome, field="outcome")
    await repo.update_holder(
        conn,
        int(holder["holder_id"]),
        ticket_status=Ticket.RETURNED.value,
        returned_at=datetime.now(UTC),
        return_summary=summary.strip(),
        return_outcome=said.value,
        return_evidence_ref=evidence_ref,
        return_evidence_hash=evidence_hash,
        return_evidence_name=evidence_name,
        # The office wrote it, so it is reviewed as it is recorded (0048).
        accepted_at=datetime.now(UTC),
        accepted_by=actor_id,
    )
    await repo.add_message(
        conn,
        int(holder["holder_id"]),
        side="office",
        kind="return",
        body=summary.strip(),
        author_user_id=actor_id,
        evidence_ref=evidence_ref,
        evidence_hash=evidence_hash,
        evidence_name=evidence_name,
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_TICKET_RETURNED,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={
            "label": holder["label"],
            "evidence_sha256": evidence_hash,
            "outcome": said.value,
            "accepted": True,
        },
    )
    if holder.get("channel") == "portal" or reach.external(holder):
        # A holder who answers in the console or by its link is told their
        # answer was taken for them.
        await _tell_holder(
            conn,
            row,
            holder,
            author_id=actor_id,
            body="The Privacy Office has recorded your answer to this ticket for you:\n\n"
            + summary.strip(),
            event="The Privacy Office has recorded your answer to this ticket for you.",
        )
    await _settle(conn, row, actor_id=actor_id)
    # An accepted return is the evidence the holder's copy is gone.
    await erasure.execute_request(conn, row, actor_id=actor_id)
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert fresh is not None
    return fresh


async def accept_ticket(
    conn: Conn, row: Row, *, holder_uuid: str, role: Role | str, actor_id: int
) -> Row:
    """The office has read the answer and takes it (0048): only now does it
    count - toward collating, and toward an erasure being done. The holder is
    told."""
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    if holder["ticket_status"] != Ticket.RETURNED or holder.get("accepted_at"):
        raise Conflict("There is no answer waiting for review", code="nothing_to_review")
    await repo.update_holder(
        conn, int(holder["holder_id"]), accepted_at=datetime.now(UTC), accepted_by=actor_id
    )
    await repo.add_message(
        conn,
        int(holder["holder_id"]),
        side="system",
        kind="status",
        body="The Privacy Office accepted this answer.",
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_TICKET_ACCEPTED,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={"label": holder["label"], "outcome": holder.get("return_outcome")},
    )
    if holder.get("channel") == "portal" or reach.external(holder):
        await _tell_holder(
            conn,
            row,
            holder,
            author_id=actor_id,
            body="The Privacy Office has accepted your answer. Nothing more is needed on this "
            "ticket.",
            event="The Privacy Office has accepted your answer. Nothing more is needed on this "
            "ticket.",
        )
    await _settle(conn, row, actor_id=actor_id)
    await erasure.execute_request(conn, row, actor_id=actor_id)
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert fresh is not None
    return fresh


async def reopen_ticket(
    conn: Conn, row: Row, *, holder_uuid: str, due_on: date, role: Role | str, actor_id: int
) -> Row:
    """A ticket withdrawn in error goes back to its holder, with a new date."""
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    if holder["ticket_status"] != Ticket.WITHDRAWN:
        raise Conflict("Only a withdrawn ticket can be reopened", code="ticket_not_withdrawn")
    if due_on < datetime.now(UTC).date():
        raise ValidationFailed("The new date cannot be in the past", field="due_on")
    due = datetime.combine(due_on, datetime.max.time(), tzinfo=UTC).replace(microsecond=0)
    await repo.update_holder(
        conn, int(holder["holder_id"]), ticket_status=Ticket.ISSUED.value, due_at=due
    )
    await _restore_access(conn, row, holder, actor_id=actor_id)
    await repo.add_message(
        conn,
        int(holder["holder_id"]),
        side="office",
        kind="status",
        body=f"This ticket is open again. Please answer by {due_on.isoformat()}.",
        author_user_id=actor_id,
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_TICKET_REOPENED,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={"label": holder["label"], "due_on": due_on.isoformat()},
    )
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert fresh is not None
    await _tell_holder(
        conn,
        row,
        fresh,
        author_id=actor_id,
        body=f"This ticket is open again. Please answer by {due_on.isoformat()}.",
        event="The Privacy Office has opened this ticket again.",
    )
    if Status(row["status"]) is Status.COLLATING:
        await repo.update(conn, int(row["request_id"]), status=Status.AWAITING_HOLDERS.value)
    return fresh


async def _restore_access(conn: Conn, row: Row, holder: Row, *, actor_id: int) -> None:
    """A reopened ticket held on a temporary login gets the login back."""
    if holder.get("channel") != "portal" or not holder.get("responder_user_id"):
        return
    if await breach_ticket_repo.open_holder_grants(conn, int(holder["holder_id"])):
        return
    user = await user_repo.by_id(conn, int(holder["responder_user_id"]))
    if user is None or str(user["role"]) != Role.BREACH_HOLDER.value:
        return
    await access.grant_for_holder(
        conn,
        holder_id=int(holder["holder_id"]),
        reference=str(row["reference"]),
        user=user,
        created=False,
        actor_id=actor_id,
        cause="reopened",
    )


async def remove_holder(
    conn: Conn, row: Row, *, holder_uuid: str, role: Role | str, actor_id: int
) -> None:
    """A holder found by mistake, while nothing has been sent to it."""
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    if not await repo.remove_holder(conn, int(holder["holder_id"])):
        raise Conflict(
            "This holder has been sent a ticket, or the erasure scope names it - withdraw "
            "its ticket instead",
            code="holder_in_use",
        )
    await _record(
        conn,
        row,
        Event.RIGHTS_HOLDER_REMOVED,
        actor_user_id=actor_id,
        detail={"label": holder["label"], "derived_from": holder.get("derived_from")},
    )


async def escalate_ticket(
    conn: Conn, row: Row, *, holder_uuid: str, role: Role | str, actor_id: int
) -> Row:
    """A holder missed its date. Escalate once; the clock does not pause."""
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    if holder["ticket_status"] != Ticket.ISSUED:
        raise Conflict(
            "A final reminder goes once, to a ticket still waiting", code="ticket_not_open"
        )
    from cmp.domain.rights import tickets as ticket_view

    if not ticket_view.overdue(holder):
        raise Conflict(
            "A final reminder is for a ticket past its date; send an ordinary reminder",
            code="ticket_not_overdue",
        )
    await repo.update_holder(
        conn,
        int(holder["holder_id"]),
        ticket_status=Ticket.ESCALATED.value,
        escalated_at=datetime.now(UTC),
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_TICKET_ESCALATED,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={"label": holder["label"]},
    )
    holder = await _linked(conn, holder)
    to = await _ticket_address(holder)
    if to:
        due = holder["due_at"] or datetime.now(UTC)
        where, by_link = _route(holder)
        _dispatch(
            "send_ticket_reminder",
            to,
            row["reference"],
            str(holder["label"]),
            due.date().isoformat(),
            (due.date() - datetime.now(UTC).date()).days,
            where,
            True,
            by_link,
        )
    await repo.append_contact(
        conn,
        int(holder["holder_id"]),
        _contact_entry(
            "escalated",
            to=await _sealed_address(holder) if to else None,
            by=actor_id,
            note="Escalation sent" if to else None,
        ),
    )
    await repo.add_message(
        conn,
        int(holder["holder_id"]),
        side="office",
        kind="escalation",
        body="Final reminder: the date for this ticket has passed. Please answer it now.",
        author_user_id=actor_id,
    )
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert fresh is not None
    return fresh


# ------------------------------------------------- respondents and channels
def _respondent_columns(rs: Row) -> dict[str, Any]:
    """The holder columns a chosen respondent sets. An account means the
    portal; a name and address mean email."""
    if rs.get("user_id"):
        return {
            "respondent_id": int(rs["respondent_id"]),
            "responder_user_id": int(rs["user_id"]),
            "responder_name": str(rs.get("user_name") or rs["name"]),
            "responder_contact": str(rs.get("user_email") or rs["contact"]),
            "channel": "portal",
        }
    return {
        "respondent_id": int(rs["respondent_id"]),
        "responder_user_id": None,
        "responder_name": str(rs["name"]),
        "responder_contact": str(rs["contact"]),
        "channel": "email",
    }


async def _apply_activity_respondent(
    conn: Conn, holder_id: int, processor_id: int, activity_uuids: list[str]
) -> None:
    """An HR activity's holder answers through the account its category names
    for the processor, else the activity's HR PoC (F-15): in the console, as
    every account respondent does."""
    from cmp.db.repositories import hr_activities as activity_repo

    account = await activity_repo.respondent_for_processor(
        conn, processor_id=processor_id, activity_uuids=activity_uuids
    )
    if account:
        await repo.update_holder(
            conn,
            holder_id,
            respondent_id=None,
            responder_user_id=int(account["id"]),
            responder_name=str(account["full_name"]),
            responder_contact=str(account["email"]),
            channel="portal",
        )


async def _apply_respondent(conn: Conn, holder_id: int, processor_id: int) -> None:
    """The processor's first respondent, where it has one. Nothing otherwise."""
    respondents = await registry_repo.respondents_of(conn, processor_id)
    if respondents:
        await repo.update_holder(conn, holder_id, **_respondent_columns(respondents[0]))


async def _responder_named(holder: Row) -> str:
    """Who answers a ticket, in words, for a line written onto its thread.

    `responder_name` is sealed at rest, and a thread line is sealed whole: the
    name left as it is read put ciphertext inside the line, and the reader saw
    "Reminder sent to SE::..." (found 2026-11-12, reading a ticket through the
    relay). Opened here, the one place a sentence is about to be made of it.
    """
    name = await unseal_value(
        "rights_request_holder", "responder_name", holder.get("responder_name")
    )
    return str(name or holder["label"])


async def _ticket_address(holder: Row) -> str | None:
    """Where a ticket's message goes. An account's own address on the portal
    channel - a courtesy copy; the ticket itself is in their console.

    `responder_contact` is sealed at rest, so it is opened here, at the one
    place a message is actually about to be sent to it.
    """
    contact = await unseal_value(
        "rights_request_holder", "responder_contact", holder.get("responder_contact")
    )
    if holder.get("channel") == "portal":
        return str(holder.get("responder_user_email") or contact or "") or None
    return str(contact or "") or None


async def _sealed_address(holder: Row) -> str | None:
    """The address a ticket's messages go to, sealed, for the contact log.

    The log is jsonb on the holder and is served to the console as it stands;
    the console opens a sealed value wherever it sits, and an address in the
    clear here would be the one copy nobody sealed. The row's own value is
    already ciphertext; a row from before sealing is sealed on the way in.
    `_ticket_address` is the opened form, for the message about to be sent.
    """
    if holder.get("channel") == "portal":
        raw = holder.get("responder_user_email") or holder.get("responder_contact")
    else:
        raw = holder.get("responder_contact")
    if not raw:
        return None
    if str(raw).startswith("SE::"):
        return str(raw)
    sealed = await seal("rights_request_holder", {"responder_contact": str(raw)})
    return str(sealed["responder_contact"])


def _contact_entry(
    kind: str, *, to: str | None, by: int | None, note: str | None = None
) -> dict[str, Any]:
    """One line of a holder's contact log. `to` is the sealed address (`_sealed_address`)."""
    return {
        "at": datetime.now(UTC).isoformat(),
        "kind": kind,
        "to": to,
        "by": by,
        "note": note,
    }


def _route(holder: Row) -> tuple[str | None, bool]:
    """Where the holder answers, and whether that is a link on the portal -
    in which case an email to them carries the link and nothing else."""
    if holder.get("channel") == "portal":
        return _console_url(f"/tickets?ticket={holder['holder_uuid']}"), False
    if reach.external(holder):
        return reach.link_url(holder), True
    return None, False


async def _linked(conn: Conn, holder: Row) -> Row:
    """An external holder whose ticket went before links (0049) is given one
    the first time anything is sent to it, so it can answer on the portal."""
    if holder.get("channel") == "portal" or holder.get("link_token_sealed"):
        return holder
    if str(holder.get("ticket_status")) not in _OPEN_TICKET:
        return holder
    to = await reach.address(holder)
    if not to or "@" not in to or await access.internal(conn, to):
        return holder
    await reach.mint_link(conn, int(holder["holder_id"]))
    fresh = await repo.ticket_by_holder_id(conn, int(holder["holder_id"]))
    return {**holder, **(fresh or {})}


async def _deliver_ticket(
    conn: Conn,
    holder: Row,
    *,
    reference: str,
    text: str,
    due: datetime,
    actor_id: int,
    brief_text: str = "",
) -> None:
    """Send the instruction the way this holder is reached, and write down
    that it was sent. On the portal the ticket is in the team's console the
    moment it is issued; the message is a copy so they hear about it."""
    to = await _ticket_address(holder)
    where, by_link = _route(holder)
    if to and by_link:
        # External: the link, and nothing of the request (2026-10-08).
        _dispatch(
            "send_holder_link",
            to,
            reference,
            str(holder["label"]),
            "The Privacy Office has sent you a ticket to answer.",
            due.date().isoformat(),
            where,
        )
    elif to:
        _dispatch(
            "send_holder_instruction",
            to,
            reference,
            str(holder["label"]),
            text,
            due.date().isoformat(),
            brief_text,
            where,
        )
    kind = "ticket_on_portal" if holder.get("channel") == "portal" else "mail_sent"
    await repo.append_contact(
        conn,
        int(holder["holder_id"]),
        _contact_entry(
            kind,
            to=await _sealed_address(holder) if to else None,
            by=actor_id,
            note=(
                ("Link to the ticket sent" if by_link else "Instruction sent")
                if to
                else "No address on record - nothing was sent"
            ),
        ),
    )


CONTACT_KINDS: frozenset[str] = frozenset({"mail_sent", "chased", "reply_noted", "note"})


async def log_contact(
    conn: Conn,
    row: Row,
    *,
    holder_uuid: str,
    kind: str,
    note: str | None,
    send: bool,
    role: Role | str,
    actor_id: int,
) -> Row:
    """What passed between the Privacy Office and a holder reached by email.

    The mail itself lives in an inbox; this is the record on the request that
    it was sent, chased, or answered - so the trail is here and not in one
    person's mailbox. `send` re-sends the instruction to the address on record
    and logs that it did.
    """
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    if kind not in CONTACT_KINDS:
        raise ValidationFailed("Say what kind of contact this was", field="kind")
    to: str | None = None
    if send:
        if holder.get("channel") == "portal":
            raise Conflict(
                "This holder answers on the portal; there is no mail to send", code="portal_holder"
            )
        to = await _ticket_address(holder)
        if not to:
            raise ValidationFailed(
                "No address on record for this holder", field="responder_contact"
            )
        if not holder.get("issued_at"):
            raise Conflict("Issue the ticket first, then send or chase it", code="ticket_not_open")
        _dispatch(
            "send_holder_instruction",
            to,
            row["reference"],
            str(holder["label"]),
            str(holder.get("instruction") or _default_instruction(row)),
            (holder["due_at"] or datetime.now(UTC)).date().isoformat(),
        )
        kind = "mail_sent"
    await repo.append_contact(
        conn,
        int(holder["holder_id"]),
        _contact_entry(
            kind,
            to=await _sealed_address(holder) if to else None,
            by=actor_id,
            note=(note or "").strip() or None,
        ),
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_HOLDER_CONTACTED,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={"label": holder["label"], "kind": kind, "sent": bool(to)},
    )
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert fresh is not None
    return fresh


# ------------------------------------------------------------- the brief
async def opened_brief(brief: dict[str, Any]) -> dict[str, Any]:
    """The brief with the person's name and contacts opened, for prose.

    The stored brief keeps them sealed (see `repo.holder_brief`); the mail to
    a holder and the opening message of a thread are read by a person, so
    they are opened here, once, on the way to `brief_text`.
    """
    subject = dict(brief.get("subject") or {})
    person = await opened("auth_user", subject)
    return {**brief, "subject": {**subject, **person}}


def brief_text(brief: dict[str, Any]) -> str:
    """The brief as prose, for the mail and the opening message of a thread.

    Takes the brief opened - `opened_brief` - or a sealed name goes into the
    mail where the person's name should be.
    """
    s = brief.get("subject") or {}
    who = [s.get("full_name") or "the person named"]
    contacts = ", ".join(str(c) for c in (s.get("email"), s.get("mobile")) if c)
    lines = [f"About: {who[0]}" + (f" ({contacts})" if contacts else "") + "."]
    if brief.get("scope"):
        lines.append(f"Confined to: {scope_text(brief['scope'])}")
    consents, exports, assets = (
        brief.get("consents", []),
        brief.get("exports", []),
        brief.get("assets", []),
    )
    if not (consents or exports or assets):
        lines.append(
            "The platform holds no consent, export or asset record naming you as holding "
            "anything of theirs. Please tell us what, if anything, you hold, and where it "
            "came from."
        )
        return "\n".join(lines)
    lines.append("What the platform already records you as holding of theirs:")
    for c in consents:
        what = ", ".join(c.get("granted") or []) or "no purpose granted"
        kind = "withdrawal" if c.get("withdrawal") else "consent"
        lines.append(
            f"- {kind} on {(c.get('at') or '')[:10]} for {c.get('project')} "
            f"at {c.get('site')}: {what}"
        )
    for e in exports:
        lines.append(
            f"- export ({e.get('type')}) on {(e.get('at') or '')[:10]} for {e.get('project')}"
        )
    for a in assets:
        lines.append(
            f"- asset {a.get('ref') or a.get('asset_uuid')} from {a.get('source')}"
            + (f", collected {a.get('collected_on')}" if a.get("collected_on") else "")
            + (f" ({a.get('role')})" if a.get("role") else "")
        )
    lines.append(
        "Please confirm these, and tell us anything else you hold about them beyond this list - "
        "copies, derived data, backups, anything shared onward - and where it is."
    )
    return "\n".join(lines)


# ----------------------------------------------------------- the thread
def _console_url(path: str) -> str:
    return f"{settings.console_base_url.rstrip('/')}{path}"


async def _tell_holder(
    conn: Conn,
    row: Row,
    holder: Row,
    *,
    author_id: int,
    body: str,
    file: tuple[str, str] | None = None,
    event: str | None = None,
) -> None:
    """The office wrote; the holder hears about it the way it is reached.

    A file the office put on the message goes with the email (2026-10-08) -
    it is the holder's, sent to them - its name sealed in the broker like the
    rest; a holder reached through the portal finds it there too."""
    author = await user_repo.by_id(conn, author_id)
    name = (
        str(await unseal_value("auth_user", "full_name", author["full_name"]))
        if author
        else "The Privacy Office"
    )
    holder = await _linked(conn, holder)
    to = await _ticket_address(holder)
    if not to:
        return
    where, by_link = _route(holder)
    if by_link:
        # External: told there is something to read, and where - the words
        # and any file are on the ticket, behind the code (2026-10-08).
        _dispatch(
            "send_holder_link",
            to,
            str(row["reference"]),
            str(holder["label"]),
            event or "The Privacy Office has written to you on your ticket.",
            holder["due_at"].date().isoformat() if holder.get("due_at") else "",
            where,
        )
        await repo.append_contact(
            conn,
            int(holder["holder_id"]),
            _contact_entry(
                "mail_sent",
                to=await _sealed_address(holder),
                by=author_id,
                note="Told of a message on the ticket",
            ),
        )
        return
    file_ref: str | None = None
    file_name: str | None = None
    if file:
        file_ref = file[0]
        file_name = str(
            (await seal("rights_ticket_message", {"evidence_name": file[1]}))["evidence_name"]
        )
        body += (
            "\n\n(A file is attached to this message on the portal, and to this email.)"
            if where
            else "\n\n(The file is attached to this email.)"
        )
    _dispatch(
        "send_ticket_message",
        to,
        str(row["reference"]),
        str(holder["label"]),
        name,
        body,
        where,
        file_ref,
        file_name,
    )
    if holder.get("channel") != "portal":
        await repo.append_contact(
            conn,
            int(holder["holder_id"]),
            _contact_entry(
                "mail_sent",
                to=await _sealed_address(holder),
                by=author_id,
                note="Message on the ticket",
            ),
        )


async def _tell_office(
    conn: Conn, row: Row, holder: Row, *, author_id: int | None, body: str
) -> None:
    """The holder wrote; the officers of the request's office hear (both
    offices', while it is in the shared intake), and the dashboard queues it."""
    author = await user_repo.by_id(conn, author_id) if author_id else None
    name = (
        str(await unseal_value("auth_user", "full_name", author["full_name"]))
        if author
        else str(holder["label"])
    )
    where = _console_url(f"/requests/{row['request_uuid']}")
    for to in await user_repo.officer_emails(conn, row.get("office_code")):
        _dispatch(
            "send_ticket_message",
            to,
            str(row["reference"]),
            str(holder["label"]),
            name,
            body,
            where,
        )


async def thread_for_office(
    conn: Conn, row: Row, *, holder_uuid: str, role: Role | str
) -> dict[str, Any]:
    """The whole thread, as the office reads it - which marks it read."""
    _may_act(row, role)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    await repo.mark_thread_read(conn, int(holder["holder_id"]), side="office")
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    return {"holder": fresh, "messages": await repo.messages_of(conn, int(holder["holder_id"]))}


async def post_office_message(
    conn: Conn,
    row: Row,
    *,
    holder_uuid: str,
    body: str,
    role: Role | str,
    actor_id: int,
    evidence_ref: str | None = None,
    evidence_hash: str | None = None,
    evidence_name: str | None = None,
) -> dict[str, Any]:
    """The office writes on the thread, with a file where one helps. Logged,
    and the holder is told."""
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    if not holder.get("issued_at"):
        raise Conflict("Issue the ticket first; the thread opens with it", code="ticket_not_open")
    text = body.strip()
    if not text:
        raise ValidationFailed("Write something", field="body")
    await repo.add_message(
        conn,
        int(holder["holder_id"]),
        side="office",
        kind="message",
        body=text,
        author_user_id=actor_id,
        evidence_ref=evidence_ref,
        evidence_hash=evidence_hash,
        evidence_name=evidence_name,
    )
    await repo.mark_thread_read(conn, int(holder["holder_id"]), side="office")
    await _record(
        conn,
        row,
        Event.RIGHTS_TICKET_MESSAGE,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={"label": holder["label"], "side": "office"},
    )
    await _tell_holder(
        conn,
        row,
        holder,
        author_id=actor_id,
        body=text,
        file=(evidence_ref, evidence_name or "attachment") if evidence_ref else None,
    )
    return await thread_for_office(conn, row, holder_uuid=holder_uuid, role=role)


async def ticket_detail_for(conn: Conn, user_id: int, holder_uuid: str) -> dict[str, Any]:
    """A ticket with its brief and thread, as its respondent reads it."""
    holder = await repo.ticket_for_user(conn, user_id, holder_uuid)
    if not holder:
        raise NotFound("Ticket")
    await repo.mark_thread_read(conn, int(holder["holder_id"]), side="holder")
    fresh = await repo.ticket_for_user(conn, user_id, holder_uuid)
    return {
        "ticket": fresh,
        "messages": await repo.messages_of(conn, int(holder["holder_id"])),
        "items": await repo.items_for_holder(conn, int(holder["holder_id"])),
    }


async def post_holder_message(
    conn: Conn,
    *,
    user_id: int,
    holder_uuid: str,
    body: str,
    evidence_ref: str | None = None,
    evidence_hash: str | None = None,
    evidence_name: str | None = None,
) -> dict[str, Any]:
    """The team writes on its ticket, with a file where one helps - an extract,
    a screenshot of a record, a signed confirmation. Logged, and the Privacy
    Office is told."""
    holder = await repo.ticket_for_user(conn, user_id, holder_uuid)
    if not holder:
        raise NotFound("Ticket")
    await write_as_holder(
        conn,
        holder,
        author_id=user_id,
        body=body,
        evidence_ref=evidence_ref,
        evidence_hash=evidence_hash,
        evidence_name=evidence_name,
    )
    return await ticket_detail_for(conn, user_id, holder_uuid)


async def write_as_holder(
    conn: Conn,
    holder: Row,
    *,
    author_id: int | None,
    body: str,
    evidence_ref: str | None = None,
    evidence_hash: str | None = None,
    evidence_name: str | None = None,
) -> None:
    """A holder writes on its ticket - in the console, or by its link on the
    portal (`author_id` None: nobody with an account, 0049)."""
    if holder["ticket_status"] == Ticket.PENDING:
        raise Conflict("This ticket has not been issued", code="ticket_not_open")
    if holder.get("request_status") == Status.CLOSED.value:
        # Nobody would read it: the office's queues skip closed requests.
        raise Conflict(
            "The request is closed; contact the Privacy Office directly", code="request_closed"
        )
    text = body.strip()
    if not text:
        raise ValidationFailed("Write something", field="body")
    row = await repo.by_id(conn, int(holder["request_id"]))
    assert row is not None
    await repo.add_message(
        conn,
        int(holder["holder_id"]),
        side="holder",
        kind="message",
        body=text,
        author_user_id=author_id,
        evidence_ref=evidence_ref,
        evidence_hash=evidence_hash,
        evidence_name=evidence_name,
    )
    await repo.mark_thread_read(conn, int(holder["holder_id"]), side="holder")
    await _record(
        conn,
        row,
        Event.RIGHTS_TICKET_MESSAGE,
        actor_user_id=author_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={"label": holder["label"], "side": "holder"},
    )
    await _tell_office(
        conn,
        row,
        holder,
        author_id=author_id,
        body=text + ("\n\n(A file is attached to this message.)" if evidence_hash else ""),
    )


async def message_attachment(
    conn: Conn, *, holder: Row, message_uuid: str, actor_id: int | None
) -> tuple[bytes, str, str]:
    """A file attached to a message on the thread. Audited on every read."""
    from cmp.infrastructure.storage.service import storage

    message = await repo.message_by_uuid(conn, int(holder["holder_id"]), message_uuid)
    if not message or not message.get("evidence_ref"):
        raise NotFound("Attachment")
    payload = storage().read(str(message["evidence_ref"]))
    row = await repo.by_id(conn, int(holder["request_id"]))
    assert row is not None
    await _record(
        conn,
        row,
        Event.RIGHTS_RESPONSE_DOWNLOADED,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={"label": holder["label"], "message": message_uuid, "as_subject": False},
    )
    name = str(message.get("evidence_name") or f"{row['reference']}-{message_uuid}-attachment")
    return payload, name, str(message["evidence_hash"] or "")


# ------------------------------------------------- withdraw, reassign, remind
_OPEN_TICKET: frozenset[str] = frozenset({Ticket.ISSUED.value, Ticket.ESCALATED.value})


def _require_open_ticket(holder: Row) -> None:
    if str(holder["ticket_status"]) not in _OPEN_TICKET:
        raise Conflict("This holder has no open ticket", code="ticket_not_open")


async def withdraw_ticket(
    conn: Conn, row: Row, *, holder_uuid: str, reason: str, role: Role | str, actor_id: int
) -> Row:
    """A ticket issued in error, or to a party that turns out to hold nothing
    of hers: withdrawn, with a reason, and the holder told. Not a return and
    not a gap - the response does not name it as outstanding."""
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    _require_open_ticket(holder)
    why = reason.strip()
    if not why:
        raise ValidationFailed("Say why the ticket is withdrawn", field="reason")
    await repo.update_holder(conn, int(holder["holder_id"]), ticket_status=Ticket.WITHDRAWN.value)
    await access.end_for_holder(
        conn, int(holder["holder_id"]), cause=access.TICKET_WITHDRAWN, actor_id=actor_id
    )
    await repo.add_message(
        conn,
        int(holder["holder_id"]),
        side="office",
        kind="status",
        body=f"Ticket withdrawn: {why}",
        author_user_id=actor_id,
    )
    await repo.append_contact(
        conn,
        int(holder["holder_id"]),
        _contact_entry("withdrawn", to=await _sealed_address(holder), by=actor_id, note=why),
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_TICKET_WITHDRAWN,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={"label": holder["label"], "reason_given": bool(why)},
    )
    await _tell_holder(
        conn,
        row,
        holder,
        author_id=actor_id,
        body=f"This ticket is withdrawn and needs nothing further from you. Reason: {why}",
        event="The Privacy Office has withdrawn this ticket; nothing further is needed from "
        "you. The reason is on the ticket.",
    )
    await _settle(conn, row, actor_id=actor_id)
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert fresh is not None
    return fresh


async def send_back_ticket(
    conn: Conn,
    row: Row,
    *,
    holder_uuid: str,
    reason: str,
    due_at: datetime | None,
    role: Role | str,
    actor_id: int,
) -> Row:
    """The office is not satisfied with what came back: the ticket goes back
    to the holder, open again, with the reason and a date.

    The return stays on the thread - it is what was said - but it no longer
    counts as the holder's answer, and a request that had moved on to
    collating because every ticket was back goes back to awaiting holders.
    The holder is told the way they are reached, and the ticket reads as
    unseen until they open it again.
    """
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    if str(holder["ticket_status"]) != Ticket.RETURNED.value:
        raise Conflict("Only a returned ticket can be sent back", code="ticket_not_returned")
    why = reason.strip()
    if not why:
        raise ValidationFailed("Say what is missing or wrong", field="reason")
    now = datetime.now(UTC)
    when = (
        due_at
        or holder.get("due_at")
        or clock.compute(row["received_at"], row["due_at"]).halfway_at
    )
    if when > row["due_at"]:
        raise ValidationFailed("A ticket cannot fall due after the response itself", field="due_at")
    await repo.update_holder(
        conn,
        int(holder["holder_id"]),
        ticket_status=Ticket.ISSUED.value,
        due_at=when,
        returned_at=None,
        return_summary=None,
        return_outcome=None,
        return_evidence_ref=None,
        return_evidence_hash=None,
        return_evidence_name=None,
        accepted_at=None,
        accepted_by=None,
        sent_back_at=now,
        sent_back_reason=why,
        sent_back_count=int(holder.get("sent_back_count") or 0) + 1,
        holder_read_at=None,
    )
    body = f"Sent back: {why} Please return it again by {when.date().isoformat()}."
    await repo.add_message(
        conn,
        int(holder["holder_id"]),
        side="office",
        kind="status",
        body=body,
        author_user_id=actor_id,
    )
    await repo.append_contact(
        conn,
        int(holder["holder_id"]),
        _contact_entry("sent_back", to=await _sealed_address(holder), by=actor_id, note=why),
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_TICKET_SENT_BACK,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={"label": holder["label"], "reason_given": bool(why), "due_at": when.isoformat()},
    )
    await _tell_holder(
        conn,
        row,
        holder,
        author_id=actor_id,
        body=(
            f"This ticket has been sent back to you and is open again. {why}\n\n"
            f"Please return it again by {when.date().isoformat()}."
        ),
        event="The Privacy Office has sent your answer back: what is missing is on the ticket.",
    )
    # A request that moved on because everything was back is waiting again.
    fresh_row = await reload(conn, row)
    if Status(fresh_row["status"]) is Status.COLLATING:
        await repo.update(conn, int(row["request_id"]), status=Status.AWAITING_HOLDERS.value)
        fresh_row = await reload(conn, row)
        await _record(
            conn,
            fresh_row,
            Event.RIGHTS_STATUS_CHANGED,
            actor_user_id=actor_id,
            detail={
                "from": Status.COLLATING.value,
                "to": Status.AWAITING_HOLDERS.value,
                "cause": f"The ticket for {holder['label']} was sent back",
                "automatic": True,
            },
        )
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert fresh is not None
    return fresh


# ---------------------------------------------------------- the ticket's date
def _day(value: datetime | None) -> str:
    return f"{value.day} {value:%B %Y}" if value else "no date"


async def _change_ticket_date(
    conn: Conn,
    row: Row,
    holder: Row,
    *,
    side: str,
    due_at: datetime,
    reason: str,
    actor_id: int | None,
) -> str:
    """Move the date a ticket is to be answered by, as a breach ticket's is
    moved (the product owner, 2026-11-12). Either side may, with the reason.

    Where it is kept: on the ticket's thread and its contact log, in words;
    and on the trail (`rights.ticket_date_changed`) with the date it was, the
    date it is, which side moved it, that a reason was given, and the thread
    message that holds the words. The words are not copied into the trail
    (ADR 0015: nothing erasable in a trail nobody can erase) - whoever reads
    the trail is shown them from the message, while it exists
    (`entities.attach`). Returns the sentence the other side is told.

    A ticket never falls due after the response it feeds. One that had its
    final reminder waits again from the new date: the reminder was for a date
    that no longer stands, and a request that had gone on to collating for
    want of it is awaiting holders once more.
    """
    from cmp.domain.rights import tickets as ticket_view

    _open(row)
    if str(row["status"]) not in ticket_view.WORKING:
        raise Conflict("This request is not being worked on", code="request_not_open")
    _require_open_ticket(holder)
    why = reason.strip()
    if not why:
        raise ValidationFailed("Give the reason", field="reason")
    now = datetime.now(UTC)
    if due_at <= now:
        raise ValidationFailed("That date has already passed", field="due_at")
    if due_at > row["due_at"]:
        raise ValidationFailed("A ticket cannot fall due after the response itself", field="due_at")
    before: datetime | None = holder.get("due_at")
    if before is not None and before.date() == due_at.date():
        raise ValidationFailed("That is the date it already has", field="due_at")
    holder_id = int(holder["holder_id"])
    had_final_reminder = str(holder["ticket_status"]) == Ticket.ESCALATED.value
    cols: dict[str, Any] = {"due_at": due_at}
    if had_final_reminder:
        cols.update(ticket_status=Ticket.ISSUED.value, escalated_at=None)
    await repo.update_holder(conn, holder_id, **cols)
    said = ticket_view.date_change_said(_day(before), _day(due_at), why)
    message = await repo.add_message(
        conn, holder_id, side=side, kind="status", body=said, author_user_id=actor_id
    )
    await repo.mark_thread_read(conn, holder_id, side=side)
    await repo.append_contact(
        conn,
        holder_id,
        _contact_entry(
            "date_changed",
            to=None,
            by=actor_id,
            note=f"{_day(before)} to {_day(due_at)}, by the {side}: {why}",
        ),
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_TICKET_DATE_CHANGED,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=holder_id,
        detail={
            "label": holder["label"],
            "side": side,
            # A holder with no account moved it by the ticket's link: no actor.
            **({"channel": "link" if actor_id is None else "portal"} if side == "holder" else {}),
            "date_before": before.isoformat() if before else None,
            "date_after": due_at.isoformat(),
            # The words stay on the ticket: the trail says one was given, and where.
            "reason_given": True,
            "message_uuid": str(message["message_uuid"]),
        },
    )
    if had_final_reminder and Status(row["status"]) is Status.COLLATING:
        await repo.update(conn, int(row["request_id"]), status=Status.AWAITING_HOLDERS.value)
        await _record(
            conn,
            await reload(conn, row),
            Event.RIGHTS_STATUS_CHANGED,
            actor_user_id=actor_id,
            detail={
                "from": Status.COLLATING.value,
                "to": Status.AWAITING_HOLDERS.value,
                "cause": f"The ticket for {holder['label']} was given a new date",
                "automatic": True,
            },
        )
    return said


async def change_ticket_date(
    conn: Conn,
    row: Row,
    *,
    holder_uuid: str,
    due_at: datetime,
    reason: str,
    role: Role | str,
    actor_id: int,
) -> Row:
    """The office moves a ticket's date; the holder is told the way they are
    reached."""
    _may_act(row, role)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    said = await _change_ticket_date(
        conn, row, holder, side="office", due_at=due_at, reason=reason, actor_id=actor_id
    )
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert fresh is not None
    await _tell_holder(
        conn,
        row,
        fresh,
        author_id=actor_id,
        body=said,
        event="The Privacy Office has changed the date your answer is due.",
    )
    return fresh


async def change_date_as_holder(
    conn: Conn, holder: Row, *, author_id: int | None, due_at: datetime, reason: str
) -> None:
    """The holder moves the date of a ticket that waits on them - in the
    console, or by its link on the portal (`author_id` None); the office's
    officers are told."""
    from cmp.domain.rights import tickets as ticket_view

    if not ticket_view.holder_view(holder)["may_change_date"]:
        raise Conflict("This ticket is not waiting for your answer", code="ticket_not_open")
    row = await repo.by_id(conn, int(holder["request_id"]))
    assert row is not None
    said = await _change_ticket_date(
        conn, row, holder, side="holder", due_at=due_at, reason=reason, actor_id=author_id
    )
    await _tell_office(conn, row, holder, author_id=author_id, body=said)


async def change_own_ticket_date(
    conn: Conn, *, user_id: int, holder_uuid: str, due_at: datetime, reason: str
) -> Row:
    """A member of staff moves the date of a ticket addressed to them. Scope
    is the predicate: a ticket not theirs is not found."""
    holder = await repo.ticket_for_user(conn, user_id, holder_uuid)
    if not holder:
        raise NotFound("Ticket")
    await change_date_as_holder(conn, holder, author_id=user_id, due_at=due_at, reason=reason)
    fresh = await repo.ticket_for_user(conn, user_id, holder_uuid)
    assert fresh is not None
    return fresh


async def reassign_holder(
    conn: Conn,
    row: Row,
    *,
    holder_uuid: str,
    respondent_uuid: str | None,
    responder_name: str | None,
    responder_contact: str | None,
    role: Role | str,
    actor_id: int,
    correction: bool = False,
) -> Row:
    """An open ticket goes to somebody else: the person left, or the wrong
    person was named. With `correction` (2026-10-08) it is the same person at
    the right address: the wrong one is not written to, the name is kept
    unless a new one is given, and the trail says it was corrected. The
    instruction and the brief are delivered again to the new respondent, the
    thread says so, and the new person has not seen
    it until they have."""
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    _require_open_ticket(holder)
    cols: dict[str, Any]
    if respondent_uuid:
        if holder["processor_id"] is None:
            raise ValidationFailed(
                "Only a registered processor has respondents to choose from", field="respondent"
            )
        chosen = await registry_repo.respondent_by_uuid(
            conn, int(holder["processor_id"]), respondent_uuid
        )
        if chosen is None:
            raise NotFound("Respondent")
        cols = _respondent_columns(chosen)
    else:
        address = _ticket_email(responder_contact)
        named = (responder_name or "").strip()
        if not address or (not named and not correction):
            raise ValidationFailed(
                "Give the email address the ticket goes to"
                if correction
                else "Name the new respondent and give the email address the ticket goes to",
                field="responder_contact",
            )
        cols = {
            "respondent_id": None,
            "responder_user_id": None,
            "responder_contact": address,
            "channel": "email",
        }
        if named:
            cols["responder_name"] = named
    cols["holder_read_at"] = None
    if not correction:
        # Whoever had it is told it has moved, before it does (2026-10-08).
        # A wrong address is not: nobody there was meant to have it.
        await _tell_holder(
            conn,
            row,
            holder,
            author_id=actor_id,
            event="The Privacy Office has passed this ticket to someone else. Nothing more is "
            "needed from you, and its link no longer opens it.",
            body="The Privacy Office has passed this ticket to someone else. Nothing more is "
            "needed from you on it.",
        )
    await repo.update_holder(conn, int(holder["holder_id"]), **cols)
    # Whoever had it loses what came with it (0049): a temporary login ends,
    # and the link they held stops working - the new person gets a new one.
    await access.end_for_holder(
        conn, int(holder["holder_id"]), cause=access.REASSIGNED, actor_id=actor_id
    )
    if holder.get("link_token_sealed"):
        await repo.update_holder(
            conn,
            int(holder["holder_id"]),
            link_token=None,
            link_token_sealed=None,
            link_issued_at=None,
        )
    placed = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert placed is not None
    fresh = await reach.place(conn, row, placed, actor_id=actor_id)
    await repo.add_message(
        conn,
        int(holder["holder_id"]),
        side="office",
        kind="status",
        body=(
            "The email address was corrected; the ticket has been sent again."
            if correction
            else f"Sent to {await _responder_named(fresh)} "
            f"({'in the console' if fresh['channel'] == 'portal' else 'by email'}) "
            "instead; the ticket has been sent to them."
        ),
        author_user_id=actor_id,
    )
    await repo.append_contact(
        conn,
        int(holder["holder_id"]),
        _contact_entry(
            "corrected" if correction else "reassigned",
            to=await _sealed_address(fresh),
            by=actor_id,
            note=None,
        ),
    )
    await _deliver_ticket(
        conn,
        fresh,
        reference=str(row["reference"]),
        text=str(fresh.get("instruction") or _default_instruction(row)),
        due=fresh["due_at"] or datetime.now(UTC),
        actor_id=actor_id,
        brief_text=brief_text(await opened_brief(fresh["brief"])) if fresh.get("brief") else "",
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_HOLDER_CONTACT_CORRECTED if correction else Event.RIGHTS_TICKET_REASSIGNED,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        # Who it went from and to, by account and respondent rather than by
        # contact: the trail is permanent, and a contact - sealed or not - does
        # not belong in it.
        detail={
            "label": holder["label"],
            "from_respondent_id": holder.get("respondent_id"),
            "from_user_id": holder.get("responder_user_id"),
            "to_respondent_id": fresh.get("respondent_id"),
            "to_user_id": fresh.get("responder_user_id"),
            "channel": fresh.get("channel"),
        },
    )
    final = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert final is not None
    return final


async def correct_contact(
    conn: Conn,
    row: Row,
    *,
    holder_uuid: str,
    responder_name: str | None,
    responder_contact: str,
    role: Role | str,
    actor_id: int,
) -> Row:
    """A ticket sent to a mistyped address goes again to the right one
    (2026-10-08). As a reassignment, but nobody at the wrong address is
    written to, and the trail says corrected."""
    return await reassign_holder(
        conn,
        row,
        holder_uuid=holder_uuid,
        respondent_uuid=None,
        responder_name=responder_name,
        responder_contact=responder_contact,
        role=role,
        actor_id=actor_id,
        correction=True,
    )


async def _send_reminder(
    conn: Conn, ticket: Row, *, today: date, actor_id: int | None, source: str
) -> None:
    """One reminder to the respondent, on the record: mailed the way the
    holder is reached, logged on the contact log, said on the thread, counted
    on the holder, and audited."""
    due = ticket["due_at"]
    days = (due.date() - today).days
    ticket = await _linked(conn, ticket)
    to = await _ticket_address(ticket)
    where, by_link = _route(ticket)
    if to:
        _dispatch(
            "send_ticket_reminder",
            to,
            str(ticket["reference"]),
            str(ticket["label"]),
            due.date().isoformat(),
            days,
            where,
            False,
            by_link,
        )
    stage = (
        f"due in {days} day{'s' if days != 1 else ''}"
        if days > 0
        else ("due today" if days == 0 else f"overdue by {-days} day{'s' if days != -1 else ''}")
    )
    await repo.append_contact(
        conn,
        int(ticket["holder_id"]),
        _contact_entry(
            "reminder",
            to=await _sealed_address(ticket) if to else None,
            by=actor_id,
            note=f"{stage} ({source})",
        ),
    )
    await repo.add_message(
        conn,
        int(ticket["holder_id"]),
        side="system",
        kind="status",
        body=f"Reminder sent to {await _responder_named(ticket)}: {stage}.",
    )
    await repo.update_holder(
        conn,
        int(ticket["holder_id"]),
        last_reminded_at=datetime.now(UTC),
        reminders_sent=int(ticket.get("reminders_sent") or 0) + 1,
    )
    row = await repo.by_id(conn, int(ticket["request_id"]))
    assert row is not None
    await _record(
        conn,
        row,
        Event.RIGHTS_TICKET_REMINDED,
        actor_user_id=actor_id,
        entity_type="rights_request_holder",
        entity_id=int(ticket["holder_id"]),
        detail={"label": ticket["label"], "days": days, "source": source},
    )


async def remind_holder(
    conn: Conn, row: Row, *, holder_uuid: str, role: Role | str, actor_id: int
) -> Row:
    """The office chases, once, now - whatever the calendar says."""
    _may_act(row, role)
    _open(row)
    holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    if not holder:
        raise NotFound("Holder")
    _require_open_ticket(holder)
    if not holder.get("due_at"):
        raise Conflict("This ticket has no date to remind against", code="ticket_not_open")
    await _send_reminder(
        conn,
        {**holder, "reference": row["reference"], "request_uuid": row["request_uuid"]},
        today=datetime.now(UTC).date(),
        actor_id=actor_id,
        source="office",
    )
    fresh = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
    assert fresh is not None
    return fresh


#: When the platform reminds of its own accord: three days before the date,
#: on the date, and every day after it while the ticket stays open.
REMIND_BEFORE_DAYS = 3
#: Every day while overdue and unanswered (decided 2026-10-08).
REMIND_EVERY_DAYS_OVERDUE = 1


def _due_for_reminder(days: int) -> bool:
    if days == REMIND_BEFORE_DAYS or days == 0:
        return True
    return days < 0 and (-days) % REMIND_EVERY_DAYS_OVERDUE == 0


async def sweep_tickets(conn: Conn, *, today: date | None = None) -> int:
    """The daily pass over open tickets: a reminder on the cadence, at most
    one a day for any ticket, so a redelivered task changes nothing."""
    day = today or datetime.now(UTC).date()
    reminded = 0
    for ticket in await repo.open_tickets_with_dates(conn):
        last = ticket.get("last_reminded_at")
        if last is not None and last.date() >= day:
            continue
        if not _due_for_reminder((ticket["due_at"].date() - day).days):
            continue
        await _send_reminder(conn, ticket, today=day, actor_id=None, source="platform")
        reminded += 1
    return reminded


# ---------------------------------------------------- the respondent's side
async def tickets_for(conn: Conn, user_id: int) -> list[Row]:
    """The tickets addressed to this member of staff, open ones first."""
    return await repo.tickets_for_user(conn, user_id)


async def return_own_ticket(
    conn: Conn,
    *,
    user_id: int,
    holder_uuid: str,
    summary: str,
    outcome: str,
    evidence_ref: str | None,
    evidence_hash: str | None,
    evidence_name: str | None = None,
) -> Row:
    """A team returns its own ticket on the portal.

    The same record the DPO would write on their behalf, made by the person
    it was addressed to. Scope is the predicate: a ticket not addressed to
    this account is not found, not forbidden.
    """
    holder = await repo.ticket_for_user(conn, user_id, holder_uuid)
    if not holder:
        raise NotFound("Ticket")
    await answer_as_holder(
        conn,
        holder,
        author_id=user_id,
        summary=summary,
        outcome=outcome,
        evidence_ref=evidence_ref,
        evidence_hash=evidence_hash,
        evidence_name=evidence_name,
    )
    fresh = await repo.ticket_for_user(conn, user_id, holder_uuid)
    assert fresh is not None
    return fresh


async def answer_as_holder(
    conn: Conn,
    holder: Row,
    *,
    author_id: int | None,
    summary: str,
    outcome: str,
    evidence_ref: str | None,
    evidence_hash: str | None,
    evidence_name: str | None = None,
) -> None:
    """A holder gives its answer - in the console, or by its link on the portal
    (`author_id` None, 0049). It waits for the office to accept it."""
    if holder["ticket_status"] not in (Ticket.ISSUED, Ticket.ESCALATED):
        raise Conflict("This ticket is not open", code="ticket_not_open")
    if holder.get("request_status") == Status.CLOSED.value:
        raise Conflict(
            "The request is closed; contact the Privacy Office directly", code="request_closed"
        )
    by_link = author_id is None
    if not summary.strip():
        raise ValidationFailed("Say what was done", field="summary")
    said = choice(execution.ReturnOutcome, outcome, field="outcome")
    row = await repo.by_id(conn, int(holder["request_id"]))
    assert row is not None
    await repo.update_holder(
        conn,
        int(holder["holder_id"]),
        ticket_status=Ticket.RETURNED.value,
        returned_at=datetime.now(UTC),
        return_summary=summary.strip(),
        return_outcome=said.value,
        return_evidence_ref=evidence_ref,
        return_evidence_hash=evidence_hash,
        return_evidence_name=evidence_name,
    )
    await repo.append_contact(
        conn,
        int(holder["holder_id"]),
        _contact_entry(
            "returned_by_link" if by_link else "returned_on_portal", to=None, by=author_id
        ),
    )
    await repo.add_message(
        conn,
        int(holder["holder_id"]),
        side="holder",
        kind="return",
        body=summary.strip(),
        author_user_id=author_id,
        evidence_ref=evidence_ref,
        evidence_hash=evidence_hash,
        evidence_name=evidence_name,
    )
    await repo.mark_thread_read(conn, int(holder["holder_id"]), side="holder")
    await _tell_office(
        conn, row, holder, author_id=author_id, body=f"Returned ({said.value}): {summary.strip()}"
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_TICKET_RETURNED,
        actor_user_id=author_id,
        entity_type="rights_request_holder",
        entity_id=int(holder["holder_id"]),
        detail={
            "label": holder["label"],
            "evidence_sha256": evidence_hash,
            "channel": "link" if by_link else "portal",
            "outcome": said.value,
        },
    )
    await _settle(conn, row, actor_id=author_id)
    await erasure.execute_request(conn, row, actor_id=author_id)


# --------------------------------------------------------------------- scope
async def derive_scope(conn: Conn, row: Row, *, role: Role | str, actor_id: int) -> list[Row]:
    """What can go, what must stay: every active appearance of her in an asset."""
    _may_act(row, role)
    _open(row)
    if row["request_type"] != Kind.ERASURE:
        raise Conflict("Only an erasure request has a scope to derive")
    if row["subject_user_id"] is None:
        raise ValidationFailed("The request is not linked to a person we hold records for")
    holders = await repo.holders_of(conn, int(row["request_id"]))
    holder_by_processor = {
        int(h["processor_id"]): int(h["holder_id"]) for h in holders if h["processor_id"]
    }
    scope_ids = await _scope_ids(conn, row)
    candidates = await repo.derive_scope_candidates(
        conn, int(row["subject_user_id"]), consent_ids=scope_ids
    )
    added = 0
    for c in candidates:
        created = await repo.add_item(
            conn,
            int(row["request_id"]),
            asset_consent_id=int(c["asset_consent_id"]),
            holder_id=holder_by_processor.get(int(c["processor_id"]))
            if c["processor_id"]
            else None,
            other_subjects=int(c["other_subjects"]),
        )
        if created:
            added += 1
    await _record(
        conn,
        row,
        Event.RIGHTS_SCOPE_DERIVED,
        actor_user_id=actor_id,
        detail={
            "candidates": len(candidates),
            "added": added,
            "confined_to_consent": str(row["consent_uuid"]) if scope_ids is not None else None,
        },
    )
    return await repo.items_of(conn, int(row["request_id"]))


async def decide_item(
    conn: Conn,
    row: Row,
    *,
    item_uuid: str,
    decision: Decision | str,
    basis: str,
    retain_until: date | None,
    holder_uuid: str | None,
    role: Role | str,
    actor_id: int,
) -> Row:
    """What happens to one appearance of her, and the legal basis for it.

    Decision D-09 is enforced here: an asset holding other people is never
    erased. It is redacted, or quarantined if removal cannot be assured.
    """
    _may_act(row, role)
    _open(row)
    decided = choice(Decision, decision, field="decision")
    item = await repo.item_by_uuid(conn, int(row["request_id"]), item_uuid)
    if not item:
        raise NotFound("Scope item")
    if item["state"] == ItemState.APPLIED:
        raise Conflict("This item has been applied; the decision stands", code="item_applied")
    if not basis.strip():
        raise ValidationFailed("State the basis for the decision", field="basis")
    if decided is Decision.ERASE and int(item["other_subjects"]) > 0:
        raise ValidationFailed(
            f"This asset also holds {item['other_subjects']} other "
            f"{'person' if int(item['other_subjects']) == 1 else 'people'}. Erasing it would "
            "destroy their validly given consent along with her contribution. Choose "
            "redaction, or quarantine if removal cannot be assured.",
            field="decision",
            code="asset_holds_others",
        )
    if decided is Decision.RETAIN:
        if retain_until is None:
            raise ValidationFailed("Say until when the data must be retained", field="retain_until")
        if retain_until <= datetime.now(UTC).date():
            raise ValidationFailed(
                "A retention floor in the past is not a floor", field="retain_until"
            )
    cols: dict[str, Any] = {
        "decision": decided.value,
        "basis": basis.strip(),
        "retain_until": retain_until if decided is Decision.RETAIN else None,
        "decided_at": datetime.now(UTC),
        "decided_by": actor_id,
        "state": ItemState.DECIDED.value,
    }
    if holder_uuid:
        holder = await repo.holder_by_uuid(conn, int(row["request_id"]), holder_uuid)
        if not holder:
            raise NotFound("Holder")
        cols["holder_id"] = int(holder["holder_id"])
    await repo.update_item(conn, int(item["item_id"]), **cols)
    await _record(
        conn,
        row,
        Event.RIGHTS_SCOPE_DECIDED,
        actor_user_id=actor_id,
        entity_type="rights_request_item",
        entity_id=int(item["item_id"]),
        detail={
            "asset": str(item["asset_uuid"]),
            "decision": decided.value,
            "retain_until": retain_until.isoformat() if retain_until else None,
        },
    )
    fresh = await repo.item_by_uuid(conn, int(row["request_id"]), item_uuid)
    assert fresh is not None
    return fresh


async def apply_item(
    conn: Conn, row: Row, *, item_uuid: str, role: Role | str, actor_id: int | None
) -> Row:
    """Quarantine her appearance, then carry the decision out as far as it goes.

    Quarantine is always the first step: it is the platform's own flag, it
    stops the asset being used or released at once, and it can be undone if
    the decision was a mistake. For a quarantine decision it is also the last.
    An erasure, a redaction, or a retention whose floor has passed then goes to
    the executor (`erasure`), which confirms each store that holds it - the
    holder's copy through its returned ticket, the platform's own pointer - and
    only then records her disposition as erased or redacted (S2-03).
    """
    if actor_id is not None:
        _may_act(row, role)
    item = await repo.item_by_uuid(conn, int(row["request_id"]), item_uuid)
    if not item:
        raise NotFound("Scope item")
    if item["decision"] is None:
        raise Conflict("Decide the item before applying it", code="item_undecided")
    if item["state"] == ItemState.APPLIED:
        return item
    choice = Decision(item["decision"])
    if choice is Decision.RETAIN and (
        item["retain_until"] is None or item["retain_until"] > datetime.now(UTC).date()
    ):
        raise Conflict(
            f"Retained until {item['retain_until']}. The floor binds even against her request; "
            "it is applied when it passes.",
            code="retention_floor",
        )
    # Quarantined first, whatever the decision; the executor moves it on.
    disposition = Disposition.QUARANTINED
    changed = await repo.set_disposition(conn, int(item["asset_consent_id"]), disposition.value)
    await repo.update_item(
        conn,
        int(item["item_id"]),
        state=ItemState.APPLIED.value,
        applied_at=datetime.now(UTC),
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_SCOPE_APPLIED,
        actor_user_id=actor_id,
        entity_type="rights_request_item",
        entity_id=int(item["item_id"]),
        detail={"asset": str(item["asset_uuid"]), "disposition": disposition.value},
    )
    if changed:
        await audit.record(
            conn,
            event=Event.ASSET_DISPOSITION_CHANGED,
            entity_type="asset_consent",
            entity_id=int(changed["asset_consent_id"]),
            subject_user_id=row.get("subject_user_id"),
            actor_user_id=actor_id,
            detail={
                "reference": row["reference"],
                "asset": str(item["asset_uuid"]),
                "disposition": disposition.value,
                "other_subjects_untouched": int(item["other_subjects"]),
            },
        )
    fresh = await repo.item_by_uuid(conn, int(row["request_id"]), item_uuid)
    assert fresh is not None
    return await erasure.execute(conn, row, fresh, actor_id=actor_id)


async def execute_item(
    conn: Conn, row: Row, *, item_uuid: str, role: Role | str, actor_id: int
) -> Row:
    """Try an applied item's stores again now, rather than at the next sweep."""
    _may_act(row, role)
    item = await repo.item_by_uuid(conn, int(row["request_id"]), item_uuid)
    if not item:
        raise NotFound("Scope item")
    if not erasure.needs_execution(item):
        raise Conflict(
            "Only an applied erasure or redaction that is not yet carried out can be retried",
            code="item_not_executable",
        )
    return await erasure.execute(conn, row, item, actor_id=actor_id)


# ------------------------------------------------------------------ response
async def items_for_execution(conn: Conn, row: Row) -> list[Row]:
    """The scope items whose execution a response accounts for: an erasure's."""
    if row["request_type"] != Kind.ERASURE:
        return []
    return await repo.items_of(conn, int(row["request_id"]))


async def respond(
    conn: Conn,
    row: Row,
    *,
    outcome: Outcome | str,
    response_text: str,
    role: Role | str,
    actor_id: int,
    files: list[dict[str, Any]] | None = None,
) -> Row:
    """Release and close. Nothing releases automatically; the DPO signs off here.

    `files` are already in storage - reference, hash, name, size, type - and
    are released with the response: kept on the request, named in the record
    and the mail, downloaded from her account on the same window.

    An access response is a file she downloads, authenticated and for a limited
    time, from her own dashboard - not an attachment. A holder that never
    returned its ticket is named in the response as the gap, and the outcome
    then has to say `partial`: an answer with a hole in it is still on time,
    and it must not call itself complete.
    """
    _may_act(row, role)
    result = choice(Outcome, outcome, field="outcome")
    if result not in (Outcome.COMPLETE, Outcome.PARTIAL, Outcome.NO_RECORDS):
        raise ValidationFailed(
            "A response is complete, partial, or reports no records", field="outcome"
        )
    if not response_text.strip():
        raise ValidationFailed("Write the response", field="response_text")
    sm.validate(current=row["status"], target=Status.CLOSED.value, role=role, facts=facts_of(row))
    holders = await repo.holders_of(conn, int(row["request_id"]))
    waiting = execution.unreturned_reason(holders)
    if waiting and result is not Outcome.PARTIAL:
        raise ValidationFailed(waiting, field="outcome", code="response_partial_required")
    # S2-02: a correction or erasure is complete only when what it asked for
    # was carried out, with evidence - not when it was decided (`execution`).
    # A dismissed report still naming her is something not yet done (0065).
    items = await items_for_execution(conn, row)
    found = await public_reports.found(conn, row, strict=True)
    if result is Outcome.COMPLETE:
        reason = execution.complete_blocked_by(
            row["request_type"],
            items,
            holders,
            reports=found["open"] + found["erased"],
            officer=public_reports.is_officer(role),
        )
        if reason:
            raise ValidationFailed(reason, field="outcome", code="response_partial_required")

    now = datetime.now(UTC)
    file_ref: str | None = None
    file_hash: str | None = None
    expires: datetime | None = None
    digest_for_mail = ""
    attachments: list[Row] = []
    for f in files or []:
        attachments.append(
            await repo.add_response_file(
                conn,
                int(row["request_id"]),
                file_ref=str(f["ref"]),
                file_hash=str(f["hash"]),
                file_name=str(f["name"]),
                size_bytes=int(f["size"]),
                content_type=f.get("content_type"),
                uploaded_by=actor_id,
            )
        )
    # The record goes back to her whatever the kind of request and whatever
    # the outcome. "No records held anywhere" is an answer about the holders;
    # her consents, the notices she read and the disclosures made are what the
    # platform itself holds, and they are attached regardless - that is the
    # answer to "what do you hold", even when it is all of it. Only a request
    # with no account behind it has nothing to attach.
    if row.get("subject_user_id") is not None:
        from cmp.core.security import file_hash as file_digest
        from cmp.domain.rights import package
        from cmp.infrastructure.storage.service import storage

        built = await package.build_response(
            conn,
            {**row, "outcome": result.value},
            holders=holders,
            items=items,
            response_text=response_text.strip(),
            generated_at=now,
            attachments=attachments,
        )
        payload = package.encode(built)
        digest_for_mail = package.digest_text(built)
        file_hash = file_digest(payload)
        file_ref = storage().save(
            payload, subdir="responses", suggested_name=f"{row['reference']}.json"
        )
        expires = now + timedelta(days=settings.rights_download_ttl_days)
    else:
        # No account to download a file from: the mail, to the address the
        # reports came from, lists them by number, dates and title (0065).
        digest_for_mail = "\n".join(
            public_reports.digest_lines(
                await public_reports.for_package(conn, row, result=found),
                erasure=row["request_type"] == Kind.ERASURE,
            )
        )

    gap = await repo.mark_unreturned(conn, int(row["request_id"]))
    # Temporary logins for its tickets end with it; they can still read (0049).
    await access.end_on_request(conn, int(row["request_id"]), actor_id=actor_id)
    await repo.update(
        conn,
        int(row["request_id"]),
        status=Status.CLOSED.value,
        outcome=result.value,
        response_text=response_text.strip(),
        response_file_ref=file_ref,
        response_file_hash=file_hash,
        responded_at=now,
        responded_by=actor_id,
        download_expires_at=expires,
        closed_at=now,
    )
    row = await reload(conn, row)
    await _record(
        conn,
        row,
        Event.RIGHTS_RESPONDED,
        actor_user_id=actor_id,
        detail={
            "outcome": result.value,
            "file_sha256": file_hash,
            "files_released": [str(a["file_name"]) for a in attachments],
            "holders_unreturned": gap,
            "on_time": now <= row["due_at"],
        },
    )
    await _record(
        conn, row, Event.RIGHTS_CLOSED, actor_user_id=actor_id, detail={"outcome": result.value}
    )
    contact = contact_for(row)
    if contact:
        # The response itself, not a pointer to it: the decision, the words,
        # and the record - with the file waiting on her account. A request with
        # no account is never listed on one, so it is pointed at none.
        _dispatch(
            "send_rights_response",
            contact,
            row["reference"],
            result.value,
            response_text.strip(),
            digest_for_mail,
            # The date is the files': there is nothing else to download.
            expires.date().isoformat() if expires and attachments else None,
            (f"{portal_base()}/my-requests" if row.get("subject_user_id") is not None else None),
        )
    return row


async def decide_grievance(
    conn: Conn,
    row: Row,
    *,
    upheld: bool,
    remedy_text: str | None,
    response_text: str,
    rerun: bool,
    role: Role | str,
    actor_id: int,
) -> dict[str, Any]:
    """Is it upheld? Either way, reasoned and in writing, with the Board route.

    Disagreement is not refusal: "not upheld" is a legitimate outcome and it
    carries the route to the Data Protection Board. Upheld means a remedy - and
    where the grievance was about a request, `rerun` re-opens that request as
    a new one linked to this decision, at no cost to her.
    """
    _may_act(row, role)
    _open(row)
    if row["request_type"] != Kind.GRIEVANCE:
        raise Conflict("Only a grievance is decided this way")
    if row["about_dpo"] and Role(role) is not Role.ADMIN:
        raise Forbidden("A complaint about the DPO is decided by the independent reviewer")
    if row["about_dpo"] and row["reviewer_user_id"] not in (None, actor_id):
        raise Forbidden("Another reviewer has been assigned to this grievance")
    if Status(row["status"]) is Status.RECEIVED:
        raise Conflict("Start the grievance before deciding it", code="request_not_started")
    if not response_text.strip():
        raise ValidationFailed("Write the decision", field="response_text")
    if upheld and not (remedy_text or "").strip():
        raise ValidationFailed("An upheld grievance names its remedy", field="remedy_text")

    now = datetime.now(UTC)
    result = Outcome.UPHELD if upheld else Outcome.NOT_UPHELD
    await repo.update(
        conn,
        int(row["request_id"]),
        grievance_upheld=upheld,
        remedy_text=(remedy_text or "").strip() or None,
        response_text=response_text.strip(),
        responded_at=now,
        responded_by=actor_id,
        status=Status.CLOSED.value,
        outcome=result.value,
        closed_at=now,
    )
    row = await reload(conn, row)
    await _record(
        conn,
        row,
        Event.RIGHTS_GRIEVANCE_DECIDED,
        actor_user_id=actor_id,
        detail={"upheld": upheld, "rerun": rerun},
    )
    await _record(
        conn, row, Event.RIGHTS_CLOSED, actor_user_id=actor_id, detail={"outcome": result.value}
    )

    rerun_row: Row | None = None
    if upheld and rerun and row["linked_request_id"]:
        original = await repo.by_id(conn, int(row["linked_request_id"]))
        if original:
            rerun_row = await create(
                conn,
                request_type=str(original["request_type"]),
                channel=Channel.STAFF_LOGGED,
                request_text=(
                    f"Re-run of {original['reference']}, ordered by grievance {row['reference']}. "
                    f"Original request: {original['request_text']}"
                ),
                submitted_contact=str(original["submitted_contact"]),
                submitted_name=original.get("submitted_name"),
                subject_user_id=original.get("subject_user_id"),
                actor_id=actor_id,
                verification_method="manual",
                verification_note=f"Identity carried over from {original['reference']}",
                linked_request_id=int(row["request_id"]),
                consent_id=original.get("consent_id"),
            )
            await repo.update(
                conn, int(rerun_row["request_id"]), classified_at=now, classified_by=actor_id
            )
            rerun_row = await reload(conn, rerun_row)

    contact = contact_for(row)
    if contact:
        _dispatch(
            "send_rights_closed",
            contact,
            row["reference"],
            result.value,
            response_text.strip()
            + (f"\n\nRemedy: {(remedy_text or '').strip()}" if upheld else ""),
        )
    return {"request": row, "rerun": rerun_row}


async def download(
    conn: Conn, row: Row, *, actor_id: int | None, as_subject: bool
) -> tuple[bytes, str, str]:
    """The released response. Audited on every read - a download is a disclosure."""
    if not row.get("response_file_ref"):
        raise NotFound("Response file")
    if as_subject:
        expires = row.get("download_expires_at")
        if expires is None or expires < datetime.now(UTC):
            raise Conflict(
                "The download period for this response has passed. Ask the Privacy Office "
                "to release it again.",
                code="download_expired",
            )
    from cmp.infrastructure.storage.service import read_upload

    payload = read_upload(str(row["response_file_ref"]))
    await _record(
        conn,
        row,
        Event.RIGHTS_RESPONSE_DOWNLOADED,
        actor_user_id=actor_id,
        detail={"as_subject": as_subject},
    )
    return payload, f"{row['reference']}.json", str(row["response_file_hash"] or "")


async def download_file(
    conn: Conn, row: Row, *, file_uuid: str, actor_id: int | None, as_subject: bool
) -> tuple[bytes, Row]:
    """A file released with the response, on the same window as the record.
    Audited on every read - a download is a disclosure."""
    found = await repo.response_file_by_uuid(conn, int(row["request_id"]), file_uuid)
    if not found:
        raise NotFound("Response file")
    if as_subject:
        expires = row.get("download_expires_at")
        if expires is None or expires < datetime.now(UTC):
            raise Conflict(
                "The download period for this response has passed. Ask the Privacy Office "
                "to release it again.",
                code="download_expired",
            )
    from cmp.infrastructure.storage.service import read_upload

    payload = read_upload(str(found["file_ref"]))
    await _record(
        conn,
        row,
        Event.RIGHTS_RESPONSE_DOWNLOADED,
        actor_user_id=actor_id,
        detail={"as_subject": as_subject, "file": found["file_name"]},
    )
    return payload, found


#: Documents a requester may send with one request (2026-10-07).
MAX_ATTACHMENTS: Final = 10


def may_attach(row: Row, *, user_id: int) -> None:
    """Her own request, still open, with room for another document. Checked
    before the file is stored, and again under the lock when it is kept."""
    if row.get("subject_user_id") != user_id:
        raise NotFound("Rights request")
    _open(row)


async def add_attachment(
    conn: Conn,
    row: Row,
    *,
    file_name: str,
    storage_ref: str,
    sha256: str,
    size_bytes: int,
    content_type: str,
    actor_id: int,
) -> Row:
    """A document she sends with her request: a proof of who she is, a letter,
    a screenshot. Kept as it came, never replaced or removed; the trail says
    one was added, never its name. The caller has stored the file and checked it."""
    await repo.lock(conn, int(row["request_id"]))
    row = await reload(conn, row)
    may_attach(row, user_id=actor_id)
    if await repo.attachment_count(conn, int(row["request_id"])) >= MAX_ATTACHMENTS:
        raise Conflict(
            f"A request takes at most {MAX_ATTACHMENTS} documents.", code="too_many_attachments"
        )
    made = await repo.add_attachment(
        conn,
        int(row["request_id"]),
        file_name=file_name,
        storage_ref=storage_ref,
        sha256=sha256,
        size_bytes=size_bytes,
        content_type=content_type,
        added_by=actor_id,
    )
    await _record(
        conn,
        row,
        Event.RIGHTS_ATTACHMENT_ADDED,
        actor_user_id=actor_id,
        detail={"attachment": str(made["attachment_uuid"]), "size_bytes": size_bytes},
    )
    return made


async def read_attachment(
    conn: Conn, row: Row, *, attachment_uuid: str, actor_id: int
) -> tuple[bytes, str, str]:
    """One document the requester sent: its bytes, the name it came with and
    the hash recorded when it was kept. Every read is audited."""
    found = await repo.attachment_by_uuid(conn, int(row["request_id"]), attachment_uuid)
    if not found:
        raise NotFound("Attachment")
    from cmp.infrastructure.storage.service import read_upload

    payload = read_upload(str(found["storage_ref"]))
    await _record(
        conn,
        row,
        Event.RIGHTS_ATTACHMENT_READ,
        actor_user_id=actor_id,
        detail={"attachment": attachment_uuid},
    )
    name = await unseal_value("rights_request_attachment", "file_name", found["file_name"])
    return payload, str(name or "attachment"), str(found["sha256"])


async def dispute(conn: Conn, row: Row, *, subject_user_id: int, text: str, about_dpo: bool) -> Row:
    """She disputes the response: a grievance under s.13, linked to this request."""
    if row["subject_user_id"] != subject_user_id:
        raise NotFound("Rights request")
    if row["status"] != Status.CLOSED:
        raise Conflict("A response has not been given yet. A grievance follows a response.")
    if not text.strip():
        raise ValidationFailed("Say what was wrong with the handling", field="text")
    return await create(
        conn,
        request_type=Kind.GRIEVANCE,
        channel=Channel.PORTAL,
        request_text=text.strip(),
        submitted_contact=str(row["submitted_contact"]),
        submitted_name=row.get("subject_name"),
        subject_user_id=subject_user_id,
        actor_id=subject_user_id,
        verification_method="session",
        linked_request_id=int(row["request_id"]),
        about_dpo=about_dpo,
    )


# --------------------------------------------------------------- nominations
def nominee_url(nomination_uuid: str) -> str:
    """Where the nominee acts, with the reference already filled in."""
    return f"{portal_base()}/rights/nominee?nomination={nomination_uuid}"


def _accept_url(raw_token: str) -> str:
    return f"{portal_base()}/rights/nominations/{raw_token}"


async def nominate(
    conn: Conn,
    *,
    principal_user_id: int,
    nominee_name: str,
    nominee_mobile: str,
    rights: list[str],
    nominee_email: str | None = None,
) -> Row:
    """She names somebody, signed in. Pending until he accepts.

    One live nomination at a time - whether more than one should be allowed is
    an open question, and one nominee is the answer that cannot produce two
    people claiming the same standing. Partial scope is allowed: which of her
    rights he may exercise is her decision, per right.
    """
    wanted = sorted({taken(r, field="rights").value for r in rights})
    if not wanted:
        raise ValidationFailed("Choose at least one right the nominee may exercise", field="rights")
    mobile = normalise_mobile(nominee_mobile) if nominee_mobile else ""
    email = nominee_email.strip().lower() if nominee_email and nominee_email.strip() else None
    if not nominee_name.strip():
        raise ValidationFailed("The nominee needs a name", field="nominee_name")
    if not mobile:
        raise ValidationFailed("The nominee needs a mobile number", field="nominee_mobile")
    if await repo.live_nomination_of(conn, principal_user_id):
        raise Conflict(
            "You already have a nomination in place. Revoke it first to name somebody else.",
            code="nomination_exists",
        )
    principal = await user_repo.by_id(conn, principal_user_id)
    if not principal:
        raise NotFound("User")
    # Compared on the blind indexes: the principal's own contacts are sealed.
    own = {principal.get("email_hash"), principal.get("mobile_hash")} - {None}
    if index_of("mobile", mobile) in own or (email and index_of("email", email) in own):
        raise ValidationFailed(
            "A nominee has to be somebody other than you", field="nominee_mobile"
        )

    raw = new_token()
    expires = datetime.now(UTC) + timedelta(days=settings.nomination_accept_ttl_days)
    created = await repo.create_nomination(
        conn,
        principal_user_id=principal_user_id,
        nominee_name=nominee_name.strip(),
        nominee_mobile=mobile,
        nominee_email=email,
        rights=wanted,
        accept_token_hash=token_fingerprint(raw),
        accept_expires_at=expires,
    )
    row = await repo.nomination_by_uuid(conn, str(created["nomination_uuid"]))
    assert row is not None
    await audit.record(
        conn,
        event=Event.NOMINATION_CREATED,
        entity_type="nomination",
        entity_id=int(row["nomination_id"]),
        subject_user_id=principal_user_id,
        actor_user_id=principal_user_id,
        detail={"rights": wanted, "expires_at": expires.isoformat()},
    )
    # The same single-use link to every contact she recorded: whichever he
    # opens, he then proves that contact before it counts.
    for contact in (mobile, email):
        if contact:
            _dispatch(
                "send_nomination_invitation",
                contact,
                str(principal["full_name"]),
                _accept_url(raw),
                expires.date().isoformat(),
            )
    return row


def nomination_mediums(row: Row) -> list[dict[str, str]]:
    """The recorded contacts, masked: what the acceptance page may show before
    anything is proven, and what the nominee chooses between for the code."""
    return [
        {"kind": kind, "masked": mask_contact(str(contact))}
        for kind, contact in (
            ("mobile", row.get("nominee_mobile")),
            ("email", row.get("nominee_email")),
        )
        if contact
    ]


def _recorded_contact(row: Row, typed: str) -> str | None:
    """The recorded contact the typed one matches, as recorded - or nothing."""
    wanted = normalise_contact(typed)
    mobile = row.get("nominee_mobile")
    if mobile and normalise_mobile(str(mobile)) == wanted:
        return str(mobile)
    email = row.get("nominee_email")
    if email and str(email).lower() == wanted:
        return str(email)
    return None


#: The recorded contacts a nomination's code can go to.
NOMINATION_MEDIUMS: Final = ("mobile", "email")


def nomination_code_identity(nomination_uuid: str, medium: str) -> str:
    """What a nomination's code is issued under: the nomination and the
    contact it was sent to, so that the code and where it went are one fact."""
    return f"{nomination_uuid}:{medium}"


async def _nomination_code_came_back(row: Row, code: str) -> str:
    """The recorded contact this code went to, or the refusal a wrong code
    gets. One code is live per nomination (`send_nomination_code`), so a
    wrong one costs one try of its budget, whichever contact it went to."""
    ref = str(row["nomination_uuid"])
    by_identity = {nomination_code_identity(ref, m): m for m in NOMINATION_MEDIUMS}
    matched = await otp.require_any(otp.Scope.NOMINATION_ACCEPT, list(by_identity), code)
    return by_identity[matched]


async def send_nomination_code(conn: Conn, raw_token: str, *, medium: str) -> dict[str, Any]:
    """A code to one of the contacts *she* recorded, chosen by the nominee.

    The link proves possession of the link. The code proves the person holding
    it is reachable at a contact the principal chose for them, which is what
    accepting - or declining - on that person's behalf has to rest on.
    """
    row = await nomination_from_token(conn, raw_token)
    contact = {"mobile": row.get("nominee_mobile"), "email": row.get("nominee_email")}.get(medium)
    if not contact:
        raise ValidationFailed(
            "Choose one of the contacts recorded on the nomination", field="medium"
        )
    await ratelimit.enforce(
        "nomination_code",
        str(row["nomination_uuid"]),
        limit=settings.otp_requests_per_contact_per_hour,
        window_s=3600,
        message="Too many code requests for this nomination. Try again later.",
    )
    ref = str(row["nomination_uuid"])
    # Issued under the contact it goes to, replacing the other's in the same
    # write: one code is live, and which contact it proves is where it lives.
    # Recorded beside the code instead, two requests at once could leave the
    # mobile's code live with "email" recorded, and accepting stamped an email
    # no code had reached.
    issued = await otp.issue(
        otp.Scope.NOMINATION_ACCEPT,
        nomination_code_identity(ref, medium),
        replacing=[nomination_code_identity(ref, m) for m in NOMINATION_MEDIUMS if m != medium],
    )
    _dispatch("send_nomination_code", str(contact), issued.code)
    masked = mask_contact(str(contact))
    return {
        "ok": True,
        "to": str(contact),
        "masked": masked,
        "message": f"A code has been sent to {masked}.",
    }


async def nomination_from_token(conn: Conn, raw_token: str) -> Row:
    """The acceptance link, resolved. Every failure is the same 404.

    Returned with its contacts and the two names opened. Everything downstream
    of a valid token acts on them - masks one for the page, sends a code to
    one, makes an account from one - and the page that shows them has no
    session to decrypt with. The token is the authorisation, and it was
    checked before anything was opened.
    """
    row = await repo.nomination_by_token_hash(conn, token_fingerprint(raw_token))
    if (
        not row
        or row["status"] != NominationStatus.PENDING
        or row["accept_expires_at"] is None
        or row["accept_expires_at"] < datetime.now(UTC)
    ):
        raise NotFound("Nomination")
    return await _opened_nomination(row)


async def _opened_nomination(row: Row) -> Row:
    """A nomination row with its contacts and names in the clear, for the
    backend's own acts. Never handed to a session-bearing response."""
    out = await opened("nomination", row)
    if out.get("principal_name"):
        out["principal_name"] = await unseal_value("auth_user", "full_name", out["principal_name"])
    return out


async def accept_nomination(conn: Conn, raw_token: str, *, code: str) -> Row:
    """He accepts. Now it is effective, and she can see that it is."""
    row = await nomination_from_token(conn, raw_token)
    # The link alone proves the link. The code proves a recorded contact, and
    # which one is the identity it was issued under.
    medium = await _nomination_code_came_back(row, code)
    await repo.update_nomination(
        conn,
        int(row["nomination_id"]),
        status=NominationStatus.ACTIVE.value,
        accepted_at=datetime.now(UTC),
        accept_token_hash=None,
    )
    await audit.record(
        conn,
        event=Event.NOMINATION_ACCEPTED,
        entity_type="nomination",
        entity_id=int(row["nomination_id"]),
        subject_user_id=int(row["principal_user_id"]),
        actor_user_id=None,
    )
    fresh = await repo.nomination_by_uuid(conn, str(row["nomination_uuid"]))
    assert fresh is not None
    fresh = await _opened_nomination(fresh)
    ref = str(fresh["nomination_uuid"])
    has_account = await _ensure_nominee_account(conn, fresh, proven_medium=medium)
    # The reference and the page where he acts, to every contact recorded for
    # him - and, now that accepting has proven a contact, that he can sign in
    # with it. He will need all of this on a day that may be years off.
    sign_in = f"{portal_base()}/sign-in" if has_account else None
    for contact in (fresh.get("nominee_mobile"), fresh.get("nominee_email")):
        if contact:
            _dispatch(
                "send_nomination_accepted",
                str(contact),
                str(fresh["principal_name"]),
                ref,
                nominee_url(ref),
                sign_in,
            )
    return fresh


async def _ensure_nominee_account(conn: Conn, nomination: Row, *, proven_medium: str) -> bool:
    """A nominee who has just accepted can sign in.

    Accepting proved a contact the principal recorded - a code went there and
    came back - and that is exactly the proof registration needs. So where no
    account holds either recorded contact, one is made: a data principal's
    account, active, with the proven contact marked verified, so the sign-in
    code he asks for next actually arrives. Where an account already holds a
    recorded contact, nothing is created: that account is the one linked.

    Either way the account is written onto the nomination, which is what lets
    him follow the request he raises years later without the platform having
    to guess from contact strings which account is his. On an account that was
    there already nothing is stamped. The code proves that whoever accepted
    holds the contact it went to, not that the account `users.by_contact`
    found is theirs: an account can carry an address somebody else typed (a
    nominee's, named by an earlier principal), and a stamp there would let
    that account's later requests find the dismissed reports of the address's
    owner. The rights form's code stamps nothing for the same reason
    (`verify_public_code`). Only an account made here, for whoever accepted,
    is stamped with the contact the code went to.

    Returns whether he now has an account to sign in with. A nomination
    recorded before mobiles were required may name an email alone; a data
    principal's account needs a mobile, so none is made for those - and those
    nominees are reached by message alone, which is why every message about
    the request goes to them.
    """
    mobile = nomination.get("nominee_mobile")
    email = nomination.get("nominee_email")
    for contact in (mobile, email):
        existing = await user_repo.by_contact(conn, str(contact)) if contact else None
        if existing:
            await repo.link_nominee_account(
                conn, int(nomination["nomination_id"]), int(existing["id"])
            )
            return True
    if not mobile:
        return False
    user = await user_repo.create(
        conn,
        full_name=str(nomination["nominee_name"]),
        email=str(email).lower() if email else None,
        mobile=str(mobile),
        role=Role.DATA_SUBJECT.value,
        person_type="external",
        status="active",
    )
    await user_repo.mark_contact_verified(conn, int(user["id"]), proven_medium)
    await repo.link_nominee_account(conn, int(nomination["nomination_id"]), int(user["id"]))
    await audit.record(
        conn,
        event=Event.USER_CREATED,
        entity_type="auth_user",
        entity_id=int(user["id"]),
        subject_user_id=int(user["id"]),
        actor_user_id=None,
        detail={
            "role": Role.DATA_SUBJECT.value,
            "via": "nomination_accepted",
            "nomination": str(nomination["nomination_uuid"]),
            "verified": proven_medium,
        },
    )
    log.info("rights.nominee_account_created", medium=proven_medium)
    return True


async def decline_nomination(conn: Conn, raw_token: str, *, code: str) -> Row:
    row = await nomination_from_token(conn, raw_token)
    # The link alone proves the link. The code proves a recorded contact.
    await _nomination_code_came_back(row, code)
    await repo.update_nomination(
        conn,
        int(row["nomination_id"]),
        status=NominationStatus.DECLINED.value,
        declined_at=datetime.now(UTC),
        accept_token_hash=None,
    )
    await audit.record(
        conn,
        event=Event.NOMINATION_DECLINED,
        entity_type="nomination",
        entity_id=int(row["nomination_id"]),
        subject_user_id=int(row["principal_user_id"]),
        actor_user_id=None,
    )
    fresh = await repo.nomination_by_uuid(conn, str(row["nomination_uuid"]))
    assert fresh is not None
    # She hears that it is not in effect, and may nominate somebody else.
    from cmp.domain import alerts

    await alerts.nomination_declined(conn, nomination=fresh)
    return fresh


async def revoke_nomination(conn: Conn, *, nomination_uuid: str, principal_user_id: int) -> Row:
    """Revocable by her at any time. Revoking twice is a no-op, not an error."""
    row = await repo.nomination_by_uuid(conn, nomination_uuid)
    if not row or int(row["principal_user_id"]) != principal_user_id:
        raise NotFound("Nomination")
    if row["status"] in (NominationStatus.REVOKED, NominationStatus.DECLINED):
        return row
    await repo.update_nomination(
        conn,
        int(row["nomination_id"]),
        status=NominationStatus.REVOKED.value,
        revoked_at=datetime.now(UTC),
        accept_token_hash=None,
    )
    await audit.record(
        conn,
        event=Event.NOMINATION_REVOKED,
        entity_type="nomination",
        entity_id=int(row["nomination_id"]),
        subject_user_id=principal_user_id,
        actor_user_id=principal_user_id,
    )
    fresh = await repo.nomination_by_uuid(conn, nomination_uuid)
    assert fresh is not None
    # He hears that he can no longer act - only once it was put to him: one
    # never sent is nothing he knows of. Every contact she recorded for him.
    if row["status"] in (NominationStatus.PENDING, NominationStatus.ACTIVE):
        from cmp.domain import alerts

        await alerts.nomination_revoked(conn, nomination=fresh)
    return fresh


async def nominee_start(conn: Conn, *, nomination_uuid: str, contact: str) -> dict[str, Any]:
    """The nominee identifies himself. The code goes to the contact *she* recorded.

    Checked against what she recorded, not against what he now tells us: if
    the contact he types is not the one on the nomination, nothing is sent,
    and the reply does not say so.
    """
    await ratelimit.enforce(
        "nominee_start",
        nomination_uuid,
        limit=settings.otp_requests_per_contact_per_hour,
        window_s=3600,
    )
    row = await repo.nomination_by_uuid(conn, nomination_uuid)
    matched = (
        _recorded_contact(await _opened_nomination(row), contact)
        if row and row["status"] == NominationStatus.ACTIVE
        else None
    )
    if matched:
        issued = await otp.issue(otp.Scope.NOMINEE_VERIFY, nomination_uuid)
        _dispatch(
            "send_rights_verification_code",
            matched,
            issued.code,
            f"nomination {nomination_uuid[:8]}",
        )
    return {
        "ok": True,
        "sent_to": matched,
        "message": (
            "If that nomination is in place and the contact matches the one recorded, a "
            "verification code has been sent to it."
        ),
    }


async def nominee_submit(
    conn: Conn,
    *,
    nomination_uuid: str,
    code: str,
    request_type: Kind | str,
    request_text: str,
    trigger_event: str,
    evidence_ref: str | None,
    evidence_hash: str | None,
) -> Row:
    """The nominee makes a request. It then runs as normal, and the DPO decides
    first whether the triggering event is evidenced.

    The code is checked first and spent last. The checks of the request come
    after the code, so they say nothing to a stranger; and a request refused
    for its right, its event or its kind leaves the code for the next try,
    where spending it first answered the right code "Invalid or expired".
    """
    row = await repo.nomination_by_uuid(conn, nomination_uuid)
    refused = BadRequest("Invalid or expired code", code="otp_invalid", field="code")
    if not row or row["status"] != NominationStatus.ACTIVE:
        raise refused
    try:
        await otp.require(otp.Scope.NOMINEE_VERIFY, nomination_uuid, code, consume=False)
    except (BadRequest, RateLimited):
        # A code of the wrong length, and a spent budget, answered as a wrong
        # code: told apart, they would say the nomination is in place, and that
        # the contact typed at the start matched the one recorded, which
        # `nominee_start` does not say. The code is discarded with its budget,
        # and the route's limit per IP address is what stops more tries.
        raise refused from None
    kind = taken(request_type)
    if kind.value not in list(row["rights"]):
        raise ValidationFailed(
            "That right was not included in the nomination", field="request_type"
        )
    if trigger_event not in ("death", "incapacity"):
        raise ValidationFailed(
            "Say whether the event is death or incapacity", field="trigger_event"
        )
    try:
        # Accepted: the code is spent now, by the check that consumes it, so
        # of two requests racing with one code only one is made.
        await otp.require(otp.Scope.NOMINEE_VERIFY, nomination_uuid, code)
    except (BadRequest, RateLimited):
        raise refused from None
    created = await create(
        conn,
        request_type=kind,
        channel=Channel.NOMINEE,
        request_text=request_text,
        submitted_contact=str(row["nominee_mobile"] or row["nominee_email"]),
        submitted_name=str(row["nominee_name"]),
        subject_user_id=int(row["principal_user_id"]),
        verification_method="code",
        nomination_id=int(row["nomination_id"]),
        trigger_event=trigger_event,
        trigger_evidence_ref=evidence_ref,
        trigger_evidence_hash=evidence_hash,
    )
    await repo.mark_invoked(
        conn, int(row["nomination_id"]), event=trigger_event, request_id=int(created["request_id"])
    )
    await audit.record(
        conn,
        event=Event.NOMINATION_INVOKED,
        entity_type="nomination",
        entity_id=int(row["nomination_id"]),
        subject_user_id=int(row["principal_user_id"]),
        actor_user_id=None,
        detail={
            "reference": created["reference"],
            "request_type": kind.value,
            "event": trigger_event,
        },
    )
    # On incapacity, she is told her nominee has acted in her name, in words
    # written for her rather than an acknowledgement of a request she did not
    # make (2026-11-20). On death, nobody is written to.
    from cmp.domain import alerts

    await alerts.nominee_request_made(
        conn, nomination=row, request=created, trigger_event=trigger_event
    )
    return created


# --------------------------------------------------------------------- sweep
async def sweep(conn: Conn, *, today: date | None = None) -> dict[str, int]:
    """The daily pass: close what never verified, and note floors that have passed.

    Idempotent. Both queries select only what has not been handled, so a task
    redelivered by Celery does the same work twice and changes nothing the
    second time.
    """
    day = today or datetime.now(UTC).date()
    closed = 0
    for row in await repo.unverified_public_older_than(conn, settings.rights_unverified_close_days):
        await fail_verification(
            conn,
            row,
            note=f"No verification within {settings.rights_unverified_close_days} days of receipt",
            role=Role.DPO,
            actor_id=None,
        )
        closed += 1
    floors = 0
    floor_requests: dict[int, Row] = {}
    floor_counts: dict[int, int] = {}
    for item in await repo.retained_items_past_floor(conn, day):
        await repo.update_item(conn, int(item["item_id"]), floor_passed_at=datetime.now(UTC))
        request = await repo.by_id(conn, int(item["request_id"]))
        if request:
            floor_requests[int(request["request_id"])] = request
            floor_counts[int(request["request_id"])] = (
                floor_counts.get(int(request["request_id"]), 0) + 1
            )
            await _record(
                conn,
                request,
                Event.RIGHTS_FLOOR_PASSED,
                actor_user_id=None,
                entity_type="rights_request_item",
                entity_id=int(item["item_id"]),
                detail={
                    "asset": str(item["asset_uuid"]),
                    "retain_until": str(item["retain_until"]),
                },
            )
        floors += 1
    reminded = await sweep_tickets(conn, today=day)
    # The office's daily list of what is overdue or close (2026-10-08).
    from cmp.domain import alerts

    digest = await alerts.rights_due(conn)
    if floor_requests:
        # The office's word that what it kept back may now be erased (2026-11-20).
        await alerts.retention_floors_passed(conn, floor_requests, floor_counts)
    # Erasures still waiting on a store, or that failed: tried again (S2-03).
    executed = await erasure.execute_pending(conn)
    log.info(
        "rights.sweep",
        closed_unverified=closed,
        floors_passed=floors,
        tickets_reminded=reminded,
        due_listed=digest,
        erasures_attempted=executed["attempted"],
        erasures_finished=executed["finished"],
    )
    return {
        "due_listed": digest,
        "closed_unverified": closed,
        "floors_passed": floors,
        "tickets_reminded": reminded,
        "erasures_attempted": executed["attempted"],
        "erasures_finished": executed["finished"],
    }
