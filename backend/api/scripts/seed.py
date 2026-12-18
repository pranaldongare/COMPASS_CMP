"""Seed a new deployment: the first administrator and the system configuration.

Creates

* **the administrator** - the one account a fresh database needs, so somebody
  can sign in to the console and provision everyone else (Users -> Provision
  account), where each act is audited and attributable;
* **processors and their data sources** - who collects, and whether they are
  us or a third party;
* **purposes** - what data is collected for, on what lawful basis, for how
  long.

Projects, notices and consent links are not seeded: the DPO creates them in
the console.

The configuration is data in the tables below: edit a table and re-run, and
the database comes back into line. Re-running never duplicates anything. Once
any administrator exists, no other is created; the configuration is still
brought into line.

    python scripts/seed.py --email admin@your-org.example --name "Full Name"

The password is read from `CMP_ADMIN_PASSWORD`, or prompted for. It is never
an argument: arguments end up in shell history and in `ps`.
"""

from __future__ import annotations

import argparse
import asyncio
import getpass
import os
import sys
from datetime import date, timedelta
from typing import Any

from cmp.core.context import RequestContext, use_context
from cmp.core.logging import configure_logging, get_logger
from cmp.core.security import hash_password
from cmp.db.pool import close_pool, open_pool, transaction
from cmp.db.redis import close_redis, open_redis
from cmp.db.repositories import users as user_repo
from cmp.db.sql import fetch_one
from cmp.domain.audit import service as audit

log = get_logger("cmp.seed")

MIN_PASSWORD_LENGTH = 12

# =============================================================================
#  Processors and their data sources
# =============================================================================
#
# `is_in_house` is the one field routing reads. A third party's approved
# project goes to a DCO Admin, who picks its sources; an in-house one goes
# back to its R&D owner. No rule reads a name, so a new team is a row here.
#
# Field values must be the database's own:
#   type           lab | tool | other
#   source_role    identity | collection | both
#   exchange_mode  file_export | file_import | manual_upload | api
#   authoritative  data-category codes (see DATA CATEGORIES below)

PROCESSORS: list[dict[str, Any]] = [
    {
        "legal_name": "Pune Motion Lab Pvt Ltd",
        "type": "lab",
        "contract_ref": "CTR-2026-0091",
        "security_confirmed_at": date(2026, 1, 15),
        "is_in_house": False,
        "location_country": "IN",
        "sources": [
            {
                "source_code": "SRC-PUNE-01",
                "name": "Pune Motion Lab capture rig",
                "source_role": "collection",
                "exchange_mode": "file_import",
                "id_scheme": "lab-local",
                "authoritative": ["facial_image", "gait_video"],
            },
        ],
    },
    {
        "legal_name": "SEED",
        "type": "lab",
        "contract_ref": "CTR-2026-0114",
        "security_confirmed_at": date(2026, 1, 15),
        "is_in_house": False,
        "location_country": "IN",
        "sources": [
            {
                "source_code": "SRC-SEED-CIT",
                "name": "CIT",
                "source_role": "collection",
                "exchange_mode": "manual_upload",
                "id_scheme": "seed-campus",
                "authoritative": ["facial_image", "gait_video"],
            },
            {
                "source_code": "SRC-SEED-VIT",
                "name": "VIT",
                "source_role": "collection",
                "exchange_mode": "manual_upload",
                "id_scheme": "seed-campus",
                "authoritative": ["facial_image", "gait_video"],
            },
        ],
    },
    {
        "legal_name": "SRIB",
        "type": "other",
        # An in-house team has no contract with itself. The column is NOT NULL,
        # so it says why rather than sitting empty.
        "contract_ref": "in-house - no processor contract",
        "security_confirmed_at": date(2026, 1, 15),
        "is_in_house": True,
        "location_country": "IN",
        "sources": [
            {
                "source_code": "SRC-SRIB-SE",
                "name": "SE",
                "source_role": "collection",
                "exchange_mode": "manual_upload",
                "id_scheme": "srib-employee",
                "authoritative": ["facial_image", "gait_video"],
            },
            {
                "source_code": "SRC-SRIB-VOICE",
                "name": "Voice",
                "source_role": "collection",
                "exchange_mode": "manual_upload",
                "id_scheme": "srib-employee",
                "authoritative": ["voice_recording"],
            },
        ],
    },
]

# =============================================================================
#  Purposes
# =============================================================================
#
# Field values must be the database's own:
#   lawful_basis      consent_s6 | legitimate_use_s7
#   retention_basis   statutory | contractual | business_policy
#   erasure_trigger   withdrawal | purpose_served | period_elapsed | inactivity
#   lapse_behaviour   quarantine | erase | none
#   data_categories   name, email, mobile, postal_address, date_of_birth,
#                     gender, government_id, employee_id, facial_image,
#                     voice_recording, fingerprint, gait_video, health_data,
#                     location, device_identifier, ip_address,
#                     sensor_reading, usage_log

PURPOSES: list[dict[str, Any]] = [
    {
        "purpose_code": "PUR-GAIT-TRAIN",
        "name": "Gait model training",
        "description": "Building and evaluating gait-based identification models.",
        "uses": "Train, validate and benchmark models. No decisions are made about you.",
        "lawful_basis": "consent_s6",
        "data_categories": ["facial_image", "gait_video", "name", "mobile"],
        "retention_days": 1095,
        "retention_basis": "business_policy",
        "erasure_trigger": "withdrawal",
        "consent_validity_days": 730,
        "lapse_behaviour": "quarantine",
        "cross_border_permitted": False,
        "permitted_for_minors": False,
    },
    {
        "purpose_code": "PUR-QUALITY",
        "name": "Recording quality assurance",
        "description": "Checking that recordings are usable before they enter the dataset.",
        "uses": "Manual and automated review of recording quality.",
        "lawful_basis": "consent_s6",
        "data_categories": ["facial_image", "gait_video"],
        "retention_days": 365,
        "retention_basis": "business_policy",
        "erasure_trigger": "withdrawal",
        "consent_validity_days": 730,
        "lapse_behaviour": "quarantine",
        "cross_border_permitted": False,
        "permitted_for_minors": False,
    },
]

# =============================================================================
#  Seeding - each step brings the database into line with a table above
# =============================================================================


async def seed_admin(
    conn: Any, *, email: str, full_name: str, employee_id: str | None, password: str | None
) -> tuple[int, bool]:
    """The first administrator, through the repository so the personal columns
    are sealed and indexed on the way in. Audited like any provisioning, with
    no actor: nobody was signed in.

    Returns (admin id, created). An existing administrator is left as it is,
    its password included."""
    existing = await fetch_one(
        conn, "SELECT id FROM auth_user WHERE role = 'admin' ORDER BY id LIMIT 1"
    )
    if existing is not None:
        log.info("seed.admin_exists")
        return int(existing["id"]), False
    if await user_repo.by_email(conn, email) is not None:
        sys.exit(f"An account already exists for {email}, and it is not an administrator.")
    if password is None:
        sys.exit("No password given.")
    row = await user_repo.create(
        conn,
        full_name=full_name,
        email=email,
        role="admin",
        username=email.split("@")[0],
        organization_id=employee_id,
        person_type="employee",
        status="active",
        password_hash=hash_password(password),
    )
    await audit.record(
        conn,
        event=audit.Event.USER_CREATED,
        entity_type="auth_user",
        entity_id=int(row["id"]),
        subject_user_id=int(row["id"]),
        actor_user_id=None,
        detail={"role": "admin", "via": "scripts/seed.py", "bootstrap": True},
    )
    log.info("seed.admin_created")
    return int(row["id"]), True


async def seed_processors(conn: Any) -> None:
    """Every processor and source in PROCESSORS, created or brought into line.

    Idempotent on `legal_name`, which carries no
    unique constraint - two organisations may genuinely share a name, and the
    seed should not be the thing that decides they cannot.
    """
    for p in PROCESSORS:
        proc = await fetch_one(
            conn,
            """WITH existing AS (
                 UPDATE processor
                    SET type = %(type)s::processor_type,
                        contract_ref = %(contract_ref)s,
                        security_confirmed_at = %(security_confirmed_at)s,
                        is_in_house = %(is_in_house)s,
                        location_country = %(location_country)s
                  WHERE legal_name = %(legal_name)s
                 RETURNING processor_id
               ), created AS (
                 INSERT INTO processor (legal_name, type, contract_ref,
                                        security_confirmed_at, is_in_house,
                                        location_country)
                 SELECT %(legal_name)s, %(type)s::processor_type, %(contract_ref)s,
                        %(security_confirmed_at)s, %(is_in_house)s, %(location_country)s
                  WHERE NOT EXISTS (SELECT 1 FROM existing)
                 RETURNING processor_id
               )
               SELECT processor_id FROM created UNION ALL SELECT processor_id FROM existing
               LIMIT 1""",
            p,
        )
        assert proc is not None
        for s in p["sources"]:
            await fetch_one(
                conn,
                """INSERT INTO data_source (source_code, name, source_role, exchange_mode,
                                            id_scheme, processor_id, is_authoritative_for)
                   VALUES (%(source_code)s, %(name)s, %(source_role)s::source_role,
                           %(exchange_mode)s::exchange_mode, %(id_scheme)s,
                           %(processor_id)s, %(authoritative)s)
                   ON CONFLICT (source_code) DO UPDATE
                      SET name = EXCLUDED.name,
                          source_role = EXCLUDED.source_role,
                          exchange_mode = EXCLUDED.exchange_mode,
                          id_scheme = EXCLUDED.id_scheme,
                          processor_id = EXCLUDED.processor_id,
                          is_authoritative_for = EXCLUDED.is_authoritative_for
                   RETURNING source_id, source_uuid, processor_id, name""",
                {**s, "processor_id": proc["processor_id"]},
            )
        log.info(
            "seed.processor",
            name=p["legal_name"],
            in_house=p["is_in_house"],
            sources=len(p["sources"]),
        )


async def seed_purposes(conn: Any, admin_id: int) -> None:
    """Every purpose in PURPOSES, created or brought into line, by code."""
    for p in PURPOSES:
        await fetch_one(
            conn,
            """INSERT INTO purpose (purpose_code, name, description, uses, lawful_basis,
                                    data_categories, retention_period, retention_basis,
                                    erasure_trigger, consent_validity_period,
                                    lapse_behaviour, cross_border_permitted,
                                    permitted_for_minors, status, created_by, office_id)
               VALUES (%(purpose_code)s, %(name)s, %(description)s, %(uses)s,
                       %(lawful_basis)s::lawful_basis, %(data_categories)s,
                       %(retention)s, %(retention_basis)s::retention_basis,
                       %(erasure_trigger)s::erasure_trigger, %(validity)s,
                       %(lapse_behaviour)s::lapse_behaviour, %(cross_border_permitted)s,
                       %(permitted_for_minors)s, 'active', %(admin)s,
                       (SELECT office_id FROM office WHERE office_code = 'rnd'))
               ON CONFLICT (purpose_code) DO UPDATE
                  SET name = EXCLUDED.name,
                      description = EXCLUDED.description,
                      uses = EXCLUDED.uses,
                      data_categories = EXCLUDED.data_categories,
                      retention_period = EXCLUDED.retention_period,
                      retention_basis = EXCLUDED.retention_basis,
                      erasure_trigger = EXCLUDED.erasure_trigger,
                      consent_validity_period = EXCLUDED.consent_validity_period,
                      lapse_behaviour = EXCLUDED.lapse_behaviour,
                      cross_border_permitted = EXCLUDED.cross_border_permitted,
                      permitted_for_minors = EXCLUDED.permitted_for_minors
               RETURNING purpose_id, purpose_uuid, name""",
            {
                **p,
                "retention": timedelta(days=p["retention_days"]),
                "validity": timedelta(days=p["consent_validity_days"]),
                "admin": admin_id,
            },
        )
        log.info("seed.purpose", code=p["purpose_code"])


async def admin_exists() -> bool:
    async with transaction() as conn:
        row = await fetch_one(conn, "SELECT count(*) AS n FROM auth_user WHERE role = 'admin'")
    return bool(row and row["n"])


async def seed(args: argparse.Namespace) -> int:
    await open_pool()
    await open_redis()
    try:
        password: str | None = None
        if not await admin_exists():
            password = os.environ.get("CMP_ADMIN_PASSWORD") or getpass.getpass(
                f"Password for {args.email} (min {MIN_PASSWORD_LENGTH} characters): "
            )
            if len(password) < MIN_PASSWORD_LENGTH:
                sys.stderr.write(f"The password must be {MIN_PASSWORD_LENGTH}+ characters.\n")
                return 1

        with use_context(RequestContext(request_id="seed", ip_address="127.0.0.1")):
            async with transaction() as conn:
                admin_id, created = await seed_admin(
                    conn,
                    email=args.email,
                    full_name=args.name,
                    employee_id=args.employee_id,
                    password=password,
                )
                await seed_processors(conn)
                await seed_purposes(conn, admin_id)
    finally:
        await close_redis()
        await close_pool()

    print("\n" + "=" * 72)
    print("  SEED COMPLETE")
    print("=" * 72)
    if created:
        print(f"  Administrator : {args.email}  (created)")
    else:
        print("  Administrator : already present, left unchanged")
    for p in PROCESSORS:
        whose = "in-house" if p["is_in_house"] else "third party"
        codes = ", ".join(s["source_code"] for s in p["sources"])
        print(f"  Processor     : {p['legal_name']:26} {whose:12} {codes}")
    for p in PURPOSES:
        print(f"  Purpose       : {p['purpose_code']:16} {p['name']}")
    print("=" * 72 + "\n")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Seed the first administrator and configuration.")
    parser.add_argument("--email", required=True, help="the administrator's sign-in email")
    parser.add_argument("--name", required=True, help="full name, as it should appear")
    parser.add_argument("--employee-id", default=None, help="organisation employee ID (optional)")
    args = parser.parse_args()
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    configure_logging()
    return asyncio.run(seed(args))


if __name__ == "__main__":
    raise SystemExit(main())
