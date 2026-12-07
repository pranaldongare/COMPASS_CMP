"""Rights requests - the DPO's surface (`/requests`) and the data principal's (`/me`).

Two routers in one module because they are two views of one record. The staff
router is gated on the `rights_request` resource: the DPO sees every request,
and the administrator sees only grievances escalated away from the DPO. The
principal's router is gated `RequireDataSubject` and takes her id from the
session and nothing from the path that could name somebody else.

Every write goes through `cmp.domain.rights.service`. Nothing here decides
anything about a request; it parses, calls, and shapes the answer.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, Request, Response, UploadFile, status
from pydantic import Field, model_validator

from cmp.api import uploads
from cmp.api.dependencies import (
    Paging,
    RequireDataSubject,
    RequireResource,
    RightsReader,
    RightsWriter,
    reject_unknown_filters,
)
from cmp.core import offices
from cmp.core.errors import NotFound
from cmp.core.pagination import PageRequest
from cmp.core.permissions import OFFICE_TITLES
from cmp.core.security import file_hash
from cmp.db.pool import across_offices, connection, transaction
from cmp.db.repositories import audit as audit_repo
from cmp.db.repositories import entities as entity_repo
from cmp.db.repositories import rights as repo
from cmp.db.repositories import users as user_repo
from cmp.domain.rights import execution, public_reports, service, tickets
from cmp.infrastructure.storage.service import storage
from cmp.schemas.common import LongText, OtpCode, Out, Page, Schema, ShortText
from cmp.validation import Email, Mobile
from cmp.validation.contacts import Contact
from cmp.validation.files import EVIDENCE, REQUEST_DOCUMENT, check_upload
from cmp.validation.strings import ReasonText

router = APIRouter(prefix="/requests", tags=["rights"])
subject_router = APIRouter(prefix="/me", tags=["me"])

request_paging = Paging(repo.LIST_SORTS, "-received_at")


# ------------------------------------------------------------------- shapes
class ClockOut(Out):
    received_at: datetime
    due_at: datetime
    acknowledge_by: datetime
    tickets_by: datetime
    halfway_at: datetime
    collate_by: datetime
    days_remaining: int
    overdue: bool
    at_risk: bool
    progress: float
    checkpoints: list[dict[str, Any]]
    next_checkpoint: str | None


class RequestRow(Out):
    request_uuid: UUID
    reference: str
    request_type: str
    original_type: str | None
    status: str
    outcome: str | None
    channel: str
    subject_uuid: UUID | None
    subject_name: str | None
    submitted_name: str | None
    submitted_contact: str
    received_at: datetime
    due_at: datetime
    acknowledged_at: datetime | None
    verification_status: str
    about_dpo: bool
    #: The office whose queue it is in (`rnd`, `hr`), or null: the shared
    #: intake, both offices' until one claims it (0055).
    office: str | None = None
    linked_reference: str | None
    #: Set when the request is confined to one consent.
    consent_uuid: UUID | None = None
    consent_project: str | None = None
    #: Tickets on which a team has written and the office has not read it.
    threads_unread: int = 0
    holder_count: int
    tickets_outstanding: int
    closed_at: datetime | None
    clock: ClockOut


class RequestOut(RequestRow):
    request_text: str
    subject_email: str | None
    subject_mobile: str | None
    verification_method: str | None
    verified_at: datetime | None
    verified_by_name: str | None
    verification_note: str | None
    classified_at: datetime | None
    refusal_reason: str | None
    intent_confirmed_at: datetime | None
    linked_request_uuid: UUID | None
    linked_request_type: str | None
    consent_project_uuid: UUID | None = None
    consent_notice_code: str | None = None
    consent_notice_version: int | None = None
    consent_at: datetime | None = None
    consent_withdrawn: bool | None = None
    consent_purposes: list[str] | None = None
    nomination_uuid: UUID | None
    nominee_name: str | None
    nominee_contact: str | None
    trigger_event: str | None
    trigger_evidence_hash: str | None
    trigger_evidenced_at: datetime | None
    reviewer_uuid: UUID | None
    reviewer_name: str | None
    escalated_at: datetime | None
    grievance_upheld: bool | None
    remedy_text: str | None
    response_text: str | None
    response_file_hash: str | None
    responded_at: datetime | None
    download_expires_at: datetime | None
    created_at: datetime
    updated_at: datetime
    holders_confirmed: int
    tickets_issued: int
    tickets_returned: int
    item_count: int
    items_undecided: int


class HolderOut(Out):
    holder_uuid: UUID
    label: str
    derived_from: str
    evidence: dict[str, Any]
    processor_uuid: UUID | None
    processor_name: str | None
    is_in_house: bool | None
    #: The project or activity whose owner this holder is (0069,
    #: `derived_from` = project_owner); null for a processor or one added by hand.
    project_uuid: UUID | None = None
    project_name: str | None = None
    is_activity: bool | None = None
    confirmed_at: datetime | None
    confirmed_by_name: str | None
    ticket_status: str
    instruction: str | None
    responder_name: str | None
    responder_contact: str | None
    issued_at: datetime | None
    due_at: datetime | None
    escalated_at: datetime | None
    returned_at: datetime | None
    return_summary: str | None
    #: done, partial or failed; None for a return from before it was asked.
    return_outcome: str | None
    return_evidence_hash: str | None
    created_at: datetime
    #: How this holder is reached. "portal": the responder has an account here
    #: and the ticket is in their console. "email": the instruction is mailed
    #: and the Privacy Office tracks it by hand, on `contact_log`.
    channel: str = "email"
    respondent_uuid: UUID | None = None
    responder_user_uuid: UUID | None = None
    responder_user_name: str | None = None
    contact_log: list[dict[str, Any]] = Field(default_factory=list)
    #: What the platform knew when the ticket was issued: the person, and the
    #: records naming this holder. Written by the platform, kept as it stood.
    brief: dict[str, Any] | None = None
    message_count: int = 0
    #: Messages from the holder the office has not read yet.
    unread_for_office: int = 0
    #: When the team last opened the ticket. None: not yet seen.
    seen_at: datetime | None = None
    last_reminded_at: datetime | None = None
    reminders_sent: int = 0
    return_evidence_name: str | None = None
    sent_back_at: datetime | None = None
    sent_back_reason: str | None = None
    sent_back_count: int = 0
    #: When the office accepted the answer (0048); None: not yet, or none.
    #: An outside holder answers on the portal by a link (0049): when the
    #: current one was sent. Null for a holder in the console.
    #: Whether there is anybody to send the ticket to - an account or an
    #: email address (2026-10-08). False: the office has to add one.
    has_address: bool = True
    link_issued_at: datetime | None = None
    #: A colleague given a temporary login for this ticket (0049): pending
    #: until they first sign in, then active; ended when the ticket is done.
    temporary_access: str | None = None
    accepted_at: datetime | None = None
    accepted_by_name: str | None = None
    #: The latest message on the ticket's thread.
    last_activity_at: datetime | None = None
    #: The server's word on the ticket (2026-10-08): its state in plain words,
    #: whether it is overdue, and what may be done with it next - each move with
    #: its label, whether it is the main one, needs a reason, a date, or sends
    #: an email. The console draws from these and holds no copy of the rules.
    state: str = ""
    state_label: str = ""
    overdue: bool = False
    moves: list[dict[str, Any]] = Field(default_factory=list)

    @model_validator(mode="before")
    @classmethod
    def _ticket_view(cls, data: Any) -> Any:
        if isinstance(data, dict) and "ticket_status" in data:
            status = str(data.get("request_status") or "in_progress")
            return {**data, **tickets.view(data, request_status=status)}
        return data


class MessageOut(Out):
    message_uuid: UUID
    author_side: str
    author_name: str | None
    kind: str
    body: str
    evidence_hash: str | None
    evidence_name: str | None = None
    created_at: datetime


class ReopenIn(Schema):
    #: The new date to answer by.
    due_on: date


class SendBackIn(Schema):
    #: What is missing or wrong. Sent to the holder and kept on the thread.
    reason: ReasonText
    #: A new date; the old one stands when omitted.
    due_at: datetime | None = None


class TicketDateIn(Schema):
    """A new date for a ticket to be answered by, and why (2026-11-12)."""

    #: The end of the chosen day. Never after the request's own response date.
    due_at: datetime
    #: Kept on the ticket's thread and, sealed, on the trail; the other side
    #: is told it.
    reason: ReasonText


class WithdrawIn(Schema):
    reason: Annotated[str, Field(min_length=1, max_length=2000)]


class ReassignIn(Schema):
    #: One of the processor's registered respondents, or a name and address.
    respondent_uuid: UUID | None = None
    responder_name: Annotated[str | None, Field(default=None, max_length=200)] = None
    responder_contact: Annotated[str | None, Field(default=None, max_length=255)] = None


class ThreadOut(Out):
    holder: HolderOut
    messages: list[MessageOut]


class ContactIn(Schema):
    """One line on a holder's contact log, optionally sending the mail too."""

    kind: str = "note"
    note: Annotated[str | None, Field(default=None, max_length=2000)] = None
    #: Re-send the instruction to the address on record, and log that it went.
    send: bool = False


class TicketOut(Out):
    """A ticket as its respondent sees it: what is asked, of whom, by when."""

    holder_uuid: UUID
    request_uuid: UUID
    reference: str
    request_type: str
    request_status: str
    label: str
    subject_name: str | None
    instruction: str | None
    ticket_status: str
    issued_at: datetime | None
    due_at: datetime | None
    escalated_at: datetime | None
    returned_at: datetime | None
    return_summary: str | None
    #: done, partial or failed; None for a return from before it was asked.
    return_outcome: str | None
    return_evidence_hash: str | None
    brief: dict[str, Any] | None = None
    message_count: int = 0
    #: Messages from the office the team has not read yet.
    unread_for_holder: int = 0
    last_reminded_at: datetime | None = None
    reminders_sent: int = 0
    return_evidence_name: str | None = None
    sent_back_at: datetime | None = None
    sent_back_reason: str | None = None
    sent_back_count: int = 0
    accepted_at: datetime | None = None
    #: Its state as the holder reads it (2026-10-08), and whether it is overdue.
    state: str = ""
    state_label: str = ""
    overdue: bool = False
    #: Whether the holder may move the date their answer is due (2026-11-12):
    #: while the ticket waits on them.
    may_change_date: bool = False
    #: When the request itself must be answered: the latest a ticket's date
    #: may be moved to.
    request_due_at: datetime | None = None

    @model_validator(mode="before")
    @classmethod
    def _holder_view(cls, data: Any) -> Any:
        if isinstance(data, dict) and "ticket_status" in data:
            return {**data, **tickets.holder_view(data)}
        return data

    #: The consent the request is confined to, when it is.
    consent_uuid: UUID | None = None
    consent_project: str | None = None
    consent_notice_code: str | None = None
    consent_notice_version: int | None = None
    consent_at: datetime | None = None
    consent_purposes: list[str] | None = None


class TicketItemOut(Out):
    """One item an erasure ticket asks its holder to act on (2026-10-08):
    which asset, and what to do with it. The legal basis stays the office's."""

    item_uuid: UUID
    decision: str
    retain_until: date | None
    other_subjects: int
    state: str
    asset_type: str
    source_asset_ref: str
    source_name: str
    project_name: str
    collected_on: date


class TicketDetailOut(Out):
    ticket: TicketOut
    messages: list[MessageOut]
    items: list[TicketItemOut] = Field(default_factory=list)


class ExecutionOut(Out):
    store: str
    status: str
    detail: dict[str, Any]
    attempted_at: datetime


class ItemOut(Out):
    item_uuid: UUID
    other_subjects: int
    state: str
    decision: str | None
    basis: str | None
    retain_until: date | None
    floor_passed_at: datetime | None
    decided_at: datetime | None
    decided_by_name: str | None
    applied_at: datetime | None
    disposition: str | None
    disposition_at: datetime | None
    subject_role: str
    asset_uuid: UUID
    asset_type: str
    source_asset_ref: str
    source_code: str
    source_name: str
    processor_name: str | None
    project_uuid: UUID
    project_name: str
    collected_on: date
    holder_uuid: UUID | None
    holder_label: str | None
    holder_ticket_status: str | None
    #: When every store holding the item was confirmed erased (S2-03). Null
    #: while any is waiting, failed or held - whatever the disposition says.
    executed_at: datetime | None = None
    #: Where each store stands: the latest attempt at the holder's copy, the
    #: platform's pointer, or the legal hold that stopped it.
    execution: list[ExecutionOut] = Field(default_factory=list)


class PublicReportOut(Out):
    """A report she sent through the public link that an office dismissed
    (0065). Never the office's reason or who dismissed it."""

    report_uuid: UUID
    reference: str
    #: Sealed; null once erased under a rights request.
    reporter_name: str | None
    #: Sealed; null once erased under a rights request.
    reporter_email: str | None
    #: Sealed.
    title: str
    received_at: datetime
    dismissed_at: datetime
    reporter_erased_at: datetime | None


class PublicReportsOut(Out):
    """What an access or erasure request finds of the reports she sent through
    the public link, by her proved addresses' blind indexes, once identity is
    verified. The server's answer to whether they may be erased now, so the
    console holds no copy of the rule."""

    looked: bool
    #: Why nothing was looked for: identity not verified, a request of another
    #: kind or confined to one consent, no email address proved to be the
    #: requester's to look by, or the key service not answering.
    not_looked_because: str | None
    #: Up to 50 still naming her, oldest first, then those erased under this request.
    items: list[PublicReportOut]
    #: All still naming her, however many are listed.
    total: int
    #: How many were erased under this request.
    erased: int
    may_erase: bool
    erase_blocked_by: str | None


class LinkedRefOut(Out):
    """A request that points at this one: the grievance that disputes it, or
    the re-run a grievance ordered."""

    request_uuid: UUID
    reference: str
    request_type: str
    status: str
    outcome: str | None
    received_at: datetime
    closed_at: datetime | None


class LinkedRequestOut(LinkedRefOut):
    """The request a grievance is about, as much of it as deciding the
    grievance needs: what she asked, when it was due and when it was answered,
    how identity was established, what was returned, and whether every holder
    came back. Carried on the grievance so the person deciding it - the DPO, or
    a reviewer whose scope does not reach the original - sees it without
    leaving the page. `in_scope` says whether the full record can be opened."""

    channel: str
    request_text: str
    due_at: datetime
    verification_method: str | None
    verified_at: datetime | None
    responded_at: datetime | None
    response_text: str | None
    refusal_reason: str | None
    remedy_text: str | None
    response_file_hash: str | None
    holder_count: int
    tickets_issued: int
    tickets_returned: int
    clock: ClockOut
    in_scope: bool


class ResponseFileOut(Out):
    """A file released with the response, downloaded from the account."""

    file_uuid: UUID
    file_name: str
    file_hash: str
    size_bytes: int
    content_type: str | None
    created_at: datetime


class AttachmentOut(Out):
    """A document the requester sent with the request. Its name is sealed;
    the console opens it in its server layer, like every personal field."""

    attachment_uuid: UUID
    file_name: str
    size_bytes: int
    content_type: str
    added_at: datetime


class UnownedConsentOut(Out):
    """A consent nobody could be found to ask about (0069): given in a project
    or an activity that names no owner with an account. The office places it
    by hand - or assigns the project an owner and looks again."""

    consent_uuid: UUID
    project_uuid: UUID
    project_name: str
    is_activity: bool
    notice_code: str
    notice_version: int
    at: datetime
    #: The record of her withdrawing, not of her agreeing.
    withdrawal: bool


class RequestDetail(RequestOut):
    #: Where it came from, when it was transferred, and why (sealed).
    transferred_from: str | None = None
    transferred_at: datetime | None = None
    transfer_reason: str | None = None
    claimed_at: datetime | None = None
    holders: list[HolderOut]
    #: When the records were last read for who holds her data; null: not yet.
    holders_derived_at: datetime | None = None
    #: Her consents that reading found nobody for. Empty until it has been
    #: read, and once the request is closed.
    unowned_consents: list[UnownedConsentOut] = Field(default_factory=list)
    items: list[ItemOut]
    transitions: list[dict[str, Any]]
    #: Why the request may not close as `complete`, or null when it may. The
    #: server's answer (`cmp.domain.rights.execution`), so the console can say
    #: so before anybody presses the button, without a copy of the rule.
    complete_blocked_by: str | None = None
    linked_request: LinkedRequestOut | None
    linked_from: list[LinkedRefOut]
    response_files: list[ResponseFileOut] = Field(default_factory=list)
    attachments: list[AttachmentOut] = Field(default_factory=list)
    #: The standard words a ticket on this request asks, which each holder's
    #: own instruction starts from (2026-10-08). The kind's words and the
    #: confinement - nothing the request page does not already show.
    default_instruction: str | None = None
    #: The dismissed reports she sent through the public link (0065). Null for
    #: a role that does not read the register: the administrator, on a request
    #: about the office.
    public_reports: PublicReportsOut | None = None
    #: Whether a code can be sent to a channel already held for the requester:
    #: true with an account, or with none when the contact is the address a
    #: dismissed report came from (0065); false when there is no such channel.
    #: Null for a role that does not read the register, for a request not
    #: waiting for its identity to be verified, and when the key service did
    #: not answer. Never the address itself.
    code_channel: bool | None = None


class TransitionsOut(Out):
    current: str
    available: list[dict[str, Any]]


class SubjectRequestOut(Out):
    """What she sees of her own request. No verification notes, no holders -
    the holders are in the response itself, and the notes are ours."""

    request_uuid: UUID
    reference: str
    request_type: str
    status: str
    outcome: str | None
    channel: str
    request_text: str
    received_at: datetime
    due_at: datetime
    acknowledged_at: datetime | None
    verification_status: str
    responded_at: datetime | None
    response_text: str | None
    refusal_reason: str | None
    remedy_text: str | None
    grievance_upheld: bool | None
    download_available: bool
    download_expires_at: datetime | None
    linked_reference: str | None
    linked_request_uuid: UUID | None
    #: The consent she confined the request to, when she did.
    consent_uuid: UUID | None = None
    consent_project: str | None = None
    consent_notice_code: str | None = None
    consent_notice_version: int | None = None
    consent_at: datetime | None = None
    consent_purposes: list[str] | None = None
    closed_at: datetime | None
    clock: ClockOut
    response_files: list[ResponseFileOut] = Field(default_factory=list)
    #: The documents she sent with it.
    attachments: list[AttachmentOut] = Field(default_factory=list)
    #: Made with it, to the other office, when she asked both (0055).
    also: list[SubjectRequestOut] = Field(default_factory=list)


class NominationOut(Out):
    nomination_uuid: UUID
    nominee_name: str
    nominee_mobile: str | None
    nominee_email: str | None
    rights: list[str]
    status: str
    accept_expires_at: datetime | None
    accepted_at: datetime | None
    declined_at: datetime | None
    revoked_at: datetime | None
    created_at: datetime
    #: Set once the nominee has acted: the event they reported and the request.
    invoked_at: datetime | None = None
    invoked_event: str | None = None
    invoked_reference: str | None = None
    invoked_request_uuid: UUID | None = None
    invoked_evidenced_at: datetime | None = None


class NomineeOfOut(Out):
    """A nomination that names the caller. The other side of `NominationOut`."""

    nomination_uuid: UUID
    principal_name: str
    rights: list[str]
    status: str
    #: Which of the caller's own contacts the principal recorded.
    contact: str
    accept_expires_at: datetime | None
    accepted_at: datetime | None
    created_at: datetime
    invoked_at: datetime | None = None
    invoked_event: str | None = None
    invoked_reference: str | None = None
    invoked_evidenced_at: datetime | None = None
    #: Where the request he raised has got to. The reference alone told him
    #: only that he had asked, which reads as nothing having happened.
    invoked_request_uuid: UUID | None = None
    invoked_request_type: str | None = None
    invoked_status: str | None = None
    invoked_outcome: str | None = None
    invoked_due_at: datetime | None = None
    invoked_responded_at: datetime | None = None
    invoked_closed_at: datetime | None = None


# ------------------------------------------------------------------- inputs
class LogRequest(Schema):
    """A request that arrived by email, logged by an office's officer. Same
    record as the others, in the logging officer's office."""

    request_type: str
    contact: Contact
    name: ShortText | None = None
    request_text: LongText
    #: Link to the account it concerns, where the DPO knows it. Verification is
    #: still recorded separately - knowing who wrote is not the same as having
    #: checked.
    subject_uuid: UUID | None = None
    about_dpo: bool = False


class NoteIn(Schema):
    note: ReasonText | None = None


class ManualVerifyIn(Schema):
    note: Annotated[str, Field(min_length=3, max_length=1000)]


class CodeIn(Schema):
    code: OtpCode


class ClassifyIn(Schema):
    request_type: str
    note: ReasonText | None = None


class EvidenceIn(Schema):
    evidenced: bool
    note: ReasonText | None = None


class ReviewerIn(Schema):
    reviewer_uuid: UUID


class TransitionIn(Schema):
    to: str
    reason: ReasonText | None = None


class HolderIn(Schema):
    label: ShortText | None = None
    processor_uuid: UUID | None = None
    responder_name: ShortText | None = None
    responder_contact: Contact | None = None


class ConfirmHolderIn(Schema):
    #: One of the processor's registered respondents. Chosen instead of typing
    #: a name and address; decides the channel with it.
    respondent_uuid: UUID | None = None
    #: An account chosen to answer for a project's or an activity's holder
    #: (0069): a DCO Admin, where the office has several, or an HR PoC.
    responder_user_uuid: UUID | None = None
    responder_name: ShortText | None = None
    responder_contact: Contact | None = None


class IssueTicketsIn(Schema):
    instruction: LongText | None = None
    due_at: datetime | None = None


class DecideIn(Schema):
    decision: str
    basis: Annotated[str, Field(min_length=3, max_length=5000)]
    retain_until: date | None = None
    holder_uuid: UUID | None = None


class GrievanceDecisionIn(Schema):
    upheld: bool
    remedy_text: Annotated[str | None, Field(default=None, max_length=5000)] = None
    response_text: LongText
    rerun: bool = False


class SubjectRequestIn(Schema):
    #: access, erasure or grievance - about everything held, never one
    #: project or consent (DPO, 2026-10-07).
    request_type: str
    request_text: LongText
    about_dpo: bool = False
    #: Which office it is for, when she holds consents with both (0055):
    #: `rnd`, `hr`, or `both` - one request to each, the same D0. Left out,
    #: the office is worked out from her consents.
    office: Literal["rnd", "hr", "both"] | None = None


class OfficeChoiceOut(Out):
    code: str
    title: str


class MyOfficesOut(Out):
    #: The offices whose notices she holds a current consent on. Two, and
    #: the form asks which, or both.
    offices: list[OfficeChoiceOut]


class TransferIn(Schema):
    office: Literal["rnd", "hr"]
    reason: ReasonText


class TransferOut(Out):
    """What the sender may still see of a request it moved: no more."""

    request_uuid: UUID
    reference: str
    office: str


class DisputeIn(Schema):
    text: LongText
    about_dpo: bool = False


class NominationIn(Schema):
    nominee_name: ShortText
    nominee_mobile: Mobile
    nominee_email: Email | None = None
    rights: list[str]


# ------------------------------------------------------------------ helpers
def _with_clock(row: dict[str, Any]) -> dict[str, Any]:
    return {**row, "office": row.get("office_code"), "clock": service.clock_of(row)}


async def _linked(conn: Any, row: dict[str, Any], principal: Any) -> dict[str, Any] | None:
    """The request this one is about, summarised, with whether the caller's
    own scope reaches it in full."""
    if not row.get("linked_request_id"):
        return None
    original = await repo.by_id(conn, int(row["linked_request_id"]))
    if not original:
        return None
    reachable = await repo.by_uuid(
        conn, str(original["request_uuid"]), role=principal.role, user_id=principal.user_id
    )
    return {**_with_clock(original), "in_scope": reachable is not None}


async def _detail(conn: Any, row: dict[str, Any], principal: Any) -> dict[str, Any]:
    request_id = int(row["request_id"])
    holders = await repo.holders_of(conn, request_id)
    items = await repo.items_of(conn, request_id)
    executions = await repo.executions_of(conn, request_id)
    items = [{**i, "execution": executions.get(int(i["item_id"]), [])} for i in items]
    # Looked for once, and the page still opens when the key service does not
    # answer: complete is then held until they can be.
    found = await public_reports.found(conn, row)
    reports = None if found["unavailable"] else found["open"] + found["erased"]
    return {
        **_with_clock(row),
        "holders": holders,
        "unowned_consents": (
            await service.unowned_consents(conn, row) if row["status"] != "closed" else []
        ),
        "items": items,
        "transitions": service.transitions(row, role=principal.role),
        "complete_blocked_by": execution.complete_blocked_by(
            row["request_type"],
            items,
            holders,
            reports=reports,
            officer=public_reports.is_officer(principal.role),
        ),
        "public_reports": await public_reports.view(conn, row, role=principal.role, result=found),
        "code_channel": await service.code_channel(conn, row, role=principal.role),
        "linked_request": await _linked(conn, row, principal),
        "linked_from": await repo.linked_from(conn, request_id),
        "response_files": await repo.response_files_of(conn, request_id),
        "attachments": await repo.attachments_of(conn, request_id),
        "default_instruction": service.default_instruction(row),
    }


def _subject_view(
    row: dict[str, Any],
    files: list[dict[str, Any]] | None = None,
    attachments: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    expires = row.get("download_expires_at")
    return {
        **_with_clock(row),
        # Files released with a response, or sent with a refusal, while
        # their window is open (2026-11-12). The record as a data file is no
        # longer offered on her account, so it no longer makes this true.
        "download_available": bool(files and expires and expires > datetime.now(expires.tzinfo)),
        "response_files": files or [],
        "attachments": attachments or [],
    }


async def _subject_views(conn: Any, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Her requests with the documents she sent and the files released on
    each - only closed ones have released files."""
    out = []
    for r in rows:
        request_id = int(r["request_id"])
        files = (
            await repo.response_files_of(conn, request_id) if r.get("status") == "closed" else []
        )
        out.append(_subject_view(r, files, await repo.attachments_of(conn, request_id)))
    return out


async def _trail(conn: Any, reference: str, *, for_subject: bool) -> list[dict[str, Any]]:
    rows = await audit_repo.for_reference(conn, reference, limit=200)
    if for_subject:
        rows = audit_repo.visible_to_subject(rows)
    return await entity_repo.attach(conn, rows, for_subject=for_subject)


# ------------------------------------------------------------- staff: list
class AttentionOut(Out):
    #: Open tickets on which a team has written and the office has not read it.
    threads_unread: int


@router.get("/attention", response_model=AttentionOut, summary="What the office has not read")
async def requests_attention(principal: RightsReader) -> dict[str, Any]:
    """The number on the office's bell: every open ticket whose team has
    written - a message, a return - and nobody in the office has opened yet.
    The respondent's side has the same count on "My tasks"; without
    this one the conversation rang on one end only."""
    async with connection() as conn:
        return {"threads_unread": await repo.count_awaiting_office(conn)}


@router.get("", response_model=Page[RequestRow], summary="Every request in scope")
async def list_requests(
    request: Request,
    principal: RightsReader,
    paging: Annotated[PageRequest, Depends(request_paging)],
    request_type: Annotated[str | None, Query(alias="type")] = None,
    status_: Annotated[str | None, Query(alias="status")] = None,
    overdue: Annotated[bool, Query()] = False,
    q: Annotated[str | None, Query(max_length=120)] = None,
    unread: Annotated[bool, Query()] = False,
    due_soon: Annotated[bool, Query()] = False,
    intake: Annotated[bool, Query()] = False,
    date_from: Annotated[datetime | None, Query(alias="from")] = None,
    date_to: Annotated[datetime | None, Query(alias="to")] = None,
    date_field: Annotated[Literal["received", "closed"], Query(alias="date")] = "received",
) -> dict[str, Any]:
    """The register. Soonest due is the sort that matters; newest first is the default.

    `due_soon` is open and due within seven days - the window the dashboard counts.
    `intake` is open and in the shared intake, claimed by no office yet (0055).
    `from`/`to` bound the date received - or closed, with `date=closed` - so a
    figure on Analytics opens the requests it counted (2026-11-30).
    """
    reject_unknown_filters(
        request,
        ("type", "status", "overdue", "q", "unread", "due_soon", "intake", "from", "to", "date"),
    )
    async with connection() as conn:
        items, cursor, total = await repo.list_requests(
            conn,
            paging,
            role=principal.role,
            user_id=principal.user_id,
            request_type=request_type,
            status=status_,
            overdue=overdue,
            q=q,
            unread=unread,
            due_soon=due_soon,
            intake=intake,
            date_from=date_from,
            date_to=date_to,
            date_field=date_field,
        )
    return {"items": [_with_clock(r) for r in items], "next_cursor": cursor, "total": total}


@router.post(
    "",
    response_model=RequestOut,
    status_code=status.HTTP_201_CREATED,
    summary="Log a request received by email",
)
async def log_request(body: LogRequest, principal: RightsWriter) -> dict[str, Any]:
    """Email to the DPO makes the same record as the dashboard and the notice link.

    Verification stays pending: the DPO records how identity was established
    as a separate act, with a reason, so the record says *how* rather than
    only that somebody was satisfied.
    """
    async with transaction() as conn:
        subject_id: int | None = None
        if body.subject_uuid:
            subject = await user_repo.by_uuid(conn, str(body.subject_uuid))
            # Any account: a member of staff is a data principal too
            # (2026-12-07).
            if not subject:
                raise NotFound("Data principal")
            subject_id = int(subject["id"])
        row = await service.create(
            conn,
            request_type=body.request_type,
            channel="staff_logged",
            request_text=body.request_text,
            submitted_contact=body.contact,
            submitted_name=body.name,
            subject_user_id=subject_id,
            actor_id=principal.user_id,
            about_dpo=body.about_dpo,
            # The logging officer's office; the administrator's routes by her
            # consents, as a request from outside would.
            office=principal.office,
        )
        return _with_clock(row)


@router.get("/{request_uuid}", response_model=RequestDetail)
async def get_request(request_uuid: UUID, principal: RightsReader) -> dict[str, Any]:
    async with connection() as conn:
        row = await service.require(
            conn, str(request_uuid), role=principal.role, user_id=principal.user_id
        )
        return await _detail(conn, row, principal)


@router.get(
    "/{request_uuid}/linked/trail",
    summary="Everything recorded about the request this one is about",
)
async def get_linked_trail(request_uuid: UUID, principal: RightsReader) -> list[dict[str, Any]]:
    """Reached through the grievance, not the original: whoever may decide a
    grievance may read the trail of what it disputes, even when the original
    sits outside their scope - a reviewer named because the complaint is about
    the DPO has to see how the DPO handled it."""
    async with connection() as conn:
        row = await service.require(
            conn, str(request_uuid), role=principal.role, user_id=principal.user_id
        )
        if not row.get("linked_request_id"):
            raise NotFound("Linked request")
        original = await repo.by_id(conn, int(row["linked_request_id"]))
        if not original:
            raise NotFound("Linked request")
        return await _trail(conn, str(original["reference"]), for_subject=False)


@router.get("/{request_uuid}/transitions", response_model=TransitionsOut)
async def get_transitions(request_uuid: UUID, principal: RightsReader) -> dict[str, Any]:
    """What may happen next for this role, and why anything else is blocked."""
    async with connection() as conn:
        row = await service.require(
            conn, str(request_uuid), role=principal.role, user_id=principal.user_id
        )
    return {"current": row["status"], "available": service.transitions(row, role=principal.role)}


@router.get("/{request_uuid}/trail", summary="Everything recorded about this request")
async def get_trail(request_uuid: UUID, principal: RightsReader) -> list[dict[str, Any]]:
    async with connection() as conn:
        row = await service.require(
            conn, str(request_uuid), role=principal.role, user_id=principal.user_id
        )
        return await _trail(conn, str(row["reference"]), for_subject=False)


async def _load(conn: Any, request_uuid: UUID, principal: Any) -> dict[str, Any]:
    return await service.require(
        conn, str(request_uuid), role=principal.role, user_id=principal.user_id
    )


# ------------------------------------------------------- staff: the office
@router.post(
    "/{request_uuid}/claim",
    response_model=RequestOut,
    summary="Take a request out of the shared intake into my office's queue",
)
async def claim(request_uuid: UUID, principal: RightsWriter) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.claim(
                conn,
                row,
                role=principal.role,
                office=principal.office,
                actor_id=principal.user_id,
            )
        )


@router.post(
    "/{request_uuid}/transfer",
    response_model=TransferOut,
    summary="Transfer a request to the other office, with the reason",
)
async def transfer(request_uuid: UUID, body: TransferIn, principal: RightsWriter) -> dict[str, Any]:
    """D0 and the due date do not move. The request leaves this office's
    queue; what is returned is all it still sees of it."""
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        moved = await service.transfer(
            conn,
            row,
            role=principal.role,
            to_office=body.office,
            reason=body.reason,
            actor_id=principal.user_id,
        )
        return {
            "request_uuid": moved["request_uuid"],
            "reference": moved["reference"],
            "office": moved["office_code"],
        }


# --------------------------------------------------------- staff: the path
@router.post(
    "/{request_uuid}/acknowledge",
    response_model=RequestOut,
    summary="Send (or re-send) the acknowledgement",
)
async def acknowledge(request_uuid: UUID, principal: RightsWriter) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(await service.acknowledge(conn, row, actor_id=principal.user_id))


@router.post(
    "/{request_uuid}/verification/code",
    response_model=RequestOut,
    summary="Send a code to the stored channel",
)
async def send_code(request_uuid: UUID, principal: RightsWriter) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.send_verification_code(
                conn, row, role=principal.role, actor_id=principal.user_id
            )
        )


@router.post(
    "/{request_uuid}/verification/confirm",
    response_model=RequestOut,
    summary="Enter the code she read back",
)
async def confirm_code(request_uuid: UUID, body: CodeIn, principal: RightsWriter) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.confirm_verification_code(
                conn, row, code=body.code, role=principal.role, actor_id=principal.user_id
            )
        )


@router.post(
    "/{request_uuid}/verification/manual",
    response_model=RequestOut,
    summary="Verified by hand, with the reason recorded",
)
async def verify_manually(
    request_uuid: UUID, body: ManualVerifyIn, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.verify_manually(
                conn, row, note=body.note, role=principal.role, actor_id=principal.user_id
            )
        )


@router.post(
    "/{request_uuid}/verification/fail",
    response_model=RequestOut,
    summary="No match, or verification not satisfied",
)
async def fail_verification(
    request_uuid: UUID, body: NoteIn, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.fail_verification(
                conn, row, note=body.note, role=principal.role, actor_id=principal.user_id
            )
        )


@router.post(
    "/{request_uuid}/classify",
    response_model=RequestOut,
    summary="Confirm, or reclassify, what this is",
)
async def classify(request_uuid: UUID, body: ClassifyIn, principal: RightsWriter) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.classify(
                conn,
                row,
                request_type=body.request_type,
                note=body.note,
                role=principal.role,
                actor_id=principal.user_id,
            )
        )


@router.post(
    "/{request_uuid}/refuse",
    response_model=RequestOut,
    summary="Not a rights request, or refused - with reasons",
)
async def refuse(
    request_uuid: UUID,
    principal: RightsWriter,
    reason: Annotated[str, Form(min_length=3, max_length=5000)],
    files: Annotated[list[UploadFile], File()] = [],  # noqa: B006 - FastAPI reads the default
) -> dict[str, Any]:
    """A form, as a response is (2026-11-12): the reason, plus any documents
    that go with it - the letter or the schedule the refusal rests on."""
    stored = [await _stored_file(f) for f in files if f.filename]
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.refuse(
                conn,
                row,
                reason=reason,
                role=principal.role,
                actor_id=principal.user_id,
                files=stored,
            )
        )


@router.post(
    "/{request_uuid}/withdrawal",
    response_model=RequestOut,
    summary="She meant withdrawal, not erasure",
)
async def as_withdrawal(
    request_uuid: UUID, body: NoteIn, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.reclassify_as_withdrawal(
                conn, row, note=body.note, role=principal.role, actor_id=principal.user_id
            )
        )


@router.post(
    "/{request_uuid}/intent", response_model=RequestOut, summary="She means erasure - confirmed"
)
async def confirm_intent(request_uuid: UUID, principal: RightsWriter) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.confirm_intent(conn, row, role=principal.role, actor_id=principal.user_id)
        )


@router.post(
    "/{request_uuid}/event", response_model=RequestOut, summary="Is the triggering event evidenced?"
)
async def event_evidence(
    request_uuid: UUID, body: EvidenceIn, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.record_event_evidence(
                conn,
                row,
                evidenced=body.evidenced,
                note=body.note,
                role=principal.role,
                actor_id=principal.user_id,
            )
        )


@router.get("/{request_uuid}/event/evidence", summary="Download the triggering-event evidence")
async def event_evidence_file(request_uuid: UUID, principal: RightsReader) -> Response:
    async with connection() as conn:
        row = await _load(conn, request_uuid, principal)
    if not row.get("trigger_evidence_ref"):
        raise NotFound("Evidence")
    payload = storage().read(str(row["trigger_evidence_ref"]))
    return Response(
        content=payload,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="{row["reference"]}-event-evidence"',
            "X-Recorded-SHA256": str(row.get("trigger_evidence_hash") or ""),
            "X-Content-SHA256": file_hash(payload),
        },
    )


@router.post(
    "/{request_uuid}/escalate", response_model=RequestOut, summary="The complaint is about the DPO"
)
async def escalate(request_uuid: UUID, principal: RightsWriter) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.escalate(conn, row, role=principal.role, actor_id=principal.user_id)
        )


@router.post(
    "/{request_uuid}/reviewer", response_model=RequestOut, summary="Name the independent reviewer"
)
async def assign_reviewer(
    request_uuid: UUID, body: ReviewerIn, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.assign_reviewer(
                conn,
                row,
                reviewer_uuid=str(body.reviewer_uuid),
                role=principal.role,
                actor_id=principal.user_id,
            )
        )


@router.post("/{request_uuid}/transition", response_model=RequestOut)
async def transition(
    request_uuid: UUID, body: TransitionIn, principal: RightsWriter
) -> dict[str, Any]:
    """Move a request along its path; the state machine is the gate.

    Starting it - received to in progress, which needs identity verified, the
    request classified and an office holding it - also reads the records for
    who holds the person's data, as `POST .../holders/derive` does, for an
    access or erasure request with a person behind it. The holders found are
    not confirmed: the office still does that."""
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        before = str(row["status"])
        moved = await service.transition(
            conn,
            row,
            to=body.to,
            reason=body.reason,
            role=principal.role,
            actor_id=principal.user_id,
        )
    # Work has begun on a request the office found valid: the platform finds
    # who holds her data by itself (2026-11-13). After the commit and apart
    # from it, so the move stands whatever becomes of the reading.
    return _with_clock(await _holders_at_start(before, moved, principal))


async def _holders_at_start(before: str, row: dict[str, Any], principal: Any) -> dict[str, Any]:
    """What "Find who holds the data" does, done as the request starts
    (`service.finds_holders_at_start`), in a transaction of its own. It can
    fail nothing: a reading that could not be made leaves the request started
    and the button where it was. The request as it then stands is returned, so
    the answer carries the holders found."""
    if not service.finds_holders_at_start(before, row):
        return row
    try:
        async with transaction() as conn:
            holders = await service.derive_holders(
                conn, row, role=principal.role, actor_id=principal.user_id, automatic=True
            )
            found = await service.reload(conn, row)
    except Exception as failed:
        from cmp.core.logging import get_logger

        get_logger("cmp.api.rights").warning(
            "rights.holders_not_found_at_start",
            reference=row.get("reference"),
            error=type(failed).__name__,
        )
        return row
    # A DCO Admin among them: DataVault is asked too, as after the button.
    await _datavault_after_holders(found, holders)
    return found


# ------------------------------------------------------------ staff: holders
@router.post(
    "/{request_uuid}/holders/derive",
    response_model=list[HolderOut],
    summary=(
        "Holders found from the records: processors that hold her data, and the owner "
        "of each project or activity she gave consent in"
    ),
)
async def derive_holders(request_uuid: UUID, principal: RightsWriter) -> list[dict[str, Any]]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        holders = await service.derive_holders(
            conn, row, role=principal.role, actor_id=principal.user_id
        )
    # A DCO Admin among them: the platform asks DataVault by itself (0070).
    # After the commit and apart from it, so nothing here can undo the above.
    await _datavault_after_holders(row, holders)
    return holders


async def _datavault_after_holders(row: dict[str, Any], holders: list[dict[str, Any]]) -> None:
    try:
        from cmp.domain.datavault import checks
        from cmp.tasks.datavault import check_request
        from cmp.tasks.dispatch import dispatch_optional

        async with connection() as conn:
            if await checks.wanted_automatically(conn, row, holders):
                dispatch_optional(check_request, int(row["request_id"]))
    except Exception:
        from cmp.core.logging import get_logger

        get_logger("cmp.api.rights").warning(
            "datavault.automatic_check_not_queued", reference=row.get("reference")
        )


@router.post(
    "/{request_uuid}/holders",
    response_model=HolderOut,
    status_code=status.HTTP_201_CREATED,
    summary="A holder the records missed",
)
async def add_holder(request_uuid: UUID, body: HolderIn, principal: RightsWriter) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.add_holder(
            conn,
            row,
            label=body.label or "",
            processor_uuid=str(body.processor_uuid) if body.processor_uuid else None,
            responder_name=body.responder_name,
            responder_contact=body.responder_contact,
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.post("/{request_uuid}/holders/{holder_uuid}/confirm", response_model=HolderOut)
async def confirm_holder(
    request_uuid: UUID, holder_uuid: UUID, body: ConfirmHolderIn, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.confirm_holder(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            responder_name=body.responder_name,
            responder_contact=body.responder_contact,
            role=principal.role,
            actor_id=principal.user_id,
            respondent_uuid=str(body.respondent_uuid) if body.respondent_uuid else None,
            responder_user_uuid=(
                str(body.responder_user_uuid) if body.responder_user_uuid else None
            ),
        )


@router.get(
    "/{request_uuid}/holders/{holder_uuid}/thread",
    response_model=ThreadOut,
    summary="The ticket's thread, as the office reads it",
)
async def holder_thread(
    request_uuid: UUID, holder_uuid: UUID, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.thread_for_office(
            conn, row, holder_uuid=str(holder_uuid), role=principal.role
        )


async def _attachment(
    evidence: UploadFile | None,
) -> tuple[str | None, str | None, str | None]:
    """Store a file attached to a message, if there is one: its reference,
    its hash, and the name it was uploaded with."""
    if evidence is None:
        return None, None, None
    payload = await evidence.read()
    check_upload(payload, evidence.content_type, EVIDENCE)
    name = _safe_name(evidence.filename)
    return (
        storage().save(payload, subdir="rights", suggested_name=name or "attachment"),
        file_hash(payload),
        name,
    )


def _safe_name(filename: str | None) -> str | None:
    """A file name fit for a header: the base name, no quotes, bounded."""
    if not filename:
        return None
    base = filename.replace("\\", "/").rsplit("/", 1)[-1].replace('"', "").strip()
    return base[:255] or None


def _attachment_response(payload: bytes, filename: str, recorded: str) -> Response:
    return Response(
        content=payload,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="{_safe_name(filename) or "file"}"',
            "X-Recorded-SHA256": recorded,
            "X-Content-SHA256": file_hash(payload),
        },
    )


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/thread",
    response_model=ThreadOut,
    summary="Write to the holder on the ticket, with a file if it helps",
)
async def post_to_holder(
    request_uuid: UUID,
    holder_uuid: UUID,
    principal: RightsWriter,
    body: Annotated[str, Form(min_length=1, max_length=20_000)],
    evidence: Annotated[UploadFile | None, File(description="Optional file, max 25 MB")] = None,
) -> dict[str, Any]:
    """Kept on the thread, and the holder is told the way it is reached: on the
    portal with a copy by mail, or by mail alone."""
    evidence_ref, evidence_hash, evidence_name = await _attachment(evidence)
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.post_office_message(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            body=body,
            role=principal.role,
            actor_id=principal.user_id,
            evidence_ref=evidence_ref,
            evidence_hash=evidence_hash,
            evidence_name=evidence_name,
        )


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/send-back",
    response_model=HolderOut,
    summary="Send a returned ticket back to its holder",
)
async def send_back_ticket(
    request_uuid: UUID, holder_uuid: UUID, body: SendBackIn, principal: RightsWriter
) -> dict[str, Any]:
    """Not satisfied with the return: the ticket is open again with the
    reason and a date, the holder is told, and the request waits again."""
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.send_back_ticket(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            reason=body.reason,
            due_at=body.due_at,
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/answer-by",
    response_model=HolderOut,
    summary="Change the date a ticket is to be answered by, with the reason",
)
async def change_ticket_date(
    request_uuid: UUID, holder_uuid: UUID, body: TicketDateIn, principal: RightsWriter
) -> dict[str, Any]:
    """The office gives a holder more time, or less. The reason is on the
    ticket's thread and on the trail, and the holder is told."""
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.change_ticket_date(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            due_at=body.due_at,
            reason=body.reason,
            role=principal.role,
            actor_id=principal.user_id,
        )


class CorrectContactIn(Schema):
    #: The right address; the name is kept unless a new one is given.
    responder_contact: Annotated[str, Field(min_length=3, max_length=255)]
    responder_name: Annotated[str | None, Field(default=None, max_length=200)] = None


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/correct-contact",
    response_model=HolderOut,
    summary="Correct a holder's email: the ticket goes again to the right address",
)
async def correct_contact(
    request_uuid: UUID, holder_uuid: UUID, body: CorrectContactIn, principal: RightsWriter
) -> dict[str, Any]:
    """For a mistyped address (2026-10-08). Nobody at the wrong address is
    written to; an outside holder gets a new link, the old one stops working."""
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.correct_contact(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            responder_name=body.responder_name,
            responder_contact=body.responder_contact,
            role=principal.role,
            actor_id=principal.user_id,
        )


class InstructionIn(Schema):
    #: Empty or null: the standard words.
    instruction: Annotated[str, Field(max_length=20_000)] | None = None


@router.put(
    "/{request_uuid}/holders/{holder_uuid}/instruction",
    response_model=HolderOut,
    summary="What this holder's ticket will ask, before it is sent",
)
async def set_instruction(
    request_uuid: UUID, holder_uuid: UUID, body: InstructionIn, principal: RightsWriter
) -> dict[str, Any]:
    """Each holder its own words (2026-10-08), starting from the standard ones;
    fixed once the ticket is sent."""
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.set_instruction(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            instruction=body.instruction,
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/accept",
    response_model=HolderOut,
    summary="Accept a holder's answer: only now does it count",
)
async def accept_ticket(
    request_uuid: UUID, holder_uuid: UUID, principal: RightsWriter
) -> dict[str, Any]:
    """The office has read the answer and takes it (0048). It now counts
    toward collating the response, and toward an erasure being done; the
    holder is told."""
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.accept_ticket(
            conn, row, holder_uuid=str(holder_uuid), role=principal.role, actor_id=principal.user_id
        )


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/reopen",
    response_model=HolderOut,
    summary="Reopen a withdrawn ticket, with a new date",
)
async def reopen_ticket(
    request_uuid: UUID, holder_uuid: UUID, body: ReopenIn, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.reopen_ticket(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            due_on=body.due_on,
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.delete(
    "/{request_uuid}/holders/{holder_uuid}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a holder found by mistake, before anything is sent to it",
)
async def remove_holder(request_uuid: UUID, holder_uuid: UUID, principal: RightsWriter) -> None:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        await service.remove_holder(
            conn, row, holder_uuid=str(holder_uuid), role=principal.role, actor_id=principal.user_id
        )


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/withdraw",
    response_model=HolderOut,
    summary="Withdraw a ticket issued in error",
)
async def withdraw_ticket(
    request_uuid: UUID, holder_uuid: UUID, body: WithdrawIn, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.withdraw_ticket(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            reason=body.reason,
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/reassign",
    response_model=HolderOut,
    summary="Send an open ticket to a different respondent",
)
async def reassign_holder(
    request_uuid: UUID, holder_uuid: UUID, body: ReassignIn, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.reassign_holder(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            respondent_uuid=str(body.respondent_uuid) if body.respondent_uuid else None,
            responder_name=body.responder_name,
            responder_contact=body.responder_contact,
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/remind",
    response_model=HolderOut,
    summary="Send the respondent a reminder now",
)
async def remind_holder(
    request_uuid: UUID, holder_uuid: UUID, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.remind_holder(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.get(
    "/{request_uuid}/holders/{holder_uuid}/messages/{message_uuid}/evidence",
    summary="Download a file attached to a message on the ticket",
)
async def holder_message_attachment(
    request_uuid: UUID, holder_uuid: UUID, message_uuid: UUID, principal: RightsReader
) -> Response:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        holder = await repo.holder_by_uuid(conn, int(row["request_id"]), str(holder_uuid))
        if not holder:
            raise NotFound("Holder")
        payload, filename, recorded = await service.message_attachment(
            conn, holder=holder, message_uuid=str(message_uuid), actor_id=principal.user_id
        )
    return _attachment_response(payload, filename, recorded)


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/contact",
    response_model=HolderOut,
    summary="Record a mail sent, a chase, or a reply - and optionally send the mail",
)
async def log_contact(
    request_uuid: UUID, holder_uuid: UUID, body: ContactIn, principal: RightsWriter
) -> dict[str, Any]:
    """The trail for a holder reached by email, kept on the request rather than
    in one person's inbox."""
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.log_contact(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            kind=body.kind,
            note=body.note,
            send=body.send,
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.post(
    "/{request_uuid}/tickets",
    response_model=list[HolderOut],
    summary="Issue a ticket to every confirmed holder",
)
async def issue_tickets(
    request_uuid: UUID, body: IssueTicketsIn, principal: RightsWriter
) -> list[dict[str, Any]]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.issue_tickets(
            conn,
            row,
            instruction=body.instruction,
            due_at=body.due_at,
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/return",
    response_model=HolderOut,
    summary="Record what the holder returned",
)
async def return_ticket(
    request_uuid: UUID,
    holder_uuid: UUID,
    principal: RightsWriter,
    summary: Annotated[str, Form(min_length=1, max_length=20_000)],
    #: What the holder says it did: done, partial or failed. Only done counts
    #: as done - a return used to be taken as the work done whatever it said.
    outcome: Annotated[str, Form(description="done, partial or failed")],
    evidence: Annotated[UploadFile | None, File(description="Optional evidence, max 25 MB")] = None,
) -> dict[str, Any]:
    evidence_ref, evidence_hash, evidence_name = await _attachment(evidence)
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.return_ticket(
            conn,
            row,
            holder_uuid=str(holder_uuid),
            summary=summary,
            outcome=outcome,
            evidence_ref=evidence_ref,
            evidence_hash=evidence_hash,
            evidence_name=evidence_name,
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.get(
    "/{request_uuid}/holders/{holder_uuid}/evidence", summary="Download a holder's return evidence"
)
async def holder_evidence(
    request_uuid: UUID, holder_uuid: UUID, principal: RightsReader
) -> Response:
    async with connection() as conn:
        row = await _load(conn, request_uuid, principal)
        holder = await repo.holder_by_uuid(conn, int(row["request_id"]), str(holder_uuid))
    if not holder or not holder.get("return_evidence_ref"):
        raise NotFound("Evidence")
    payload = storage().read(str(holder["return_evidence_ref"]))
    return Response(
        content=payload,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": (
                'attachment; filename="'
                + (
                    _safe_name(holder.get("return_evidence_name"))
                    or f"{row['reference']}-{holder_uuid}-evidence"
                )
                + '"'
            ),
            "X-Recorded-SHA256": str(holder.get("return_evidence_hash") or ""),
            "X-Content-SHA256": file_hash(payload),
        },
    )


@router.post(
    "/{request_uuid}/holders/{holder_uuid}/escalate",
    response_model=HolderOut,
    summary="A holder missed its date - escalate once",
)
async def escalate_ticket(
    request_uuid: UUID, holder_uuid: UUID, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.escalate_ticket(
            conn, row, holder_uuid=str(holder_uuid), role=principal.role, actor_id=principal.user_id
        )


# -------------------------------------------------------------- staff: scope
@router.post(
    "/{request_uuid}/scope/derive",
    response_model=list[ItemOut],
    summary="Every appearance of her in a collected asset",
)
async def derive_scope(request_uuid: UUID, principal: RightsWriter) -> list[dict[str, Any]]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.derive_scope(
            conn, row, role=principal.role, actor_id=principal.user_id
        )


@router.put(
    "/{request_uuid}/scope/{item_uuid}",
    response_model=ItemOut,
    summary="What can go, what must stay, and why",
)
async def decide_item(
    request_uuid: UUID, item_uuid: UUID, body: DecideIn, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await service.decide_item(
            conn,
            row,
            item_uuid=str(item_uuid),
            decision=body.decision,
            basis=body.basis,
            retain_until=body.retain_until,
            holder_uuid=str(body.holder_uuid) if body.holder_uuid else None,
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.post(
    "/{request_uuid}/scope/{item_uuid}/apply",
    response_model=ItemOut,
    summary="Quarantine her appearance, then carry the decision out",
)
async def apply_item(
    request_uuid: UUID, item_uuid: UUID, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        item = await service.apply_item(
            conn, row, item_uuid=str(item_uuid), role=principal.role, actor_id=principal.user_id
        )
        executions = await repo.executions_of(conn, int(row["request_id"]))
        return {**item, "execution": executions.get(int(item["item_id"]), [])}


@router.post(
    "/{request_uuid}/scope/{item_uuid}/execute",
    response_model=ItemOut,
    summary="Try an applied item's stores again now",
)
async def execute_item(
    request_uuid: UUID, item_uuid: UUID, principal: RightsWriter
) -> dict[str, Any]:
    """The daily sweep retries anything waiting or failed; this is the same
    attempt, now - after a holder answers outside the platform, or a failure
    has been fixed."""
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        item = await service.execute_item(
            conn, row, item_uuid=str(item_uuid), role=principal.role, actor_id=principal.user_id
        )
        executions = await repo.executions_of(conn, int(row["request_id"]))
        return {**item, "execution": executions.get(int(item["item_id"]), [])}


@router.post(
    "/{request_uuid}/public-reports/erase",
    response_model=PublicReportsOut,
    summary=(
        "Erase the requester's name and email from the reports they sent through the "
        "public link that an office dismissed"
    ),
)
async def erase_public_reports(request_uuid: UUID, principal: RightsWriter) -> dict[str, Any]:
    """No report is named: they are found again by her proved addresses, so
    nothing a caller sends can reach another person's. The officers' alone;
    the administrator, who may hold a request about the office, is answered
    404, as the register is hidden from them."""
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return await public_reports.erase(
            conn, row, role=principal.role, actor_id=principal.user_id
        )


# ----------------------------------------------------------- staff: closure
@router.post("/{request_uuid}/respond", response_model=RequestOut, summary="Release and close")
async def respond(
    request_uuid: UUID,
    principal: RightsWriter,
    outcome: Annotated[str, Form()],
    response_text: Annotated[str, Form(min_length=1, max_length=20_000)],
    files: Annotated[list[UploadFile], File()] = [],  # noqa: B006 - FastAPI reads the default
) -> dict[str, Any]:
    """Multipart: the outcome and the words, plus any files released with
    them - an extract a holder returned, a corrected document, a letter."""
    stored = [await _stored_file(f) for f in files if f.filename]
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        return _with_clock(
            await service.respond(
                conn,
                row,
                outcome=outcome,
                response_text=response_text,
                role=principal.role,
                actor_id=principal.user_id,
                files=stored,
            )
        )


async def _stored_file(upload: UploadFile) -> dict[str, Any]:
    """A file released with a response, checked and put in storage."""
    payload = await upload.read()
    check_upload(payload, upload.content_type, EVIDENCE)
    name = _safe_name(upload.filename) or "attachment"
    return {
        "ref": storage().save(payload, subdir="responses", suggested_name=name),
        "hash": file_hash(payload),
        "name": name,
        "size": len(payload),
        "content_type": upload.content_type,
    }


@router.get("/{request_uuid}/files/{file_uuid}", summary="A file released with the response")
async def download_response_file(
    request_uuid: UUID, file_uuid: UUID, principal: RightsReader
) -> Response:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        payload, found = await service.download_file(
            conn, row, file_uuid=str(file_uuid), actor_id=principal.user_id, as_subject=False
        )
    return _released(payload, found)


@router.get(
    "/{request_uuid}/attachments/{attachment_uuid}",
    summary="A document the requester sent; every download is audited",
)
async def download_attachment(
    request_uuid: UUID, attachment_uuid: UUID, principal: RightsReader
) -> Response:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        payload, name, recorded = await service.read_attachment(
            conn, row, attachment_uuid=str(attachment_uuid), actor_id=principal.user_id
        )
    return uploads.download(payload, name, recorded)


def _released(payload: bytes, found: dict[str, Any]) -> Response:
    return Response(
        content=payload,
        media_type=str(found.get("content_type") or "application/octet-stream"),
        headers={
            "Content-Disposition": f'attachment; filename="{found["file_name"]}"',
            "X-Recorded-SHA256": str(found["file_hash"]),
            "X-Content-SHA256": file_hash(payload),
            "Cache-Control": "no-store",
        },
    )


@router.post("/{request_uuid}/decide", summary="Decide a grievance")
async def decide_grievance(
    request_uuid: UUID, body: GrievanceDecisionIn, principal: RightsWriter
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        result = await service.decide_grievance(
            conn,
            row,
            upheld=body.upheld,
            remedy_text=body.remedy_text,
            response_text=body.response_text,
            rerun=body.rerun,
            role=principal.role,
            actor_id=principal.user_id,
        )
    rerun = result["rerun"]
    return {
        "request": RequestOut.model_validate(_with_clock(result["request"])).model_dump(),
        "rerun_reference": rerun["reference"] if rerun else None,
        "rerun_uuid": rerun["request_uuid"] if rerun else None,
    }


@router.get("/{request_uuid}/download", summary="The released response file")
async def download_response(request_uuid: UUID, principal: RightsReader) -> Response:
    async with transaction() as conn:
        row = await _load(conn, request_uuid, principal)
        payload, filename, recorded = await service.download(
            conn, row, actor_id=principal.user_id, as_subject=False
        )
    return _file(payload, filename, recorded)


def _file(payload: bytes, filename: str, recorded: str) -> Response:
    return Response(
        content=payload,
        media_type="application/json",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Recorded-SHA256": recorded,
            "X-Content-SHA256": file_hash(payload),
            "Cache-Control": "no-store",
        },
    )


# ---------------------------------------------------------- the principal
@subject_router.get(
    "/requests/offices",
    response_model=MyOfficesOut,
    summary="The offices my requests can go to",
)
async def my_offices(principal: RequireDataSubject) -> dict[str, Any]:
    async with connection() as conn:
        codes = await service.offices_of(conn, principal.user_id)
    return {"offices": [{"code": c, "title": OFFICE_TITLES[c]} for c in codes]}


@subject_router.get("/requests", response_model=list[SubjectRequestOut], summary="My requests")
async def my_requests(principal: RequireDataSubject) -> list[dict[str, Any]]:
    async with connection() as conn:
        rows = await repo.for_subject(conn, principal.user_id)
        return await _subject_views(conn, rows)


@subject_router.post(
    "/requests",
    response_model=SubjectRequestOut,
    status_code=status.HTTP_201_CREATED,
    summary="Make a request, signed in",
)
async def make_request(body: SubjectRequestIn, principal: RequireDataSubject) -> dict[str, Any]:
    """From the dashboard. The session is the verification, so the clock starts
    and the acknowledgement goes out in the same moment.

    `office` `both` makes one request to each office, received together: the
    first is returned, the second under `also`."""
    service.taken(body.request_type)
    to: list[str | None] = list(offices.CODES) if body.office == "both" else [body.office]
    async with transaction() as conn:
        me = await user_repo.by_id(conn, principal.user_id)
        if not me:
            raise NotFound("User")
        rows = [
            await service.create(
                conn,
                request_type=body.request_type,
                channel="portal",
                request_text=body.request_text,
                submitted_contact=str(me.get("email") or me.get("mobile") or ""),
                submitted_name=str(me.get("full_name") or ""),
                subject_user_id=principal.user_id,
                actor_id=principal.user_id,
                verification_method="session",
                about_dpo=body.about_dpo,
                office=office,
            )
            for office in to
        ]
    # New: nothing released and nothing attached yet - the documents follow,
    # one call each, to /me/requests/{uuid}/attachments.
    return {**_subject_view(rows[0]), "also": [_subject_view(r) for r in rows[1:]]}


async def _mine(conn: Any, request_uuid: UUID, user_id: int) -> dict[str, Any]:
    row = await repo.subject_request(conn, str(request_uuid), user_id)
    if not row:
        raise NotFound("Rights request")
    return row


async def _mine_or_raised(conn: Any, request_uuid: UUID, user_id: int) -> dict[str, Any]:
    """My own request, or one I raised as somebody's nominee.

    Section 14 makes the nominee the person who exercises the right, and a
    right to ask without a right to be told the answer is not a right. So the
    request he raised reads to him exactly as it does to her: the state, the
    clock, the response and the files released with it. He was sent all of it
    by message already; what was missing was anywhere to look.

    Not `dispute`, which makes a new request in her name - that is acting, and
    acting keeps its own door: the nominee page and a code to the contact she
    recorded.
    """
    row = await repo.subject_request(conn, str(request_uuid), user_id)
    if row:
        return row
    me = await user_repo.by_id(conn, user_id)
    if me:
        row = await repo.request_as_nominee(
            conn,
            str(request_uuid),
            user_id=user_id,
            mobile_hash=me.get("mobile_hash"),
            email_hash=me.get("email_hash"),
        )
    if not row:
        raise NotFound("Rights request")
    return row


@subject_router.get("/requests/{request_uuid}", response_model=SubjectRequestOut)
async def my_request(request_uuid: UUID, principal: RequireDataSubject) -> dict[str, Any]:
    async with connection() as conn:
        row = await _mine_or_raised(conn, request_uuid, principal.user_id)
        return (await _subject_views(conn, [row]))[0]


@subject_router.get("/requests/{request_uuid}/trail", summary="What was recorded about my request")
async def my_request_trail(
    request_uuid: UUID, principal: RequireDataSubject
) -> list[dict[str, Any]]:
    async with connection() as conn:
        row = await _mine_or_raised(conn, request_uuid, principal.user_id)
        return await _trail(conn, str(row["reference"]), for_subject=True)


@subject_router.get(
    "/requests/{request_uuid}/download", summary="The response, while the window is open"
)
async def my_download(request_uuid: UUID, principal: RequireDataSubject) -> Response:
    async with transaction() as conn:
        row = await _mine_or_raised(conn, request_uuid, principal.user_id)
        payload, filename, recorded = await service.download(
            conn, row, actor_id=principal.user_id, as_subject=True
        )
    return _file(payload, filename, recorded)


@subject_router.get(
    "/requests/{request_uuid}/files/{file_uuid}",
    summary="A file released with the response, while the window is open",
)
async def my_download_file(
    request_uuid: UUID, file_uuid: UUID, principal: RequireDataSubject
) -> Response:
    async with transaction() as conn:
        row = await _mine_or_raised(conn, request_uuid, principal.user_id)
        payload, found = await service.download_file(
            conn, row, file_uuid=str(file_uuid), actor_id=principal.user_id, as_subject=True
        )
    return _released(payload, found)


@subject_router.post(
    "/requests/{request_uuid}/attachments",
    response_model=SubjectRequestOut,
    status_code=status.HTTP_201_CREATED,
    summary="Send a document with my request",
)
async def attach_document(
    request_uuid: UUID,
    principal: RequireDataSubject,
    file: Annotated[UploadFile, File(description="PDF, image, text or Word; max 25 MB")],
) -> dict[str, Any]:
    """One document per call, up to ten on a request, while it is open: a proof
    of who she is, a letter, a screenshot. Kept as it came; never replaced or
    removed. Only her own request - not one a nominee raised for her."""
    # Checked before the file is stored, so a refusal leaves nothing behind.
    async with connection() as conn:
        service.may_attach(
            await _mine(conn, request_uuid, principal.user_id), user_id=principal.user_id
        )
    stored = await uploads.kept(file, subdir="requests", rules=REQUEST_DOCUMENT)
    async with transaction() as conn:
        row = await _mine(conn, request_uuid, principal.user_id)
        await service.add_attachment(
            conn,
            row,
            file_name=stored.file_name,
            storage_ref=stored.storage_ref,
            sha256=stored.sha256,
            size_bytes=stored.size_bytes,
            content_type=stored.content_type,
            actor_id=principal.user_id,
        )
        return (await _subject_views(conn, [await service.reload(conn, row)]))[0]


@subject_router.post(
    "/requests/{request_uuid}/dispute",
    response_model=SubjectRequestOut,
    status_code=status.HTTP_201_CREATED,
    summary="Dispute the response - a grievance under s.13",
)
async def dispute(
    request_uuid: UUID, body: DisputeIn, principal: RequireDataSubject
) -> dict[str, Any]:
    async with transaction() as conn:
        row = await _mine(conn, request_uuid, principal.user_id)
        created = await service.dispute(
            conn,
            row,
            subject_user_id=principal.user_id,
            text=body.text,
            about_dpo=body.about_dpo,
        )
    return _subject_view(created)


@subject_router.get(
    "/nominations", response_model=list[NominationOut], summary="Whom I have nominated"
)
async def my_nominations(principal: RequireDataSubject) -> list[dict[str, Any]]:
    async with connection() as conn:
        return await repo.nominations_of(conn, principal.user_id)


@subject_router.get(
    "/nominee-of",
    response_model=list[NomineeOfOut],
    summary="Who has nominated me",
)
async def nominations_naming_me(principal: RequireDataSubject) -> list[dict[str, Any]]:
    """Nominations where the caller is the nominee.

    A data principal can be somebody else's nominee too, and until this
    existed her account said nothing about it. Matched on the account recorded
    when she accepted, falling back to the contacts the principal wrote down
    for nominations accepted before that was kept.

    Each row carries how far the request she raised has got. Raising a *new*
    one still goes through the nominee page and a code to a recorded contact:
    being signed in here is enough to read what became of her own request, and
    not enough to make another in somebody else's name.
    """
    async with connection() as conn:
        me = await user_repo.by_id(conn, principal.user_id)
        if me is None:
            return []
        rows = await repo.nominations_naming(
            conn,
            user_id=principal.user_id,
            mobile_hash=me.get("mobile_hash"),
            email_hash=me.get("email_hash"),
        )
        out: list[dict[str, Any]] = []
        for row in rows:
            # Which of the caller's contacts the nomination named, decided on
            # the indexes: the values are sealed and differ on every write.
            mine_mobile_idx = me.get("mobile_hash")
            matched = (
                str(row["nominee_mobile"])
                if mine_mobile_idx and row.get("nominee_mobile_hash") == mine_mobile_idx
                else str(row.get("nominee_email") or "")
            )
            out.append({**row, "contact": matched})
        return out


@subject_router.post(
    "/nominations",
    response_model=NominationOut,
    status_code=status.HTTP_201_CREATED,
    summary="Nominate somebody - s.14",
)
async def nominate(body: NominationIn, principal: RequireDataSubject) -> dict[str, Any]:
    async with transaction() as conn:
        return await service.nominate(
            conn,
            principal_user_id=principal.user_id,
            nominee_name=body.nominee_name,
            nominee_mobile=body.nominee_mobile,
            nominee_email=str(body.nominee_email) if body.nominee_email else None,
            rights=body.rights,
        )


@subject_router.delete(
    "/nominations/{nomination_uuid}", response_model=NominationOut, summary="Revoke a nomination"
)
async def revoke_nomination(nomination_uuid: UUID, principal: RequireDataSubject) -> dict[str, Any]:
    async with transaction() as conn:
        return await service.revoke_nomination(
            conn, nomination_uuid=str(nomination_uuid), principal_user_id=principal.user_id
        )


# ------------------------------------------------------ the respondent's side
ticket_router = APIRouter(prefix="/tickets", tags=["tickets"])
# A respondent answers the tickets addressed to them whichever office's request
# it is (open point F-13): every route here is bounded by the holder's own
# account, and reads across both offices within that.

TicketReader = Annotated[Any, Depends(RequireResource("ticket"))]
TicketWriter = Annotated[Any, Depends(RequireResource("ticket", write=True))]


@ticket_router.get("", response_model=list[TicketOut], summary="Tickets addressed to me")
async def my_tickets(principal: TicketReader) -> list[dict[str, Any]]:
    """The portal channel's inbox: the holders of a rights request that are one
    of our own teams answer here, not by email. Scope OWN - only what is
    addressed to this account, and only what the instruction says."""
    async with connection() as conn, across_offices(conn):
        return await service.tickets_for(conn, principal.user_id)


@ticket_router.get(
    "/{holder_uuid}",
    response_model=TicketDetailOut,
    summary="One ticket, with its brief and thread",
)
async def my_ticket(holder_uuid: UUID, principal: TicketReader) -> dict[str, Any]:
    """Reading it marks the office's messages read."""
    async with transaction() as conn, across_offices(conn):
        return await service.ticket_detail_for(conn, principal.user_id, str(holder_uuid))


@ticket_router.post(
    "/{holder_uuid}/messages",
    response_model=TicketDetailOut,
    summary="Write to the Privacy Office on my ticket, with a file if it helps",
)
async def message_office(
    holder_uuid: UUID,
    principal: TicketWriter,
    body: Annotated[str, Form(min_length=1, max_length=20_000)],
    evidence: Annotated[UploadFile | None, File(description="Optional file, max 25 MB")] = None,
) -> dict[str, Any]:
    """Kept on the thread, and every DPO is told."""
    evidence_ref, evidence_hash, evidence_name = await _attachment(evidence)
    async with transaction() as conn, across_offices(conn):
        return await service.post_holder_message(
            conn,
            user_id=principal.user_id,
            holder_uuid=str(holder_uuid),
            body=body,
            evidence_ref=evidence_ref,
            evidence_hash=evidence_hash,
            evidence_name=evidence_name,
        )


@ticket_router.get(
    "/{holder_uuid}/messages/{message_uuid}/evidence",
    summary="Download a file attached to a message on my ticket",
)
async def my_message_attachment(
    holder_uuid: UUID, message_uuid: UUID, principal: TicketReader
) -> Response:
    async with transaction() as conn, across_offices(conn):
        holder = await repo.ticket_for_user(conn, principal.user_id, str(holder_uuid))
        if not holder:
            raise NotFound("Ticket")
        payload, filename, recorded = await service.message_attachment(
            conn, holder=holder, message_uuid=str(message_uuid), actor_id=principal.user_id
        )
    return _attachment_response(payload, filename, recorded)


@ticket_router.post(
    "/{holder_uuid}/answer-by",
    response_model=TicketOut,
    summary="Change the date my answer is due, with the reason",
)
async def change_my_ticket_date(
    holder_uuid: UUID, body: TicketDateIn, principal: TicketWriter
) -> dict[str, Any]:
    """While the ticket waits on me. The Privacy Office is told, and the
    reason is on the thread and the trail."""
    async with transaction() as conn, across_offices(conn):
        return await service.change_own_ticket_date(
            conn,
            user_id=principal.user_id,
            holder_uuid=str(holder_uuid),
            due_at=body.due_at,
            reason=body.reason,
        )


@ticket_router.post(
    "/{holder_uuid}/return",
    response_model=TicketOut,
    summary="Return a ticket addressed to me",
)
async def return_my_ticket(
    holder_uuid: UUID,
    principal: TicketWriter,
    summary: Annotated[str, Form(min_length=1, max_length=20_000)],
    #: What the holder says it did: done, partial or failed. Only done counts
    #: as done - a return used to be taken as the work done whatever it said.
    outcome: Annotated[str, Form(description="done, partial or failed")],
    evidence: Annotated[UploadFile | None, File(description="Optional evidence, max 25 MB")] = None,
) -> dict[str, Any]:
    evidence_ref, evidence_hash, evidence_name = await _attachment(evidence)
    async with transaction() as conn, across_offices(conn):
        return await service.return_own_ticket(
            conn,
            user_id=principal.user_id,
            holder_uuid=str(holder_uuid),
            summary=summary,
            outcome=outcome,
            evidence_ref=evidence_ref,
            evidence_hash=evidence_hash,
            evidence_name=evidence_name,
        )
