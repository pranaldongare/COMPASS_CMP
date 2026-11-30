"""Which column holds which kind of personal data.

One place, so that "what is encrypted" is answerable by reading a file rather
than by grepping call sites. The roster is `docs/domain/personal-data.md`, and
this is that document made executable.

**Two lists, and the difference between them is the whole design.**

`ENCRYPTED_FIELDS` is what can be encrypted with a randomised scheme: written

once, read back whole, never searched. `LOOKUP_FIELDS` is what cannot - not
because it is less sensitive, but because the platform *finds rows by it*. DKMS
ciphertext is randomised, so two encryptions of the same address differ; an
encrypted `email` column cannot answer "is this address already registered",
cannot be uniquely indexed, and cannot be the thing a one-time code is sent to
after a lookup. Encrypting those without a deterministic blind index alongside
would not be a stricter system, it would be a broken sign-in.
"""

from __future__ import annotations

from enum import StrEnum


class DataType(StrEnum):
    """The service's vocabulary, mirrored so callers import one thing.

    Kept in step with `backend/dkms/app/dkms/types.py` by
    `tests/unit/infrastructure/test_dkms_field_map.py`, which asks the running
    service for its roster and fails if this list has drifted.
    """

    NAME = "NAME"
    EMAIL = "EMAIL"
    MOBILE = "MOBILE"
    CONTACT = "CONTACT"
    DOB = "DOB"
    ORG_ID = "ORG_ID"
    PERSON_TYPE = "PERSON_TYPE"
    ADDRESS = "ADDRESS"
    IP = "IP"
    FREE_TEXT = "FREE_TEXT"
    FILE_NAME = "FILE_NAME"
    GOVT_ID = "GOVT_ID"
    GENERIC = "GENERIC"


#: The number each type is written into a ciphertext envelope under, byte 3 of
#: the header. Mirrors `TYPE_IDS` in the service and is checked against it by
#: the same test that checks the enum. It is what lets a consumer holding a
#: sealed value - and nothing else - ask for it back under the right type.
TYPE_IDS: dict[int, DataType] = {
    1: DataType.NAME,
    2: DataType.EMAIL,
    3: DataType.MOBILE,
    4: DataType.CONTACT,
    5: DataType.DOB,
    6: DataType.ORG_ID,
    7: DataType.PERSON_TYPE,
    8: DataType.ADDRESS,
    9: DataType.IP,
    10: DataType.FREE_TEXT,
    11: DataType.FILE_NAME,
    12: DataType.GOVT_ID,
    13: DataType.GENERIC,
}


#: What every sealed value begins with. One constant, so "is this
#: ciphertext" is the same question everywhere it is asked.
PREFIX = "SE::"


def type_of(sealed: str) -> DataType | None:
    """The data type a sealed value was written as, read off its envelope.

    `SE::` + base64url( 'D' 'K' version type_id nonce ciphertext ). Anything
    that does not parse as that is not ours, and the answer is None.
    """
    import base64

    if not sealed.startswith(PREFIX):
        return None
    try:
        head = base64.urlsafe_b64decode(sealed[4:12] + "==")[:4]
    except (ValueError, TypeError):
        return None
    if len(head) < 4 or head[:2] != b"DK":
        return None
    return TYPE_IDS.get(head[3])


#: Table to {column: type}. Written once, read back whole, never searched -
#: so a randomised ciphertext costs nothing but the decryption.
ENCRYPTED_FIELDS: dict[str, dict[str, DataType]] = {
    "auth_user": {
        "full_name": DataType.NAME,
        "organization_id": DataType.ORG_ID,
        # Sealed since 0028, when each got a blind index beside it. Sign-in,
        # uniqueness and "which of her contacts is this" all read the index.
        "email": DataType.EMAIL,
        "secondary_email": DataType.EMAIL,
        "mobile": DataType.MOBILE,
        "username": DataType.NAME,
        "dob": DataType.DOB,
    },
    "nomination": {
        "nominee_name": DataType.NAME,
        "nominee_email": DataType.EMAIL,
        "nominee_mobile": DataType.MOBILE,
    },
    "rights_request": {
        "submitted_name": DataType.NAME,
        "submitted_contact": DataType.CONTACT,
        "request_text": DataType.FREE_TEXT,
        "verification_note": DataType.FREE_TEXT,
        "refusal_reason": DataType.FREE_TEXT,
        "remedy_text": DataType.FREE_TEXT,
        "response_text": DataType.FREE_TEXT,
        # Why an office moved the request to the other (0055).
        "transfer_reason": DataType.FREE_TEXT,
    },
    "rights_request_holder": {
        "responder_name": DataType.NAME,
        "responder_contact": DataType.CONTACT,
        "instruction": DataType.FREE_TEXT,
        # `brief` is not here: it is jsonb, a structured scope summary the
        # holder reads, and it is derived from rows that are sealed themselves.
        "return_summary": DataType.FREE_TEXT,
        "sent_back_reason": DataType.FREE_TEXT,
    },
    # Retention reviews (0076, ADR 0047): what a holder wrote about why data
    # was anonymised or kept, a send-back's reason, the officer's closing note,
    # and the evidence's file name.
    "retention_action": {
        "reason": DataType.FREE_TEXT,
        "sent_back_reason": DataType.FREE_TEXT,
        "evidence_name": DataType.FILE_NAME,
    },
    "retention_review": {
        "close_note": DataType.FREE_TEXT,
    },
    # Why a consent link's expiry or use limit changed (0077).
    "consent_link_change": {
        "reason": DataType.FREE_TEXT,
    },
    "rights_ticket_message": {
        "body": DataType.FREE_TEXT,
        "evidence_name": DataType.FILE_NAME,
    },
    "rights_response_file": {
        "file_name": DataType.FILE_NAME,
    },
    # A breach's people from a list somebody sent us (0045): the contacts with
    # no account, and the name of the file they came in.
    "breach_contact": {
        "full_name": DataType.NAME,
        "email": DataType.EMAIL,
        "mobile": DataType.MOBILE,
    },
    "breach_upload": {
        "file_name": DataType.FILE_NAME,
    },
    # Who the office copies a message to (0046): a team mailbox, or a person's.
    "message_copy": {
        "address": DataType.EMAIL,
    },
    # A document the requester sent with the request (0043): its name may
    # name her, or somebody else.
    "rights_request_attachment": {
        "file_name": DataType.FILE_NAME,
    },
    # Why the office stopped an erasure: a matter, a regulator, a court. Sealed
    # like every other reason the office writes (S2-03).
    "legal_hold": {
        "reason": DataType.FREE_TEXT,
    },
    # The breach register (S3-01). Every narrative the office writes about a
    # breach may name somebody - who caused it, whose laptop, which account -
    # so every one is sealed, like every other reason the office writes. The
    # finding on who caused it above all: it may name an employee.
    "breach": {
        "title": DataType.FREE_TEXT,
        "location_detail": DataType.FREE_TEXT,
        # What is known when it is logged (0047): any may name a person or a
        # company.
        "origin": DataType.FREE_TEXT,
        "discovery": DataType.FREE_TEXT,
        "affected_systems": DataType.FREE_TEXT,
        "incident_details": DataType.FREE_TEXT,
        "impact_scale": DataType.FREE_TEXT,
        "countries_involved": DataType.FREE_TEXT,
        "data_nature": DataType.FREE_TEXT,
        "subject_types": DataType.FREE_TEXT,
        "entities_involved": DataType.FREE_TEXT,
        "third_parties": DataType.FREE_TEXT,
        # Why it was reassigned to this office (0073).
        "transfer_reason": DataType.FREE_TEXT,
    },
    # An incident reported through the public link (0058): who, and what they
    # said, on the same terms as the same words on `breach`.
    "incident_report": {
        "reporter_name": DataType.NAME,
        "reporter_email": DataType.EMAIL,
        "title": DataType.FREE_TEXT,
        "origin": DataType.FREE_TEXT,
        "discovery": DataType.FREE_TEXT,
        "affected_systems": DataType.FREE_TEXT,
        "incident_details": DataType.FREE_TEXT,
        "impact_scale": DataType.FREE_TEXT,
        "countries_involved": DataType.FREE_TEXT,
        "data_nature": DataType.FREE_TEXT,
        "subject_types": DataType.FREE_TEXT,
        "entities_involved": DataType.FREE_TEXT,
        "third_parties": DataType.FREE_TEXT,
        "dismissal_reason": DataType.FREE_TEXT,
    },
    # A report on a breach (0059): the words are the office's, and may name
    # anybody until they are corrected.
    "breach_report_section": {
        "body": DataType.FREE_TEXT,
    },
    # The organisation's board: a person's name and address (0058).
    "breach_board_recipient": {
        "full_name": DataType.NAME,
        "email": DataType.EMAIL,
    },
    # Management told of a report nobody has taken up (0073).
    "breach_escalation_recipient": {
        "full_name": DataType.NAME,
        "email": DataType.EMAIL,
    },
    "breach_status_history": {
        "reason": DataType.FREE_TEXT,
    },
    "breach_determination": {
        "reasoning": DataType.FREE_TEXT,
    },
    "breach_assessment": {
        "nature_extent": DataType.FREE_TEXT,
        "likely_impact": DataType.FREE_TEXT,
        "consequences": DataType.FREE_TEXT,
        "circumstances": DataType.FREE_TEXT,
        "mitigation": DataType.FREE_TEXT,
        "protective_steps": DataType.FREE_TEXT,
        "caused_by_findings": DataType.FREE_TEXT,
        "remedial_measures": DataType.FREE_TEXT,
        "contact_point": DataType.FREE_TEXT,
    },
    "breach_obligation_event": {
        "note": DataType.FREE_TEXT,
        # Whom the organisation's board was told through (S3-07): a person.
        "reported_to": DataType.FREE_TEXT,
    },
    "breach_affected_revision": {
        "note": DataType.FREE_TEXT,
    },
    # Breach tickets (S3-08): what a holder is asked, what they say, the thread.
    "breach_ticket": {
        "instruction": DataType.FREE_TEXT,
    },
    "breach_ticket_event": {
        "summary": DataType.FREE_TEXT,
        "reason": DataType.FREE_TEXT,
    },
    "breach_ticket_message": {
        "body": DataType.FREE_TEXT,
        "evidence_name": DataType.FILE_NAME,
    },
    # A file kept with an incident (2026-10-06): its name, and a few words on
    # what it is - either may name a person.
    "breach_attachment": {
        "file_name": DataType.FILE_NAME,
        "note": DataType.FREE_TEXT,
    },
    # What every affected person is told (S3-03). Sealed with the rest: it
    # repeats the assessment, and a draft may name somebody before it is fixed.
    "breach_notice": {
        "what_happened": DataType.FREE_TEXT,
        "consequences": DataType.FREE_TEXT,
        "measures": DataType.FREE_TEXT,
        "protective_steps": DataType.FREE_TEXT,
        "contact": DataType.FREE_TEXT,
    },
    "consent_artefact": {
        "ip_address": DataType.IP,
    },
    "processor_respondent": {
        "name": DataType.NAME,
        "contact": DataType.CONTACT,
    },
    "person_type_history": {
        "reason": DataType.FREE_TEXT,
    },
    "delegation": {
        "reason": DataType.FREE_TEXT,
    },
    "project_processor": {
        "decision_reason": DataType.FREE_TEXT,
    },
    "project_status_history": {
        "reason": DataType.FREE_TEXT,
    },
    "import_batch": {
        "file_name": DataType.FILE_NAME,
    },
    # How an office is reached (0051): a person's address or number as often
    # as a shared one.
    "office": {
        "contact": DataType.CONTACT,
    },
}

#: The sealed columns the platform finds rows by, and the blind index beside
#: each. A lookup compares the index; the value is opened only to send to it.
#: Before 0028 these stayed plaintext, for the reason each line still gives.
BLIND_INDEXED: dict[str, dict[str, str]] = {
    "auth_user": {
        "email": "email_hash",
        "secondary_email": "secondary_email_hash",
        "mobile": "mobile_hash",
        "username": "username_hash",
        "organization_id": "organization_id_hash",
    },
    "nomination": {
        "nominee_email": "nominee_email_hash",
        "nominee_mobile": "nominee_mobile_hash",
    },
    "rights_request": {
        "submitted_contact": "submitted_contact_hash",
    },
    # A breach's contact with no account (0045): listed once per breach.
    "breach_contact": {
        "email": "email_hash",
        "mobile": "mobile_hash",
    },
    # A copy address, listed once per message (0046).
    "message_copy": {
        "address": "address_hash",
    },
    # An address on the organisation's board, listed once (0058).
    "breach_board_recipient": {
        "email": "email_hash",
    },
    # An address on the escalation list, listed once (0073).
    "breach_escalation_recipient": {
        "email": "email_hash",
    },
    # The address a report from the public link came from: a rights request
    # finds a dismissed report by it (0065). The same index as auth_user.email.
    "incident_report": {
        "reporter_email": "reporter_email_hash",
    },
}

#: Columns that also carry a *substring* index: `<column>_ngrams`, a text
#: array of hashed three-character runs with a GIN index on it, so staff can
#: search by part of a name again.
#:
#: Three columns, and the shortness of the list is the point. A set of runs
#: leaks letter statistics that a single hash does not - with enough rows a
#: common name can be recovered from it without the key - so a column earns
#: one only where somebody genuinely types part of a value into a search box
#: and the alternative is that they cannot do their job:
#:
#: * `auth_user.full_name` - the staff register and the audit trail's "who
#:   was this about" picker.
#: * `rights_request.submitted_name` - the name on a request that has not
#:   been matched to an account yet, which is exactly when it is searched for.
#: * `nomination.nominee_name` - finding the nomination somebody is asking
#:   about on the phone.
#:
#: A contact is never here: it is searched whole, through the exact hash,
#: which leaks nothing but equality. Neither is free text - a request's words
#: are read on the request, not searched across the register.
NGRAM_INDEXED: dict[str, dict[str, str]] = {
    "auth_user": {"full_name": "full_name_ngrams"},
    "rights_request": {"submitted_name": "submitted_name_ngrams"},
    "nomination": {"nominee_name": "nominee_name_ngrams"},
}

#: Personal columns that are not sealed, each with the reason. Empty since
#: 0028 for the lookup columns - they have their indexes now - and kept as a
#: structure so the next column that cannot be sealed has somewhere to be
#: written down rather than quietly omitted.
LOOKUP_FIELDS: dict[str, dict[str, str]] = {
    "auth_user": {
        "minor_until": "the date a person stops being a child under s.9; a date "
        "comparison in SQL, and it says nothing but that date",
    },
}


def fields_for(table: str) -> dict[str, DataType]:
    """The key mapping for a table, in the shape the service's API takes."""
    return dict(ENCRYPTED_FIELDS.get(table, {}))
