"""Seal what was written before sealing was on.

`seal()` runs on write, so a column is ciphertext only from the day the key
service was switched on. Everything before that is plaintext, and the read path
tolerates both - which is what made the switch safe to make and is also why
nothing forces this to run. It should run once after every column joins
ENCRYPTED_FIELDS, and it can run again at any time: a row already sealed is
skipped, so it is idempotent.

For each sealed column it walks the rows whose value is present and not yet
`SE::`, in batches, and writes the sealed value back. For a column with a blind
index beside it, the index is recomputed from the plaintext in the same
UPDATE, so a row is never left with a value nobody can find.

    python scripts/reseal.py            # do it
    python scripts/reseal.py --check    # report only; exit 1 if anything is unsealed
    python scripts/reseal.py --table auth_user

Refuses to run against the key service switched off: sealing needs it, and a
"reseal" that wrote plaintext back would be a no-op that reported success.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from typing import Any

from cmp.core.config import settings
from cmp.core.logging import configure_logging, get_logger
from cmp.db.pool import close_pool, open_pool, transaction
from cmp.db.sql import fetch_all
from cmp.infrastructure.dkms import encrypt_records
from cmp.infrastructure.dkms.blind import index_of
from cmp.infrastructure.dkms.fields import BLIND_INDEXED, ENCRYPTED_FIELDS

log = get_logger("cmp.reseal")

PRIMARY_KEY = {
    "auth_user": "id",
    "nomination": "nomination_id",
    "rights_request": "request_id",
    "rights_request_holder": "holder_id",
    "rights_ticket_message": "message_id",
    "rights_response_file": "file_id",
    "consent_artefact": "consent_id",
    "processor_respondent": "respondent_id",
    "person_type_history": "history_id",
    "delegation": "delegation_id",
    "project_processor": "project_processor_id",
    "project_status_history": "history_id",
    "import_batch": "batch_id",
    "legal_hold": "hold_id",
    "breach": "breach_id",
    "breach_status_history": "history_id",
    "breach_determination": "determination_id",
    "breach_assessment": "assessment_id",
    "breach_obligation_event": "event_id",
    "breach_affected_revision": "revision_id",
    "breach_notice": "notice_id",
    "breach_ticket": "ticket_id",
    "breach_ticket_event": "event_id",
    "breach_ticket_message": "message_id",
    "breach_attachment": "attachment_id",
    "breach_board_recipient": "recipient_id",
    "breach_escalation_recipient": "recipient_id",
    "breach_contact": "contact_id",
    "breach_report_section": "section_id",
    "breach_upload": "upload_id",
    "retention_review": "review_id",
    "retention_action": "action_id",
    "consent_link_change": "change_id",
    "incident_report": "report_id",
    "message_copy": "copy_id",
    "office": "office_id",
    "rights_request_attachment": "attachment_id",
}

#: What kind of blind index each indexed column takes.
INDEX_KIND = {
    "email": "email",
    "secondary_email": "email",
    "mobile": "mobile",
    "username": "username",
    "organization_id": "text",
    "nominee_email": "email",
    "nominee_mobile": "mobile",
    "submitted_contact": "contact",
    # A copy address (0046) and a reporter's (0065), each hashed as an email.
    "address": "email",
    "reporter_email": "email",
}

BATCH = 200


async def unsealed_count(conn: Any, table: str, column: str) -> int:
    row = await fetch_all(
        conn,
        f"SELECT count(*) AS n FROM {table} "
        f"WHERE {column} IS NOT NULL AND {column} NOT LIKE 'SE::%%'",
    )
    return int(row[0]["n"])


#: Tables whose rows may never be edited, by trigger, and the trigger that says
#: so. Sealing changes how a value is stored and nothing about what it says, so
#: the operator running this may set the rule aside for the duration of the
#: transaction - and only then: DDL is transactional, and the trigger is back
#: before anyone else can see the table.
APPEND_ONLY = {
    "rights_ticket_message": "trg_ticket_message_append_only",
    "consent_artefact": "trg_consent_append_only",
    "project_status_history": "trg_project_history_append_only",
    "person_type_history": "trg_person_type_history_append_only",
    # Not append-only, but its reason is fixed once placed (0031); a value
    # written before sealing was on can only be sealed with the trigger off.
    "legal_hold": "trg_legal_hold_release_only",
    # The breach register (0034): the breach changes only its status, and
    # everything under it is append-only. Every value there was sealed when it
    # was written, so these are here for completeness rather than for rows.
    "breach": "trg_breach_status_only",
    "breach_status_history": "trg_breach_status_history_append_only",
    "breach_determination": "trg_breach_determination_append_only",
    "breach_assessment": "trg_breach_assessment_append_only",
    "breach_obligation_event": "trg_breach_obligation_event_append_only",
    "breach_affected_revision": "trg_breach_affected_revision_append_only",
    "breach_notice": "trg_breach_notice_frozen",
    # Breach tickets (0040): the ticket changes only its read markers; its
    # events and thread are append-only. Sealed when written, like the rest.
    "breach_ticket": "trg_breach_ticket_read_only",
    "breach_ticket_event": "trg_breach_ticket_event_append_only",
    "breach_ticket_message": "trg_breach_ticket_message_append_only",
    # Append-only like the rest, and sealed when written (0042, 0043, 0045).
    "breach_attachment": "trg_breach_attachment_append_only",
    "breach_contact": "trg_breach_contact_append_only",
    "breach_upload": "trg_breach_upload_append_only",
    "rights_request_attachment": "trg_rights_request_attachment_append_only",
    # What was reported stays as it was said (0058), but for a dismissed
    # report's reporter, erased once under a rights request (0065); a finalised
    # report's words do not change (0059). Sealed when written, like the rest.
    "incident_report": "trg_incident_report_outcome_once",
    "breach_report_section": "trg_breach_report_section_frozen",
    # An entry on the board's list is written once, and only its removal and
    # its mark change after (0064). Sealed when written, like the rest.
    "breach_board_recipient": "trg_breach_board_recipient_read_only",
}


async def reseal_column(conn: Any, table: str, column: str, *, check: bool) -> int:
    pk = PRIMARY_KEY[table]
    total = 0
    if not check and table in APPEND_ONLY:
        await conn.execute(f"ALTER TABLE {table} DISABLE TRIGGER {APPEND_ONLY[table]}")
    while True:
        rows = await fetch_all(
            conn,
            f"""SELECT {pk} AS pk, {column} AS value FROM {table}
                 WHERE {column} IS NOT NULL AND {column} NOT LIKE 'SE::%%'
                 ORDER BY {pk} LIMIT {BATCH}""",
        )
        if not rows:
            if table in APPEND_ONLY and not check:
                await conn.execute(f"ALTER TABLE {table} ENABLE TRIGGER {APPEND_ONLY[table]}")
            return total
        if check:
            return total + await unsealed_count(conn, table, column)

        sealed = await encrypt_records(
            [{column: str(r["value"])} for r in rows], {column: ENCRYPTED_FIELDS[table][column]}
        )
        idx_col = BLIND_INDEXED.get(table, {}).get(column)
        for row, out in zip(rows, sealed, strict=True):
            if idx_col:
                await conn.execute(
                    f"UPDATE {table} SET {column} = %s, {idx_col} = %s WHERE {pk} = %s",
                    (out[column], index_of(INDEX_KIND[column], str(row["value"])), row["pk"]),  # type: ignore[arg-type]
                )
            else:
                await conn.execute(
                    f"UPDATE {table} SET {column} = %s WHERE {pk} = %s",
                    (out[column], row["pk"]),
                )
        total += len(rows)
        log.info("reseal.batch", table=table, column=column, rows=len(rows))


async def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check", action="store_true", help="report unsealed rows and change nothing"
    )
    parser.add_argument("--table", help="one table only")
    args = parser.parse_args(argv)

    if not settings.dkms_enabled:
        print("DKMS_ENABLED is false: nothing can be sealed. Refusing.", file=sys.stderr)
        return 2

    configure_logging()
    await open_pool()
    unsealed_total = 0
    try:
        for table, columns in ENCRYPTED_FIELDS.items():
            if args.table and table != args.table:
                continue
            for column in columns:
                async with transaction() as conn:
                    n = await reseal_column(conn, table, column, check=args.check)
                if n:
                    unsealed_total += n
                    verb = "unsealed" if args.check else "sealed"
                    print(f"{table}.{column:<24} {n:>6} rows {verb}")
    finally:
        await close_pool()

    if args.check:
        print(
            f"\n{unsealed_total} plaintext values in sealed columns"
            if unsealed_total
            else "\nevery sealed column is ciphertext"
        )
        return 1 if unsealed_total else 0
    print(f"\n{unsealed_total} values sealed")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main(sys.argv[1:])))
