"""rights_request, rights_request_holder, rights_request_item, nomination.

SQL only. What a request *means* - who may move it, what a holder is asked to
do, whether an asset with three people in it may be deleted - is decided in
`cmp.domain.rights`. This module reads and writes rows.

Scope is compiled into the WHERE clause, as everywhere else. The DPO sees every
request. The administrator sees only grievances about the DPO, which are the
ones the DPO must not review. Nobody else sees any, and a data principal reaches
her own through the `for_subject` queries, which take her id and no other
identifier.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from psycopg.types.json import Jsonb

from cmp.core.offices import OFFICE_ID, OFFICE_ID_NAMED
from cmp.core.pagination import PageRequest, build_page
from cmp.core.permissions import Role
from cmp.db.pool import across_offices
from cmp.db.sql import Conn, Row, fetch_all, fetch_one, fetch_val, keyset_clause
from cmp.infrastructure.dkms import seal, unseal_value
from cmp.infrastructure.dkms.blind import index_of, ngrams_of, search_ngrams

LIST_SORTS = ("received_at", "due_at")

# ------------------------------------------------------------------ requests
#: Tickets on a request a team has written on and the office has not read.
_UNREAD_THREADS = """(SELECT count(*) FROM rights_request_holder h
    WHERE h.request_id = r.request_id
      AND EXISTS (SELECT 1 FROM rights_ticket_message m
                   WHERE m.holder_id = h.holder_id AND m.author_side = 'holder'
                     AND m.created_at > coalesce(h.office_read_at, 'epoch'::timestamptz)))"""

_SELECT = """
  r.request_id, r.request_uuid, r.reference, r.request_type, r.original_type,
  r.status, r.outcome, r.channel, r.submitted_name, r.submitted_contact,
  r.request_text, r.received_at, r.due_at, r.acknowledged_at,
  r.verification_method, r.verification_status, r.verified_at, r.verification_note,
  r.classified_at, r.refusal_reason, r.intent_confirmed_at,
  r.linked_request_id, r.nomination_id, r.trigger_event, r.trigger_evidence_ref,
  r.trigger_evidence_hash, r.trigger_evidenced_at,
  r.about_dpo, r.reviewer_user_id, r.escalated_at, r.grievance_upheld, r.remedy_text,
  r.response_text, r.response_file_ref, r.response_file_hash, r.responded_at,
  r.download_expires_at, r.closed_at, r.created_at, r.updated_at,
  r.subject_user_id,
  -- The office that answers it, or none: the shared intake (ADR 0032, 0055).
  (SELECT o.office_code FROM office o WHERE o.office_id = r.office_id) AS office_code,
  r.claimed_at, r.transferred_at, r.transfer_reason, r.office_id, r.holders_derived_at,
  (SELECT o.office_code FROM office o WHERE o.office_id = r.transferred_from_office_id)
    AS transferred_from,
  r.consent_id, c.consent_uuid, c.affirmative_action_at AS consent_at,
  (c.is_withdrawal AND NOT EXISTS (
     SELECT 1 FROM consent_purpose_grant wg WHERE wg.consent_id = c.consent_id AND wg.granted))
    AS consent_withdrawn,
  cn.notice_code AS consent_notice_code,
  cn.version AS consent_notice_version, cp.project_name AS consent_project,
  cp.project_uuid AS consent_project_uuid,
  (SELECT array_remove(array_agg(pu.name ORDER BY pu.name), NULL)
     FROM consent_purpose_grant g JOIN purpose pu ON pu.purpose_id = g.purpose_id
    WHERE g.consent_id = r.consent_id AND g.granted) AS consent_purposes,
  s.uuid AS subject_uuid, s.full_name AS subject_name, s.email AS subject_email,
  s.mobile AS subject_mobile,
  lr.request_uuid AS linked_request_uuid, lr.reference AS linked_reference,
  lr.request_type AS linked_request_type,
  rv.uuid AS reviewer_uuid, rv.full_name AS reviewer_name,
  vb.full_name AS verified_by_name,
  n.nomination_uuid, n.nominee_name, coalesce(n.nominee_mobile, n.nominee_email) AS nominee_contact,
  n.nominee_mobile, n.nominee_email,
  (SELECT count(*) FROM rights_request_holder h WHERE h.request_id = r.request_id)
    AS holder_count,
  (SELECT count(*) FROM rights_request_holder h
    WHERE h.request_id = r.request_id AND h.confirmed_at IS NOT NULL) AS holders_confirmed,
  (SELECT count(*) FROM rights_request_holder h
    WHERE h.request_id = r.request_id AND h.ticket_status <> 'pending') AS tickets_issued,
  (SELECT count(*) FROM rights_request_holder h
    WHERE h.request_id = r.request_id AND h.ticket_status IN ('issued', 'escalated'))
    AS tickets_outstanding,
  (SELECT count(*) FROM rights_request_holder h
    WHERE h.request_id = r.request_id AND h.ticket_status = 'issued') AS tickets_unescalated,
  (SELECT count(*) FROM rights_request_holder h
    WHERE h.request_id = r.request_id AND h.ticket_status = 'returned') AS tickets_returned,
  (SELECT count(*) FROM rights_request_holder h
    WHERE h.request_id = r.request_id AND h.ticket_status = 'returned'
      AND h.accepted_at IS NULL) AS tickets_to_review,
  (SELECT count(*) FROM rights_request_holder h
    WHERE h.request_id = r.request_id AND h.ticket_status = 'pending'
      AND h.confirmed_at IS NOT NULL) AS holders_unsent,
  (SELECT count(*) FROM rights_request_item i WHERE i.request_id = r.request_id) AS item_count,
  (SELECT count(*) FROM rights_request_item i
    WHERE i.request_id = r.request_id AND i.decision IS NULL) AS items_undecided,
  (SELECT count(*) FROM rights_request_holder h
    WHERE h.request_id = r.request_id
      AND EXISTS (SELECT 1 FROM rights_ticket_message m
                   WHERE m.holder_id = h.holder_id AND m.author_side = 'holder'
                     AND m.created_at > coalesce(h.office_read_at, 'epoch'::timestamptz)))
    AS threads_unread
"""

_FROM = """
  FROM rights_request r
  LEFT JOIN auth_user s       ON s.id = r.subject_user_id
  LEFT JOIN rights_request lr ON lr.request_id = r.linked_request_id
  LEFT JOIN auth_user rv      ON rv.id = r.reviewer_user_id
  LEFT JOIN auth_user vb      ON vb.id = r.verified_by
  LEFT JOIN nomination n      ON n.nomination_id = r.nomination_id
  LEFT JOIN consent_artefact c ON c.consent_id = r.consent_id
  LEFT JOIN notice cn         ON cn.notice_id = c.notice_id
  LEFT JOIN project cp        ON cp.project_id = cn.project_id
"""


def scope_predicate(role: Role | str, user_id: int) -> tuple[str, list[Any]]:
    """Which requests this caller may see, as SQL.

    Each office's officer - the DPO, the Legal PoC - its office's requests and
    the shared intake, which both see until one claims it (ADR 0032, 0055).
    The administrator: only grievances about an office, where they stand in as
    the independent reviewer. Anyone else: none - and "none" is a predicate
    that selects nothing, not a check after the fact.
    """
    try:
        r = Role(role)
    except ValueError:
        return "FALSE", []
    if r in (Role.DPO, Role.LEGAL):
        return "(r.office_id IS NULL OR cmp_office_visible(r.office_id))", []
    if r is Role.ADMIN:
        return "r.about_dpo", []
    return "FALSE", []


async def create(
    conn: Conn,
    *,
    request_type: str,
    channel: str,
    subject_user_id: int | None,
    submitted_name: str | None,
    submitted_contact: str,
    request_text: str,
    due_at: datetime,
    created_by: int | None,
    verification_method: str | None = None,
    verification_status: str = "pending",
    verified_by: int | None = None,
    verification_note: str | None = None,
    linked_request_id: int | None = None,
    nomination_id: int | None = None,
    trigger_event: str | None = None,
    trigger_evidence_ref: str | None = None,
    trigger_evidence_hash: str | None = None,
    about_dpo: bool = False,
    consent_id: int | None = None,
    office: str | None,
) -> Row:
    """Insert a request. The reference is minted here and never reused.

    `office` is the office that answers it; None leaves it in the shared
    intake (ADR 0032)."""
    # The contact is sealed like everything else, with its blind index beside
    # it for the lookups that verify a request through it. A caller copying the
    # contact off another row hands in ciphertext; the index has to come from
    # the plaintext, so that case opens it first.
    contact_plain = (
        await unseal_value("rights_request", "submitted_contact", submitted_contact)
        if submitted_contact.startswith("SE::")
        else submitted_contact
    )
    sealed = await seal(
        "rights_request",
        {
            "submitted_name": submitted_name,
            "submitted_contact": contact_plain,
            "request_text": request_text,
            "verification_note": verification_note,
        },
    )
    row = await fetch_one(
        conn,
        """
        INSERT INTO rights_request
          (reference, request_type, channel, subject_user_id, submitted_name,
           submitted_contact, request_text, due_at, created_by,
           verification_method, verification_status, verified_at, verified_by,
           verification_note, linked_request_id, nomination_id, trigger_event,
           trigger_evidence_ref, trigger_evidence_hash, about_dpo, consent_id,
           submitted_contact_hash, submitted_name_ngrams, office_id)
        VALUES
          ('RR-' || to_char(now(), 'YYYY') || '-'
             || lpad(nextval('rights_request_ref_seq')::text, 6, '0'),
           %(request_type)s::rights_request_type, %(channel)s::rights_request_channel,
           %(subject_user_id)s, %(submitted_name)s, %(submitted_contact)s,
           %(request_text)s, %(due_at)s, %(created_by)s,
           %(verification_method)s::rights_verification_method,
           %(verification_status)s::rights_verification_status,
           CASE WHEN %(verification_status)s = 'verified' THEN now() END,
           %(verified_by)s, %(verification_note)s, %(linked_request_id)s,
           %(nomination_id)s, %(trigger_event)s::rights_trigger_event,
           %(trigger_evidence_ref)s, %(trigger_evidence_hash)s, %(about_dpo)s,
           %(consent_id)s, %(submitted_contact_hash)s, %(submitted_name_ngrams)s,
           """
        + OFFICE_ID_NAMED
        + """)
        RETURNING request_id, request_uuid, reference, received_at, due_at
        """,
        {
            "request_type": request_type,
            "channel": channel,
            "subject_user_id": subject_user_id,
            "submitted_name": sealed["submitted_name"],
            "submitted_contact": sealed["submitted_contact"],
            "submitted_contact_hash": index_of("contact", contact_plain),
            # The name as typed on the form, in hashed runs, so the office can
            # find a request by part of it before it is matched to an account.
            "submitted_name_ngrams": ngrams_of(submitted_name),
            "request_text": sealed["request_text"],
            "due_at": due_at,
            "created_by": created_by,
            "verification_method": verification_method,
            "verification_status": verification_status,
            "verified_by": verified_by,
            "verification_note": sealed["verification_note"],
            "linked_request_id": linked_request_id,
            "nomination_id": nomination_id,
            "trigger_event": trigger_event,
            "trigger_evidence_ref": trigger_evidence_ref,
            "trigger_evidence_hash": trigger_evidence_hash,
            "about_dpo": about_dpo,
            "consent_id": consent_id,
            "office": office,
        },
    )
    assert row is not None
    return row


async def consent_chain_ids(conn: Conn, consent_id: int) -> list[int]:
    """The consent she named, with every grant and withdrawal in the same
    chain - the same person, the same notice. An asset collected under the
    original grant still points at that grant after she withdraws, so a
    request confined to "this consent" has to reach the whole chain."""
    rows = await fetch_all(
        conn,
        """
        SELECT ca.consent_id
        FROM consent_artefact ca
        JOIN consent_artefact named ON named.consent_id = %s
        WHERE ca.auth_user_id = named.auth_user_id AND ca.notice_id = named.notice_id
        """,
        (consent_id,),
    )
    return [int(r["consent_id"]) for r in rows]


#: Columns the service may set after creation. Anything else is a programming
#: error, and the check turns it into an exception rather than a SQL string
#: that quietly does nothing.
_MUTABLE = frozenset(
    {
        # Set once, when a grievance about the DPO is escalated.
        "about_dpo",
        "request_type",
        "original_type",
        "status",
        "outcome",
        "subject_user_id",
        "acknowledged_at",
        "verification_method",
        "verification_status",
        "verified_at",
        "verified_by",
        "verification_note",
        "classified_at",
        "classified_by",
        "refusal_reason",
        "intent_confirmed_at",
        "trigger_evidenced_at",
        "reviewer_user_id",
        "escalated_at",
        "grievance_upheld",
        "remedy_text",
        "response_text",
        "response_file_ref",
        "response_file_hash",
        "responded_at",
        "responded_by",
        "download_expires_at",
        "closed_at",
        # When the records were last read for who holds her data (0069).
        "holders_derived_at",
    }
)

#: Columns whose values are PostgreSQL enums and need the cast.
_CASTS = {
    "request_type": "rights_request_type",
    "original_type": "rights_request_type",
    "status": "rights_request_status",
    "outcome": "rights_request_outcome",
    "verification_method": "rights_verification_method",
    "verification_status": "rights_verification_status",
}


async def update(conn: Conn, request_id: int, **cols: Any) -> None:
    unknown = set(cols) - _MUTABLE
    if unknown:
        raise ValueError(f"not a mutable rights_request column: {sorted(unknown)}")
    if not cols:
        return
    # Every write of a request's text columns comes through here, so this is
    # the one place they are sealed. Columns not in the field map pass through.
    cols = await seal("rights_request", cols)
    assignments = ", ".join(
        f"{name} = %({name})s::{_CASTS[name]}" if name in _CASTS else f"{name} = %({name})s"
        for name in cols
    )
    await conn.execute(
        f"UPDATE rights_request SET {assignments}, updated_at = now() "
        "WHERE request_id = %(request_id)s",
        {**cols, "request_id": request_id},
    )


async def by_uuid(conn: Conn, request_uuid: str, *, role: Role | str, user_id: int) -> Row | None:
    pred, params = scope_predicate(role, user_id)
    return await fetch_one(
        conn,
        f"SELECT {_SELECT}{_FROM} WHERE r.request_uuid = %s AND {pred}",
        [request_uuid, *params],
    )


async def by_id(conn: Conn, request_id: int) -> Row | None:
    return await fetch_one(conn, f"SELECT {_SELECT}{_FROM} WHERE r.request_id = %s", (request_id,))


async def linked_from(conn: Conn, request_id: int) -> list[Row]:
    """The requests that point at this one: the grievance that disputes it, or
    the re-run a grievance ordered. Unscoped on purpose - a reference and a
    status say that something followed, and the lookup of that something is
    scoped where it is opened."""
    return await fetch_all(
        conn,
        """
        SELECT request_uuid, reference, request_type, status, outcome, received_at, closed_at
        FROM rights_request WHERE linked_request_id = %s ORDER BY received_at
        """,
        (request_id,),
    )


async def by_reference(conn: Conn, reference: str) -> Row | None:
    """Unscoped: the public verification step identifies a request by the
    reference she was given, before there is anybody to scope to."""
    return await fetch_one(conn, f"SELECT {_SELECT}{_FROM} WHERE r.reference = %s", (reference,))


async def for_subject(conn: Conn, subject_user_id: int) -> list[Row]:
    """Her own requests. Takes her id and nothing else."""
    return await fetch_all(
        conn,
        f"SELECT {_SELECT}{_FROM} WHERE r.subject_user_id = %s ORDER BY r.received_at DESC",
        (subject_user_id,),
    )


async def adopt_by_contact(conn: Conn, *, user_id: int, contact: str) -> list[Row]:
    """Join to this account every request with no account behind it that was
    made with this contact (2026-12-07). The caller has just had a code back
    from the contact, so the requests are hers. Compared on the blind index,
    the same one the request was written with; the sealed column is never
    read. Across both offices: her requests are hers on both tracks."""
    digest = index_of("contact", contact)
    if digest is None:
        return []
    async with across_offices(conn):
        return await fetch_all(
            conn,
            """
            UPDATE rights_request SET subject_user_id = %s
            WHERE subject_user_id IS NULL AND submitted_contact_hash = %s
            RETURNING request_id, reference, subject_user_id
            """,
            (user_id, digest),
        )


async def subject_request(conn: Conn, request_uuid: str, subject_user_id: int) -> Row | None:
    return await fetch_one(
        conn,
        f"SELECT {_SELECT}{_FROM} WHERE r.request_uuid = %s AND r.subject_user_id = %s",
        (request_uuid, subject_user_id),
    )


async def list_requests(
    conn: Conn,
    req: PageRequest,
    *,
    role: Role | str,
    user_id: int,
    request_type: str | None = None,
    status: str | None = None,
    overdue: bool = False,
    q: str | None = None,
    unread: bool = False,
    due_soon: bool = False,
    intake: bool = False,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    date_field: str = "received",
) -> tuple[list[Row], str | None, int]:
    pred, sparams = scope_predicate(role, user_id)
    where = [pred]
    params: list[Any] = [*sparams]
    # A period, as Analytics counts it (2026-11-30): received, or closed.
    column = {"received": "r.received_at", "closed": "r.closed_at"}[date_field]
    if date_from is not None:
        where.append(f"{column} >= %s")
        params.append(date_from)
    if date_to is not None:
        where.append(f"{column} < %s")
        params.append(date_to)

    if request_type:
        where.append("r.request_type = %s::rights_request_type")
        params.append(request_type)
    if status:
        where.append("r.status = %s::rights_request_status")
        params.append(status)
    if overdue:
        where.append("r.status <> 'closed' AND r.due_at < now()")
    if due_soon:
        # The same window `counts()` reports as requests_due_7d, so the
        # dashboard's number and the list it opens agree.
        where.append(
            "r.status <> 'closed' AND r.due_at BETWEEN now() AND now() + interval '7 days'"
        )
    if intake:
        # Open and in no office's queue yet: the dashboard's
        # requests_in_intake (0055).
        where.append("r.status <> 'closed' AND r.office_id IS NULL")
    if unread:
        # A team has written on a ticket and the office has not read it.
        where.append(f"r.status <> 'closed' AND {_UNREAD_THREADS} > 0")
    if q:
        # A reference matches as it always did. A contact matches whole,
        # through its hash - the request's own, or the account's. A name
        # matches by part of it, through the hashed runs: the name typed on
        # the form, and the name on the account it was matched to.
        q = q.strip()
        email_hash, mobile_hash = (
            (index_of("email", q), None) if "@" in q else (None, index_of("mobile", q))
        )
        clauses = [
            "r.reference ILIKE %s",
            "r.submitted_contact_hash = %s",
            "s.email_hash = %s",
            "s.mobile_hash = %s",
        ]
        params.extend([f"%{q}%", index_of("contact", q), email_hash, mobile_hash])
        runs = search_ngrams(q)
        if runs:
            clauses += ["r.submitted_name_ngrams @> %s", "s.full_name_ngrams @> %s"]
            params.extend([runs, runs])
        where.append("(" + " OR ".join(clauses) + ")")

    clause = " AND ".join(where)
    keyset, kparams = keyset_clause(req, alias="r", id_column="request_id")
    rows = await fetch_all(
        conn,
        f"SELECT r.request_id AS _row_id, {_SELECT}{_FROM} WHERE {clause}{keyset}",
        [*params, *kparams],
    )
    total = await fetch_one(conn, f"SELECT count(*) AS n {_FROM} WHERE {clause}", params)
    items, cursor = build_page(rows, req)
    return items, cursor, int((total or {}).get("n", 0))


# ------------------------------------------------------------ response files
_FILE_SELECT = """
  f.file_id, f.file_uuid, f.request_id, f.file_ref, f.file_hash, f.file_name,
  f.size_bytes, f.content_type, f.created_at
  FROM rights_response_file f
"""


async def add_response_file(
    conn: Conn,
    request_id: int,
    *,
    file_ref: str,
    file_hash: str,
    file_name: str,
    size_bytes: int,
    content_type: str | None,
    uploaded_by: int | None,
) -> Row:
    """A file released with the response. Kept with the request; never edited."""
    file_name = (await seal("rights_response_file", {"file_name": file_name}))["file_name"]
    row = await fetch_one(
        conn,
        """INSERT INTO rights_response_file
             (request_id, file_ref, file_hash, file_name, size_bytes, content_type, uploaded_by)
           VALUES (%s, %s, %s, %s, %s, %s, %s)
           RETURNING file_id, file_uuid, request_id, file_ref, file_hash, file_name,
                     size_bytes, content_type, created_at""",
        (request_id, file_ref, file_hash, file_name, size_bytes, content_type, uploaded_by),
    )
    assert row is not None
    return row


async def response_files_of(conn: Conn, request_id: int) -> list[Row]:
    return await fetch_all(
        conn,
        f"SELECT {_FILE_SELECT} WHERE f.request_id = %s ORDER BY f.file_id",
        (request_id,),
    )


async def response_file_by_uuid(conn: Conn, request_id: int, file_uuid: str) -> Row | None:
    return await fetch_one(
        conn,
        f"SELECT {_FILE_SELECT} WHERE f.request_id = %s AND f.file_uuid = %s",
        (request_id, file_uuid),
    )


# ------------------------------------------- files from the requester (0043)
_ATTACHMENT_SELECT = """
  a.attachment_uuid, a.request_id, a.file_name, a.storage_ref, a.sha256, a.size_bytes,
  a.content_type, a.added_at
  FROM rights_request_attachment a
"""


async def add_attachment(
    conn: Conn,
    request_id: int,
    *,
    file_name: str,
    storage_ref: str,
    sha256: str,
    size_bytes: int,
    content_type: str,
    added_by: int,
) -> Row:
    """A document the requester sent with the request. Kept; never edited."""
    file_name = (await seal("rights_request_attachment", {"file_name": file_name}))["file_name"]
    row = await fetch_one(
        conn,
        """INSERT INTO rights_request_attachment
             (request_id, file_name, storage_ref, sha256, size_bytes, content_type, added_by)
           VALUES (%s, %s, %s, %s, %s, %s, %s)
           RETURNING attachment_uuid""",
        (request_id, file_name, storage_ref, sha256, size_bytes, content_type, added_by),
    )
    assert row is not None
    return row


async def attachments_of(conn: Conn, request_id: int) -> list[Row]:
    return await fetch_all(
        conn,
        f"SELECT {_ATTACHMENT_SELECT} WHERE a.request_id = %s ORDER BY a.attachment_id",
        (request_id,),
    )


async def attachment_by_uuid(conn: Conn, request_id: int, attachment_uuid: str) -> Row | None:
    return await fetch_one(
        conn,
        f"SELECT {_ATTACHMENT_SELECT} WHERE a.request_id = %s AND a.attachment_uuid = %s",
        (request_id, attachment_uuid),
    )


async def lock(conn: Conn, request_id: int) -> None:
    """Hold the request until the transaction ends, so two writes that count
    what it has cannot both pass the count."""
    await fetch_one(
        conn, "SELECT 1 FROM rights_request WHERE request_id = %s FOR UPDATE", (request_id,)
    )


async def attachment_count(conn: Conn, request_id: int) -> int:
    n = await fetch_val(
        conn,
        "SELECT count(*) FROM rights_request_attachment WHERE request_id = %s",
        (request_id,),
    )
    return int(n or 0)


# ------------------------------------------------------------------- holders
_HOLDER_SELECT = """
  h.holder_id, h.holder_uuid, h.request_id, h.label, h.derived_from, h.evidence,
  h.confirmed_at, h.ticket_status, h.instruction, h.responder_name, h.responder_contact,
  h.issued_at, h.due_at, h.escalated_at, h.returned_at, h.return_summary, h.return_outcome,
  h.return_evidence_ref, h.return_evidence_hash, h.created_at,
  h.processor_id, pr.processor_uuid, pr.legal_name AS processor_name, pr.is_in_house,
  h.project_id, hp.project_uuid, hp.project_name, (hp.category_id IS NOT NULL) AS is_activity,
  cb.full_name AS confirmed_by_name,
  h.respondent_id, rs.respondent_uuid, h.responder_user_id, h.channel, h.contact_log,
  ru.uuid AS responder_user_uuid, ru.full_name AS responder_user_name,
  ru.email AS responder_user_email,
  h.brief, h.office_read_at, h.holder_read_at, h.holder_read_at AS seen_at,
  h.return_evidence_name, h.last_reminded_at, h.reminders_sent,
  h.sent_back_at, h.sent_back_reason, h.sent_back_count,
  h.accepted_at, ab.full_name AS accepted_by_name,
  h.link_token_sealed, h.link_issued_at,
  (SELECT CASE WHEN a.ended_at IS NOT NULL THEN 'ended'
               WHEN tu.status = 'active' THEN 'active' ELSE 'pending' END
     FROM breach_temporary_access a JOIN auth_user tu ON tu.id = a.user_id
    WHERE a.holder_id = h.holder_id AND a.user_id = h.responder_user_id
    ORDER BY a.access_id DESC LIMIT 1) AS temporary_access,
  (SELECT rr.status::text FROM rights_request rr WHERE rr.request_id = h.request_id)
    AS request_status,
  (SELECT max(m.created_at) FROM rights_ticket_message m WHERE m.holder_id = h.holder_id)
    AS last_activity_at,
  (SELECT count(*) FROM rights_ticket_message m WHERE m.holder_id = h.holder_id)
    AS message_count,
  (SELECT count(*) FROM rights_ticket_message m
    WHERE m.holder_id = h.holder_id AND m.author_side = 'holder'
      AND m.created_at > coalesce(h.office_read_at, 'epoch'::timestamptz))
    AS unread_for_office,
  (SELECT count(*) FROM rights_ticket_message m
    WHERE m.holder_id = h.holder_id AND m.author_side IN ('office', 'system')
      AND m.created_at > coalesce(h.holder_read_at, 'epoch'::timestamptz))
    AS unread_for_holder
  FROM rights_request_holder h
  LEFT JOIN processor pr ON pr.processor_id = h.processor_id
  LEFT JOIN project hp ON hp.project_id = h.project_id
  LEFT JOIN auth_user cb ON cb.id = h.confirmed_by
  LEFT JOIN processor_respondent rs ON rs.respondent_id = h.respondent_id
  LEFT JOIN auth_user ru ON ru.id = h.responder_user_id
  LEFT JOIN auth_user ab ON ab.id = h.accepted_by
"""


async def holders_of(conn: Conn, request_id: int) -> list[Row]:
    return await fetch_all(
        conn,
        f"SELECT {_HOLDER_SELECT} WHERE h.request_id = %s ORDER BY h.created_at, h.holder_id",
        (request_id,),
    )


async def holder_by_uuid(conn: Conn, request_id: int, holder_uuid: str) -> Row | None:
    return await fetch_one(
        conn,
        f"SELECT {_HOLDER_SELECT} WHERE h.request_id = %s AND h.holder_uuid = %s",
        (request_id, holder_uuid),
    )


async def add_holder(
    conn: Conn,
    request_id: int,
    *,
    processor_id: int | None,
    label: str,
    derived_from: str,
    evidence: dict[str, Any],
    responder_name: str | None = None,
    responder_contact: str | None = None,
    respondent_id: int | None = None,
    responder_user_id: int | None = None,
    channel: str = "email",
    project_id: int | None = None,
) -> Row:
    """One row per processor per request, and one per project or activity
    whose owner is asked (0069). Deriving twice refreshes the evidence rather
    than adding a second holder."""
    sealed = await seal(
        "rights_request_holder",
        {"responder_name": responder_name, "responder_contact": responder_contact},
    )
    # One of the two partial indexes, by what the row stands for.
    one_per = "project_id" if project_id is not None else "processor_id"
    row = await fetch_one(
        conn,
        f"""
        INSERT INTO rights_request_holder
          (request_id, processor_id, project_id, label, derived_from, evidence,
           responder_name, responder_contact, respondent_id, responder_user_id, channel)
        VALUES (%s, %s, %s, %s, %s::rights_holder_source, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (request_id, {one_per}) WHERE {one_per} IS NOT NULL
        DO UPDATE SET evidence = EXCLUDED.evidence
        RETURNING holder_id, holder_uuid, (xmax = 0) AS inserted
        """,
        (
            request_id,
            processor_id,
            project_id,
            label,
            derived_from,
            Jsonb(evidence),
            sealed["responder_name"],
            sealed["responder_contact"],
            respondent_id,
            responder_user_id,
            channel,
        ),
    )
    assert row is not None
    return row


_HOLDER_MUTABLE = frozenset(
    {
        "confirmed_at",
        "confirmed_by",
        "accepted_at",
        "accepted_by",
        "link_token",
        "link_token_sealed",
        "link_issued_at",
        "ticket_status",
        "instruction",
        "responder_name",
        "responder_contact",
        "issued_at",
        "due_at",
        "escalated_at",
        "returned_at",
        "return_summary",
        "return_outcome",
        "return_evidence_ref",
        "return_evidence_hash",
        "respondent_id",
        "responder_user_id",
        "channel",
        "brief",
        "office_read_at",
        "holder_read_at",
        "return_evidence_name",
        "last_reminded_at",
        "reminders_sent",
        "sent_back_at",
        "sent_back_reason",
        "sent_back_count",
    }
)


async def mark_thread_read(conn: Conn, holder_id: int, *, side: str) -> None:
    """One side has seen the thread up to now."""
    column = "office_read_at" if side == "office" else "holder_read_at"
    # clock_timestamp(), not now(): now() is frozen for the transaction, and a
    # read stamped in the same transaction as the message it follows would tie
    # with it and count it as unread forever - or read before it was written.
    await conn.execute(
        f"UPDATE rights_request_holder SET {column} = clock_timestamp() WHERE holder_id = %s",
        (holder_id,),
    )


# ------------------------------------------------------------ the thread

_MESSAGE_SELECT = """
  m.message_id, m.message_uuid, m.holder_id, m.author_user_id, m.author_side, m.kind,
  m.body, m.evidence_ref, m.evidence_hash, m.evidence_name, m.created_at,
  a.full_name AS author_name
  FROM rights_ticket_message m
  LEFT JOIN auth_user a ON a.id = m.author_user_id
"""


async def messages_of(conn: Conn, holder_id: int) -> list[Row]:
    return await fetch_all(
        conn,
        f"SELECT {_MESSAGE_SELECT} WHERE m.holder_id = %s ORDER BY m.message_id",
        (holder_id,),
    )


async def message_by_uuid(conn: Conn, holder_id: int, message_uuid: str) -> Row | None:
    return await fetch_one(
        conn,
        f"SELECT {_MESSAGE_SELECT} WHERE m.holder_id = %s AND m.message_uuid = %s",
        (holder_id, message_uuid),
    )


async def add_message(
    conn: Conn,
    holder_id: int,
    *,
    side: str,
    kind: str,
    body: str,
    author_user_id: int | None = None,
    evidence_ref: str | None = None,
    evidence_hash: str | None = None,
    evidence_name: str | None = None,
) -> Row:
    """One more message on the thread. Append-only at the trigger level."""
    sealed = await seal("rights_ticket_message", {"body": body, "evidence_name": evidence_name})
    row = await fetch_one(
        conn,
        """INSERT INTO rights_ticket_message
             (holder_id, author_user_id, author_side, kind, body, evidence_ref, evidence_hash,
              evidence_name, created_at)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, clock_timestamp())
           RETURNING message_id, message_uuid""",
        (
            holder_id,
            author_user_id,
            side,
            kind,
            sealed["body"],
            evidence_ref,
            evidence_hash,
            sealed["evidence_name"],
        ),
    )
    assert row is not None
    return row


async def holders_overdue(conn: Conn, *, limit: int = 25) -> list[Row]:
    """Open tickets past their date on open requests: what the office must
    chase or escalate, soonest-due first."""
    return await fetch_all(
        conn,
        """SELECT r.request_uuid, r.reference, s.full_name AS subject_name,
                  h.holder_uuid, h.label, h.ticket_status, h.due_at, h.escalated_at,
                  h.last_reminded_at, h.reminders_sent, h.channel
           FROM rights_request_holder h
           JOIN rights_request r ON r.request_id = h.request_id
           LEFT JOIN auth_user s ON s.id = r.subject_user_id
           WHERE r.status <> 'closed'
             AND (r.office_id IS NULL OR cmp_office_visible(r.office_id))
             AND h.ticket_status IN ('issued', 'escalated')
             AND h.due_at IS NOT NULL AND h.due_at < now()
           ORDER BY h.due_at, h.holder_id
           LIMIT %s""",
        (limit,),
    )


async def open_tickets_with_dates(conn: Conn) -> list[Row]:
    """Every open ticket that has a date, with its request: the daily pass
    decides which of them is reminded today."""
    return await fetch_all(
        conn,
        f"""SELECT {_TICKET_SELECT}
             WHERE r.status <> 'closed'
               AND h.ticket_status IN ('issued', 'escalated')
               AND h.due_at IS NOT NULL
             ORDER BY h.due_at, h.holder_id""",
    )


async def holders_awaiting_office(conn: Conn, *, limit: int = 25) -> list[Row]:
    """Open holders whose team has written and the Privacy Office has not read it."""
    return await fetch_all(
        conn,
        """SELECT r.request_uuid, r.reference, r.due_at, s.full_name AS subject_name,
                  h.holder_uuid, h.label,
                  (SELECT count(*) FROM rights_ticket_message m
                    WHERE m.holder_id = h.holder_id AND m.author_side = 'holder'
                      AND m.created_at > coalesce(h.office_read_at, 'epoch'::timestamptz))
                    AS unread
           FROM rights_request_holder h
           JOIN rights_request r ON r.request_id = h.request_id
           LEFT JOIN auth_user s ON s.id = r.subject_user_id
           WHERE r.status <> 'closed'
             AND (r.office_id IS NULL OR cmp_office_visible(r.office_id))
             AND EXISTS (SELECT 1 FROM rights_ticket_message m
                          WHERE m.holder_id = h.holder_id AND m.author_side = 'holder'
                            AND m.created_at > coalesce(h.office_read_at, 'epoch'::timestamptz))
           ORDER BY r.due_at, h.holder_id
           LIMIT %s""",
        (limit,),
    )


async def count_awaiting_office(conn: Conn) -> int:
    """How many open tickets carry something from the team the office has
    not read - the number on the office's bell: its own requests' and the
    shared intake's."""
    row = await fetch_one(
        conn,
        """SELECT count(*) AS n
           FROM rights_request_holder h
           JOIN rights_request r ON r.request_id = h.request_id
           WHERE r.status <> 'closed'
             AND (r.office_id IS NULL OR cmp_office_visible(r.office_id))
             AND EXISTS (SELECT 1 FROM rights_ticket_message m
                          WHERE m.holder_id = h.holder_id AND m.author_side = 'holder'
                            AND m.created_at > coalesce(h.office_read_at, 'epoch'::timestamptz))""",
    )
    return int(row["n"]) if row else 0


# ------------------------------------------------------------- the brief


async def holder_brief(
    conn: Conn,
    *,
    subject_user_id: int,
    processor_id: int | None,
    consent_ids: list[int] | None = None,
    scope: dict[str, Any] | None = None,
    project_id: int | None = None,
) -> dict[str, Any]:
    """What the platform already knows, for the ticket to open with.

    The person, and every record on the platform that names this holder as
    holding something of hers: the consents given at its sites, the exports
    that carried her record to it, the assets it collected that she appears
    in. The ticket's question is then what the holder has *beyond* these -
    not who she is, which the platform knew all along.

    Confined to `consent_ids` when the request is about one consent, and the
    brief then carries `scope` - the consent as the holder should read it -
    so the ticket says what it is confined to before it asks anything.

    A project's or an activity's owner (0069) is asked about that project, not
    about a processor: `project_id` in `processor_id`'s place, and the same
    three lists read by project - her consents in it, the exports made from
    it, the assets collected for it.
    """
    subject = await fetch_one(
        conn,
        "SELECT uuid, full_name, email, mobile FROM auth_user WHERE id = %s",
        (subject_user_id,),
    )
    person = subject or {}
    brief: dict[str, Any] = {
        "subject": {
            "uuid": str(subject["uuid"]) if subject else None,
            # Kept sealed, as the account row holds them: the brief is stored
            # on the holder as jsonb and served to the console as it stands,
            # and a name or address in the clear inside it would be the one
            # copy of hers nobody sealed. The prose for the mail and the
            # opening message opens them first - `service.opened_brief`.
            "full_name": person.get("full_name"),
            "email": person.get("email"),
            "mobile": person.get("mobile"),
        },
        "scope": scope,
        "consents": [],
        "exports": [],
        "assets": [],
    }
    if processor_id is None and project_id is None:
        return brief
    params: dict[str, Any] = {
        "u": subject_user_id,
        "p": processor_id if processor_id is not None else project_id,
        "c": consent_ids,
    }
    by_consent = "AND ca.consent_id = ANY(%(c)s)" if consent_ids is not None else ""
    by_export = "AND el.consent_id = ANY(%(c)s)" if consent_ids is not None else ""
    by_asset = "AND ac.consent_id = ANY(%(c)s)" if consent_ids is not None else ""
    # Whose records: a processor's, or a project's.
    if processor_id is not None:
        consent_of = "s.processor_id = %(p)s"
        export_of = "COALESCE(el.destination_processor_id, s.processor_id) = %(p)s"
        asset_of = "ds.processor_id = %(p)s"
    else:
        consent_of = "s.project_id = %(p)s"
        export_of = "e.project_id = %(p)s"
        asset_of = "c.project_id = %(p)s"
    consents = await fetch_all(
        conn,
        f"""SELECT ca.consent_uuid, ca.affirmative_action_at, ca.is_withdrawal,
                  p.project_name, s.site_label,
                  array_remove(array_agg(pu.name ORDER BY pu.name)
                               FILTER (WHERE g.granted), NULL) AS granted,
                  array_remove(array_agg(pu.name ORDER BY pu.name)
                               FILTER (WHERE NOT g.granted), NULL) AS declined
           FROM consent_artefact ca
           JOIN consent_link cl ON cl.link_id = ca.link_id
           JOIN project_site s ON s.site_id = cl.site_id
           JOIN project p ON p.project_id = s.project_id
           LEFT JOIN consent_purpose_grant g ON g.consent_id = ca.consent_id
           LEFT JOIN purpose pu ON pu.purpose_id = g.purpose_id
           WHERE ca.auth_user_id = %(u)s AND {consent_of} {by_consent}
           GROUP BY ca.consent_id, ca.consent_uuid, ca.affirmative_action_at, ca.is_withdrawal,
                    p.project_name, s.site_label
           ORDER BY ca.affirmative_action_at""",
        params,
    )
    exports = await fetch_all(
        conn,
        f"""SELECT e.export_uuid, e.exported_at, e.export_type, p.project_name
           FROM export_line el
           JOIN export_log e ON e.export_id = el.export_id
           LEFT JOIN project_site s ON s.site_id = e.site_id
           JOIN project p ON p.project_id = e.project_id
           WHERE el.auth_user_id = %(u)s
             AND {export_of} {by_export}
           ORDER BY e.exported_at""",
        params,
    )
    assets = await fetch_all(
        conn,
        f"""SELECT da.asset_uuid, da.source_asset_ref, da.asset_type, ds.name AS source_name,
                  c.collected_on, ac.subject_role, ac.disposition
           FROM asset_consent ac
           JOIN consent_artefact ca ON ca.consent_id = ac.consent_id
           JOIN data_asset da ON da.asset_id = ac.asset_id
           JOIN data_source ds ON ds.source_id = da.source_id
           LEFT JOIN collection c ON c.collection_id = da.collection_id
           WHERE ca.auth_user_id = %(u)s AND {asset_of} {by_asset}
           ORDER BY c.collected_on, da.asset_id""",
        params,
    )
    brief["consents"] = [
        {
            "consent_uuid": str(c["consent_uuid"]),
            "at": c["affirmative_action_at"].isoformat() if c["affirmative_action_at"] else None,
            "withdrawal": bool(c["is_withdrawal"]),
            "project": c["project_name"],
            "site": c["site_label"],
            "granted": list(c["granted"] or []),
            "declined": list(c["declined"] or []),
        }
        for c in consents
    ]
    brief["exports"] = [
        {
            "export_uuid": str(e["export_uuid"]),
            "at": e["exported_at"].isoformat() if e["exported_at"] else None,
            "type": str(e["export_type"]),
            "project": e["project_name"],
        }
        for e in exports
    ]
    brief["assets"] = [
        {
            "asset_uuid": str(a["asset_uuid"]),
            "ref": a["source_asset_ref"],
            "type": str(a["asset_type"]) if a["asset_type"] else None,
            "source": a["source_name"],
            "collected_on": a["collected_on"].isoformat() if a["collected_on"] else None,
            "role": str(a["subject_role"]) if a["subject_role"] else None,
            "disposition": str(a["disposition"]) if a["disposition"] else None,
        }
        for a in assets
    ]
    return brief


async def append_contact(conn: Conn, holder_id: int, entry: dict[str, Any]) -> None:
    """One more line on the holder's contact log. Appended, never rewritten."""
    await conn.execute(
        """UPDATE rights_request_holder
              SET contact_log = contact_log || %s::jsonb
            WHERE holder_id = %s""",
        (Jsonb([entry]), holder_id),
    )


_TICKET_SELECT = f"""
  {_HOLDER_SELECT.split("FROM rights_request_holder h")[0]},
  r.request_uuid, r.reference, r.request_type, r.status AS request_status,
  r.due_at AS request_due_at, r.received_at, s.full_name AS subject_name,
  r.consent_id, c.consent_uuid, c.affirmative_action_at AS consent_at,
  cn.notice_code AS consent_notice_code, cn.version AS consent_notice_version,
  cp.project_name AS consent_project,
  (SELECT array_remove(array_agg(pu.name ORDER BY pu.name), NULL)
     FROM consent_purpose_grant g JOIN purpose pu ON pu.purpose_id = g.purpose_id
    WHERE g.consent_id = r.consent_id AND g.granted) AS consent_purposes
  FROM rights_request_holder h
  JOIN rights_request r ON r.request_id = h.request_id
  LEFT JOIN auth_user s ON s.id = r.subject_user_id
  LEFT JOIN consent_artefact c ON c.consent_id = r.consent_id
  LEFT JOIN notice cn ON cn.notice_id = c.notice_id
  LEFT JOIN project cp ON cp.project_id = cn.project_id
  LEFT JOIN processor pr ON pr.processor_id = h.processor_id
  LEFT JOIN project hp ON hp.project_id = h.project_id
  LEFT JOIN auth_user cb ON cb.id = h.confirmed_by
  LEFT JOIN processor_respondent rs ON rs.respondent_id = h.respondent_id
  LEFT JOIN auth_user ru ON ru.id = h.responder_user_id
  LEFT JOIN auth_user ab ON ab.id = h.accepted_by
"""


async def ticket_by_link(conn: Conn, fingerprint: str) -> Row | None:
    """The ticket an external holder's link opens (0049), by its fingerprint."""
    return await fetch_one(conn, f"SELECT {_TICKET_SELECT} WHERE h.link_token = %s", (fingerprint,))


async def reference_of_holder(conn: Conn, holder_id: int) -> str | None:
    """The reference of the request a holder belongs to."""
    row = await fetch_one(
        conn,
        """SELECT r.reference FROM rights_request_holder h
             JOIN rights_request r ON r.request_id = h.request_id
            WHERE h.holder_id = %s""",
        (holder_id,),
    )
    return str(row["reference"]) if row else None


async def ticket_by_holder_id(conn: Conn, holder_id: int) -> Row | None:
    return await fetch_one(conn, f"SELECT {_TICKET_SELECT} WHERE h.holder_id = %s", (holder_id,))


async def tickets_for_user(conn: Conn, user_id: int, *, open_only: bool = False) -> list[Row]:
    """Tickets addressed to this member of staff: the portal channel's inbox.

    Scope OWN, realised here as the predicate: only holders whose responder is
    this account, and only ones that have actually been issued - a pending
    holder is the DPO's business, not yet the team's.
    """
    status = (
        "AND h.ticket_status IN ('issued', 'escalated')"
        if open_only
        else "AND h.ticket_status <> 'pending'"
    )
    return await fetch_all(
        conn,
        f"""SELECT {_TICKET_SELECT}
             WHERE h.responder_user_id = %s {status}
             ORDER BY (h.ticket_status IN ('issued', 'escalated')) DESC, h.due_at, h.holder_id""",
        (user_id,),
    )


async def ticket_for_user(conn: Conn, user_id: int, holder_uuid: str) -> Row | None:
    return await fetch_one(
        conn,
        f"SELECT {_TICKET_SELECT} WHERE h.responder_user_id = %s AND h.holder_uuid = %s",
        (user_id, holder_uuid),
    )


async def update_holder(conn: Conn, holder_id: int, **cols: Any) -> None:
    if "brief" in cols and cols["brief"] is not None and not isinstance(cols["brief"], Jsonb):
        cols["brief"] = Jsonb(cols["brief"])
    unknown = set(cols) - _HOLDER_MUTABLE
    if unknown:
        raise ValueError(f"not a mutable holder column: {sorted(unknown)}")
    if not cols:
        return
    cols = await seal("rights_request_holder", cols)
    assignments = ", ".join(
        f"{name} = %({name})s::rights_ticket_status"
        if name == "ticket_status"
        else f"{name} = %({name})s"
        for name in cols
    )
    await conn.execute(
        f"UPDATE rights_request_holder SET {assignments} WHERE holder_id = %(holder_id)s",
        {**cols, "holder_id": holder_id},
    )


async def mark_unreturned(conn: Conn, request_id: int) -> int:
    """Every ticket still open when the response goes out becomes the gap the
    response names. Returns how many."""
    cur = await conn.execute(
        """UPDATE rights_request_holder SET ticket_status = 'unreturned'
           WHERE request_id = %s AND ticket_status IN ('issued', 'escalated')""",
        (request_id,),
    )
    return cur.rowcount


# --------------------------------------------------------------------- items
_ITEM_SELECT = """
  i.item_id, i.item_uuid, i.request_id, i.asset_consent_id, i.holder_id, i.other_subjects,
  i.state, i.decision, i.basis, i.retain_until, i.floor_passed_at, i.decided_at,
  i.applied_at, i.executed_at, i.created_at,
  ac.disposition, ac.disposition_at, ac.subject_role,
  da.asset_id, da.asset_uuid, da.asset_type, da.source_asset_ref, da.storage_ref,
  ds.source_code, ds.name AS source_name, ds.processor_id AS source_processor_id,
  pr.legal_name AS processor_name,
  p.project_uuid, p.project_name, c.collected_on,
  h.holder_uuid, h.label AS holder_label, h.ticket_status AS holder_ticket_status,
  db.full_name AS decided_by_name
  FROM rights_request_item i
  JOIN asset_consent ac ON ac.asset_consent_id = i.asset_consent_id
  JOIN data_asset da    ON da.asset_id = ac.asset_id
  JOIN collection c     ON c.collection_id = da.collection_id
  JOIN data_source ds   ON ds.source_id = da.source_id
  LEFT JOIN processor pr ON pr.processor_id = ds.processor_id
  JOIN project p        ON p.project_id = c.project_id
  LEFT JOIN rights_request_holder h ON h.holder_id = i.holder_id
  LEFT JOIN auth_user db ON db.id = i.decided_by
"""


async def link_items_to_holder(
    conn: Conn, request_id: int, holder_id: int, processor_id: int
) -> int:
    """Items of this request held at this processor's sources and not yet
    anyone's become this holder's: the scope may be found before the holder."""
    cur = await conn.execute(
        """UPDATE rights_request_item i SET holder_id = %s
             FROM asset_consent ac
             JOIN data_asset da  ON da.asset_id = ac.asset_id
             JOIN data_source ds ON ds.source_id = da.source_id
            WHERE i.request_id = %s AND i.holder_id IS NULL
              AND ac.asset_consent_id = i.asset_consent_id
              AND ds.processor_id = %s""",
        (holder_id, request_id, processor_id),
    )
    return cur.rowcount


async def items_for_holder(conn: Conn, holder_id: int) -> list[Row]:
    """What one holder is asked to do, item by item: the decided items it holds."""
    return await fetch_all(
        conn,
        f"SELECT {_ITEM_SELECT} WHERE i.holder_id = %s AND i.decision IS NOT NULL "
        "ORDER BY c.collected_on, i.item_id",
        (holder_id,),
    )


async def items_of(conn: Conn, request_id: int) -> list[Row]:
    return await fetch_all(
        conn,
        f"SELECT {_ITEM_SELECT} WHERE i.request_id = %s ORDER BY c.collected_on DESC, i.item_id",
        (request_id,),
    )


async def item_by_uuid(conn: Conn, request_id: int, item_uuid: str) -> Row | None:
    return await fetch_one(
        conn,
        f"SELECT {_ITEM_SELECT} WHERE i.request_id = %s AND i.item_uuid = %s",
        (request_id, item_uuid),
    )


# ------------------------------------------------------------ execution (S2-03)
async def add_execution(
    conn: Conn,
    item_id: int,
    *,
    store: str,
    status: str,
    detail: dict[str, Any],
    attempted_by: int | None,
) -> Row:
    """One attempt at one store. Append-only; a retry is a new row."""
    row = await fetch_one(
        conn,
        """INSERT INTO rights_item_execution (item_id, store, status, detail, attempted_by,
                                             attempted_at)
           VALUES (%s, %s, %s, %s, %s, clock_timestamp())
           RETURNING execution_id, execution_uuid, item_id, store, status, detail,
                     attempted_at""",
        (item_id, store, status, Jsonb(detail), attempted_by),
    )
    assert row is not None
    return row


async def latest_executions(conn: Conn, item_id: int) -> dict[str, Row]:
    """Where each store stands for an item: its most recent attempt."""
    rows = await fetch_all(
        conn,
        """SELECT DISTINCT ON (store) store, status, detail, attempted_at
             FROM rights_item_execution WHERE item_id = %s
            ORDER BY store, execution_id DESC""",
        (item_id,),
    )
    return {str(r["store"]): r for r in rows}


async def executions_of(conn: Conn, request_id: int) -> dict[int, list[Row]]:
    """The latest attempt at each store, for every item of a request."""
    rows = await fetch_all(
        conn,
        """SELECT DISTINCT ON (e.item_id, e.store) e.item_id, e.store, e.status, e.detail,
                  e.attempted_at
             FROM rights_item_execution e
             JOIN rights_request_item i ON i.item_id = e.item_id
            WHERE i.request_id = %s
            ORDER BY e.item_id, e.store, e.execution_id DESC""",
        (request_id,),
    )
    out: dict[int, list[Row]] = {}
    for r in rows:
        out.setdefault(int(r["item_id"]), []).append(r)
    return out


async def clear_asset_pointer(conn: Conn, asset_id: int) -> bool:
    """Forget where the asset lived. True when there was a pointer to forget."""
    row = await fetch_one(
        conn,
        """UPDATE data_asset SET storage_ref = NULL
            WHERE asset_id = %s AND storage_ref IS NOT NULL
        RETURNING asset_id""",
        (asset_id,),
    )
    return row is not None


async def holder_for_processor(conn: Conn, request_id: int, processor_id: int) -> Row | None:
    """The request's holder for the processor whose source holds an asset."""
    return await fetch_one(
        conn,
        """SELECT holder_id, holder_uuid, label, ticket_status, returned_at,
                  return_outcome, return_evidence_hash, accepted_at
             FROM rights_request_holder
            WHERE request_id = %s AND processor_id = %s
            ORDER BY holder_id LIMIT 1""",
        (request_id, processor_id),
    )


async def holder_by_id(conn: Conn, holder_id: int) -> Row | None:
    return await fetch_one(
        conn,
        """SELECT holder_id, holder_uuid, label, ticket_status, returned_at,
                  return_outcome, return_evidence_hash, accepted_at
             FROM rights_request_holder WHERE holder_id = %s""",
        (holder_id,),
    )


async def items_awaiting_execution(conn: Conn, *, limit: int = 500) -> list[Row]:
    """Applied erase, redact and retain items not yet carried out, oldest first."""
    return await fetch_all(
        conn,
        f"""SELECT {_ITEM_SELECT}
            WHERE i.state = 'applied' AND i.executed_at IS NULL
              AND i.decision IN ('erase', 'redact', 'retain')
            ORDER BY i.applied_at, i.item_id
            LIMIT %s""",
        (limit,),
    )


async def derive_scope_candidates(
    conn: Conn, subject_user_id: int, *, consent_ids: list[int] | None = None
) -> list[Row]:
    """Every appearance of her in a collected asset that is still active -
    or, confined, every appearance collected under the consents named.

    `other_subjects` counts the other people in the same asset - consented,
    incidental or unidentified - whose rows are still active. Zero is ordinary
    erasure; anything else is the redaction case, decided per item.
    """
    confined = "AND ac.consent_id = ANY(%(c)s)" if consent_ids is not None else ""
    return await fetch_all(
        conn,
        f"""
        SELECT ac.asset_consent_id, da.asset_uuid, da.asset_type, ds.processor_id,
               pr.legal_name AS processor_name,
               (SELECT count(*) FROM asset_consent o
                 WHERE o.asset_id = ac.asset_id
                   AND o.asset_consent_id <> ac.asset_consent_id
                   AND coalesce(o.disposition, 'active') = 'active') AS other_subjects
        FROM asset_consent ac
        JOIN consent_artefact ca ON ca.consent_id = ac.consent_id
        JOIN data_asset da       ON da.asset_id = ac.asset_id
        JOIN data_source ds      ON ds.source_id = da.source_id
        LEFT JOIN processor pr   ON pr.processor_id = ds.processor_id
        WHERE ca.auth_user_id = %(u)s {confined}
          AND coalesce(ac.disposition, 'active') = 'active'
        ORDER BY da.created_at DESC
        """,
        {"u": subject_user_id, "c": consent_ids},
    )


async def add_item(
    conn: Conn,
    request_id: int,
    *,
    asset_consent_id: int,
    holder_id: int | None,
    other_subjects: int,
) -> Row | None:
    """Returns the new row, or None when the item was already in scope."""
    return await fetch_one(
        conn,
        """
        INSERT INTO rights_request_item (request_id, asset_consent_id, holder_id, other_subjects)
        VALUES (%s, %s, %s, %s)
        ON CONFLICT (request_id, asset_consent_id) DO NOTHING
        RETURNING item_id, item_uuid
        """,
        (request_id, asset_consent_id, holder_id, other_subjects),
    )


_ITEM_MUTABLE = frozenset(
    {
        "holder_id",
        "state",
        "decision",
        "basis",
        "retain_until",
        "executed_at",
        "floor_passed_at",
        "decided_at",
        "decided_by",
        "applied_at",
    }
)
_ITEM_CASTS = {"state": "rights_item_state", "decision": "rights_scope_decision"}


async def update_item(conn: Conn, item_id: int, **cols: Any) -> None:
    unknown = set(cols) - _ITEM_MUTABLE
    if unknown:
        raise ValueError(f"not a mutable item column: {sorted(unknown)}")
    if not cols:
        return
    assignments = ", ".join(
        f"{name} = %({name})s::{_ITEM_CASTS[name]}"
        if name in _ITEM_CASTS
        else f"{name} = %({name})s"
        for name in cols
    )
    await conn.execute(
        f"UPDATE rights_request_item SET {assignments} WHERE item_id = %(item_id)s",
        {**cols, "item_id": item_id},
    )


async def set_disposition(conn: Conn, asset_consent_id: int, disposition: str) -> Row | None:
    """Her junction row: what was decided and, once carried out, what was done.

    Never `data_asset` here. The one write erasure makes to an asset is the
    executor forgetting its pointer, for an erasure where nobody else is in it
    (`clear_asset_pointer`, S2-03); decision D-09 keeps an asset holding other
    people exactly where it is.
    """
    return await fetch_one(
        conn,
        """UPDATE asset_consent
              SET disposition = %s::disposition, disposition_at = now()
            WHERE asset_consent_id = %s
            RETURNING asset_id, asset_consent_id""",
        (disposition, asset_consent_id),
    )


# -------------------------------------------------------------------- sweeps
async def unverified_public_older_than(conn: Conn, days: int) -> list[Row]:
    return await fetch_all(
        conn,
        f"""SELECT {_SELECT}{_FROM}
             WHERE r.status = 'received' AND r.channel = 'public_form'
               AND r.verification_status = 'pending'
               AND r.received_at < now() - make_interval(days => %s)""",
        (days,),
    )


async def retained_items_past_floor(conn: Conn, today: date) -> list[Row]:
    return await fetch_all(
        conn,
        f"""SELECT {_ITEM_SELECT}
             WHERE i.decision = 'retain' AND i.retain_until <= %s
               AND i.floor_passed_at IS NULL""",
        (today,),
    )


# ----------------------------------------------------------------- dashboard
async def counts(conn: Conn) -> Row:
    """The office's figures: its own requests and the shared intake's."""
    row = await fetch_one(
        conn,
        """SELECT
             count(*) FILTER (WHERE status <> 'closed') AS requests_open,
             count(*) FILTER (WHERE status <> 'closed' AND due_at < now())
               AS requests_overdue,
             count(*) FILTER (WHERE status <> 'closed'
                                AND due_at BETWEEN now() AND now() + interval '7 days')
               AS requests_due_7d,
             count(*) FILTER (WHERE status = 'received' AND verification_status = 'pending')
               AS requests_unverified,
             count(*) FILTER (WHERE status <> 'closed' AND about_dpo)
               AS grievances_about_dpo,
             -- The DPO's own share of those: the ones nobody has yet escalated
             -- to the administrator. Once escalated, the DPO is locked out.
             count(*) FILTER (WHERE status <> 'closed' AND about_dpo AND escalated_at IS NULL)
               AS grievances_to_escalate,
             count(*) FILTER (WHERE office_id IS NULL AND status <> 'closed')
               AS requests_in_intake
           FROM rights_request
          WHERE office_id IS NULL OR cmp_office_visible(office_id)""",
    )
    return row or {}


async def queue(conn: Conn, *, role: Role | str, user_id: int, limit: int = 25) -> list[Row]:
    """Open requests, soonest due first. The DPO's most time-bound work."""
    pred, params = scope_predicate(role, user_id)
    return await fetch_all(
        conn,
        f"""SELECT r.request_uuid, r.reference, r.request_type, r.status, r.due_at,
                   r.received_at, r.verification_status, r.about_dpo,
                   coalesce(s.full_name, r.submitted_name, r.submitted_contact) AS subject_name,
                   (r.due_at < now()) AS overdue,
                   CASE
                     WHEN r.verification_status = 'pending' THEN 'Verify identity'
                     WHEN r.status = 'received' THEN 'Classify and start'
                     WHEN r.status = 'in_progress' THEN 'Confirm holders and issue tickets'
                     WHEN r.status = 'awaiting_holders' THEN 'Chase the holders'
                     WHEN r.status = 'collating' THEN 'Collate, review and respond'
                   END AS action
            FROM rights_request r
            LEFT JOIN auth_user s ON s.id = r.subject_user_id
            WHERE r.status <> 'closed' AND {pred}
            ORDER BY r.due_at ASC
            LIMIT %s""",
        [*params, limit],
    )


async def floor_queue(conn: Conn, today: date, *, limit: int = 25) -> list[Row]:
    """Retained items whose floor has passed and that are not yet applied."""
    return await fetch_all(
        conn,
        """SELECT r.request_uuid, r.reference, i.item_uuid, i.retain_until,
                  coalesce(s.full_name, r.submitted_contact) AS subject_name,
                  'The retention floor has passed - apply the erasure' AS action
           FROM rights_request_item i
           JOIN rights_request r ON r.request_id = i.request_id
           LEFT JOIN auth_user s ON s.id = r.subject_user_id
           WHERE i.decision = 'retain' AND i.retain_until <= %s AND i.applied_at IS NULL
           ORDER BY i.retain_until
           LIMIT %s""",
        (today, limit),
    )


async def subject_counts(conn: Conn, subject_user_id: int) -> Row:
    row = await fetch_one(
        conn,
        """SELECT count(*) FILTER (WHERE status <> 'closed') AS requests_open,
                  count(*) FILTER (WHERE status = 'closed')  AS requests_closed
           FROM rights_request WHERE subject_user_id = %s""",
        (subject_user_id,),
    )
    return row or {}


# --------------------------------------------------------------- nominations
_NOMINATION_SELECT = """
  n.nomination_id, n.nomination_uuid, n.nominee_name, n.nominee_mobile, n.nominee_email,
  n.nominee_mobile_hash, n.nominee_email_hash,
  coalesce(n.nominee_mobile, n.nominee_email) AS nominee_contact,
  -- Cast: an enum array comes back unparsed unless its type is registered.
  n.rights::text[] AS rights,
  n.status, n.accept_expires_at, n.accepted_at, n.declined_at, n.revoked_at, n.created_at,
  n.nominee_user_id,
  n.principal_user_id, p.uuid AS principal_uuid, p.full_name AS principal_name,
  p.email AS principal_email, p.status AS principal_status,
  n.invoked_at, n.invoked_event, ir.request_uuid AS invoked_request_uuid,
  ir.reference AS invoked_reference, ir.trigger_evidenced_at AS invoked_evidenced_at,
  -- Where the request the nominee raised has got to. Carried here because this
  -- row is the only thing the nominee is shown about it, and a reference with
  -- no state beside it is how somebody comes to believe nothing has happened.
  ir.status AS invoked_status, ir.outcome AS invoked_outcome,
  ir.request_type AS invoked_request_type, ir.due_at AS invoked_due_at,
  ir.responded_at AS invoked_responded_at, ir.closed_at AS invoked_closed_at
  FROM nomination n
  JOIN auth_user p ON p.id = n.principal_user_id
  LEFT JOIN rights_request ir ON ir.request_id = n.invoked_request_id
"""


async def mark_invoked(conn: Conn, nomination_id: int, *, event: str, request_id: int) -> None:
    """The nominee has acted: the event they reported and the request it made."""
    await conn.execute(
        """UPDATE nomination
           SET invoked_at = now(), invoked_event = %s::rights_trigger_event,
               invoked_request_id = %s
           WHERE nomination_id = %s""",
        (event, request_id, nomination_id),
    )


async def create_nomination(
    conn: Conn,
    *,
    principal_user_id: int,
    nominee_name: str,
    nominee_mobile: str,
    nominee_email: str | None,
    rights: list[str],
    accept_token_hash: str,
    accept_expires_at: datetime,
) -> Row:
    sealed = await seal(
        "nomination",
        {
            "nominee_name": nominee_name,
            "nominee_mobile": nominee_mobile,
            "nominee_email": nominee_email,
        },
    )
    row = await fetch_one(
        conn,
        """
        INSERT INTO nomination
          (principal_user_id, nominee_name, nominee_mobile, nominee_email, rights,
           accept_token_hash, accept_expires_at, nominee_mobile_hash, nominee_email_hash,
           nominee_name_ngrams)
        VALUES (%s, %s, %s, %s, %s::rights_request_type[], %s, %s, %s, %s, %s)
        RETURNING nomination_id, nomination_uuid
        """,
        (
            principal_user_id,
            sealed["nominee_name"],
            sealed["nominee_mobile"],
            sealed["nominee_email"],
            rights,
            accept_token_hash,
            accept_expires_at,
            index_of("mobile", nominee_mobile),
            index_of("email", nominee_email),
            ngrams_of(nominee_name),
        ),
    )
    assert row is not None
    return row


async def link_nominee_account(conn: Conn, nomination_id: int, user_id: int) -> None:
    """Record which account the nominee accepted with.

    Written once, at acceptance. Never from a later contact comparison: the
    contacts on the row are what the principal recorded, and following the
    nominee's own edits would let somebody else's account drift into a
    nomination that was never about them.
    """
    await conn.execute(
        "UPDATE nomination SET nominee_user_id = %s WHERE nomination_id = %s",
        (user_id, nomination_id),
    )


async def nominations_of(conn: Conn, principal_user_id: int) -> list[Row]:
    return await fetch_all(
        conn,
        f"SELECT {_NOMINATION_SELECT} WHERE n.principal_user_id = %s ORDER BY n.created_at DESC",
        (principal_user_id,),
    )


#: A nomination belongs to the caller as nominee. The recorded account first,
#: which is what acceptance writes; the contacts as a fallback, for rows
#: accepted before that column existed and for one never accepted at all,
#: where there is no account to have recorded.
_NOMINEE_IS_CALLER = """(
       (%s::int IS NOT NULL AND n.nominee_user_id = %s)
    OR (n.nominee_user_id IS NULL
        AND ((%s::text IS NOT NULL AND n.nominee_mobile_hash = %s)
             OR (%s::text IS NOT NULL AND n.nominee_email_hash = %s)))
)"""


def _nominee_params(user_id: int, mobile_hash: str | None, email_hash: str | None) -> list[Any]:
    """The caller's own indexes, off their row - never a contact in the clear."""
    return [user_id, user_id, mobile_hash, mobile_hash, email_hash, email_hash]


async def nominations_naming(
    conn: Conn, *, user_id: int, mobile_hash: str | None, email_hash: str | None
) -> list[Row]:
    """Nominations that name this person as nominee.

    The other direction from `nominations_of`. Matched on the account recorded
    at acceptance, falling back to the contacts the principal wrote down,
    compared the way they are stored: the mobile as digits, the email
    lower-cased.

    Pending and active, plus any nomination that has been invoked whatever its
    status now. A revoked nomination is nothing she can act on - but if she has
    already raised a request under it, that request is hers to follow to the
    end. Revocation stops what comes next; it does not unask the question she
    lawfully asked, or withdraw the answer she is owed.
    """
    return await fetch_all(
        conn,
        f"""SELECT {_NOMINATION_SELECT}
             WHERE (n.status IN ('pending', 'active') OR n.invoked_request_id IS NOT NULL)
               AND {_NOMINEE_IS_CALLER}
             ORDER BY n.created_at DESC""",
        _nominee_params(user_id, mobile_hash, email_hash),
    )


async def request_as_nominee(
    conn: Conn, request_uuid: str, *, user_id: int, mobile_hash: str | None, email_hash: str | None
) -> Row | None:
    """A request this person raised as somebody's nominee, or None.

    The counterpart of `subject_request`, and deliberately a second function
    rather than a loosening of that one: "mine" has to keep meaning the rows
    whose subject I am, or every later reader of that predicate is misled.

    No status condition on the nomination, for the reason above. The join
    itself is the authority: this request exists because this nomination was
    invoked, and only the nominee named on it can arrive here.
    """
    return await fetch_one(
        conn,
        f"""SELECT {_SELECT}{_FROM}
             WHERE r.request_uuid = %s
               AND r.nomination_id IS NOT NULL
               AND {_NOMINEE_IS_CALLER}""",
        [request_uuid, *_nominee_params(user_id, mobile_hash, email_hash)],
    )


async def nomination_by_uuid(conn: Conn, nomination_uuid: str) -> Row | None:
    return await fetch_one(
        conn, f"SELECT {_NOMINATION_SELECT} WHERE n.nomination_uuid = %s", (nomination_uuid,)
    )


async def nomination_by_token_hash(conn: Conn, token_hash: str) -> Row | None:
    return await fetch_one(
        conn,
        f"SELECT {_NOMINATION_SELECT} WHERE n.accept_token_hash = %s",
        (token_hash,),
    )


async def live_nomination_of(conn: Conn, principal_user_id: int) -> Row | None:
    return await fetch_one(
        conn,
        f"""SELECT {_NOMINATION_SELECT}
             WHERE n.principal_user_id = %s AND n.status IN ('pending', 'active')""",
        (principal_user_id,),
    )


_NOMINATION_MUTABLE = frozenset(
    {"status", "accepted_at", "declined_at", "revoked_at", "accept_token_hash"}
)


async def update_nomination(conn: Conn, nomination_id: int, **cols: Any) -> None:
    unknown = set(cols) - _NOMINATION_MUTABLE
    if unknown:
        raise ValueError(f"not a mutable nomination column: {sorted(unknown)}")
    if not cols:
        return
    assignments = ", ".join(
        f"{name} = %({name})s::nomination_status" if name == "status" else f"{name} = %({name})s"
        for name in cols
    )
    await conn.execute(
        f"UPDATE nomination SET {assignments} WHERE nomination_id = %(nomination_id)s",
        {**cols, "nomination_id": nomination_id},
    )


async def remove_holder(conn: Conn, holder_id: int) -> bool:
    """A holder found by mistake, while nothing has been sent to it and no
    erasure item names it. False when it may not go."""
    cur = await conn.execute(
        """DELETE FROM rights_request_holder h
            WHERE h.holder_id = %s AND h.ticket_status = 'pending'
              AND NOT EXISTS (SELECT 1 FROM rights_ticket_message m
                               WHERE m.holder_id = h.holder_id)
              AND NOT EXISTS (SELECT 1 FROM rights_request_item i
                               WHERE i.holder_id = h.holder_id)""",
        (holder_id,),
    )
    return bool(cur.rowcount)


# -------------------------------------------------------------- office
async def standing_offices(conn: Conn, subject_user_id: int) -> list[str]:
    """The offices whose notices she holds a current artefact on (ADR 0032):
    where a request of hers belongs. A withdrawal counts - the office still
    holds what was collected before it."""
    rows = await fetch_all(
        conn,
        """SELECT DISTINCT o.office_code
             FROM v_current_consent v
             JOIN notice n ON n.notice_id = v.notice_id
             JOIN office o ON o.office_id = n.office_id
            WHERE v.auth_user_id = %s
            ORDER BY 1""",
        (subject_user_id,),
    )
    return [str(r["office_code"]) for r in rows]


async def office_of_consent(conn: Conn, consent_id: int) -> str | None:
    row = await fetch_one(
        conn,
        """SELECT o.office_code FROM consent_artefact ca
             JOIN notice n ON n.notice_id = ca.notice_id
             JOIN office o ON o.office_id = n.office_id
            WHERE ca.consent_id = %s""",
        (consent_id,),
    )
    return str(row["office_code"]) if row else None


async def claim(conn: Conn, request_id: int, *, office: str, claimed_by: int) -> bool:
    """Out of the shared intake, into an office's queue: the trigger requires
    who and when in the same statement. False when another office took it
    first - the row is no longer in the intake."""
    cur = await conn.execute(
        f"""UPDATE rights_request
               SET office_id = {OFFICE_ID}, claimed_at = now(), claimed_by = %s
             WHERE request_id = %s AND office_id IS NULL""",
        (office, claimed_by, request_id),
    )
    return cur.rowcount == 1


async def transfer(
    conn: Conn, request_id: int, *, to_office: str, transferred_by: int, reason: str
) -> None:
    """To the other office, with who, when and why, in one statement; the
    clock is not touched. Across both offices for this one statement: the
    caller's office could not write a row into the other (open point F-12)."""
    sealed = await seal("rights_request", {"transfer_reason": reason})
    async with across_offices(conn):
        await conn.execute(
            f"""UPDATE rights_request
               SET transferred_from_office_id = office_id,
                   office_id = {OFFICE_ID},
                   transferred_at = clock_timestamp(),
                   transferred_by = %s,
                   transfer_reason = %s
             WHERE request_id = %s""",
            (to_office, transferred_by, sealed["transfer_reason"], request_id),
        )
