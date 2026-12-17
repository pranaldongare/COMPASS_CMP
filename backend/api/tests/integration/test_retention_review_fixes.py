"""Retention: the gaps the platform review found (2026-12-17).

* A legal hold on an asset collected under her consent keeps her out of the
  review, as a hold on her does.
* A purpose withdrawn ends where it stopped being granted, not at whatever
  artefact heads the chain now.
* A lapse reaches the assets collected under every artefact of the chain, not
  only those pointing at its head.
"""

from __future__ import annotations

from typing import Any

import pytest

from cmp.db.sql import fetch_all
from cmp.domain.retention import service
from cmp.tasks.maintenance.retention import LAPSED
from tests.integration.test_retention_reviews import (
    _asset,
    _consent,
    _ours,
    _purpose,
    _uid,
    _withdraw,
)

pytestmark = pytest.mark.integration


async def _artefacts(conn: Any, seeded: dict[str, Any]) -> list[dict[str, Any]]:
    """Her artefacts on the test notice, oldest first."""
    return await fetch_all(
        conn,
        """SELECT consent_id, affirmative_action_at FROM consent_artefact
            WHERE auth_user_id = %s AND notice_id = %s ORDER BY consent_id""",
        (seeded["subject"]["id"], seeded["notice"]["notice_id"]),
    )


async def test_a_hold_on_an_asset_of_hers_keeps_her_out_of_the_review(
    conn: Any, seeded: dict[str, Any], sent: list[Any]
) -> None:
    await _purpose(conn, validity=None, retention="5 days")
    consent = await _consent(conn, seeded)
    await _asset(conn, seeded, int(consent["consent_id"]))
    await _withdraw(conn, seeded, consent)
    # The hold is on the footage, collected under the first artefact; the
    # review names the withdrawal that heads the chain now.
    await conn.execute(
        """INSERT INTO legal_hold (asset_id, reason, placed_by, office_id)
           SELECT ac.asset_id, 'Litigation', %s,
                  (SELECT office_id FROM office WHERE office_code = 'rnd')
             FROM asset_consent ac WHERE ac.consent_id = %s""",
        (_uid(seeded, "dpo"), consent["consent_id"]),
    )
    await service.daily(conn)
    review = await _ours(conn, seeded, "retention")
    assert review["held"] == 1 and review["people"] == 0


async def test_a_withdrawn_purpose_ends_where_it_stopped_being_granted(
    conn: Any, seeded: dict[str, Any], sent: list[Any]
) -> None:
    await _purpose(conn, validity=None, retention="5 days")
    consent = await _consent(conn, seeded)
    await _withdraw(conn, seeded, consent)
    first, stopped = (await _artefacts(conn, seeded))[-2:]
    assert first["consent_id"] == consent["consent_id"]
    # A later artefact that grants nothing either: the end is still the first
    # withdrawal.
    head = await (
        await conn.execute(
            "SELECT consent_uuid::text AS consent_uuid FROM consent_artefact WHERE consent_id = %s",
            (stopped["consent_id"],),
        )
    ).fetchone()
    await _withdraw(conn, seeded, dict(head))
    latest = (await _artefacts(conn, seeded))[-1]
    assert latest["affirmative_action_at"] != stopped["affirmative_action_at"]

    await service.daily(conn)
    member = await (
        await conn.execute(
            """SELECT m.due_at, m.ended_by, pu.retention_period
                 FROM retention_review_person m JOIN purpose pu ON pu.purpose_id = m.purpose_id
                WHERE m.kind = 'retention' AND m.consent_id = %s""",
            (latest["consent_id"],),
        )
    ).fetchone()
    assert member is not None and member["ended_by"] == "withdrawal"
    assert member["due_at"] == stopped["affirmative_action_at"] + member["retention_period"]


async def test_a_lapse_reaches_assets_collected_under_an_earlier_artefact(
    conn: Any, seeded: dict[str, Any]
) -> None:
    await _purpose(conn, validity="-1 day", retention="10 years")
    await conn.execute(
        "UPDATE purpose SET lapse_behaviour = 'quarantine' WHERE purpose_code = 'P-TEST'"
    )
    consent = await _consent(conn, seeded)
    await _asset(conn, seeded, int(consent["consent_id"]))
    renewed = await _consent(conn, seeded)
    assert renewed["consent_id"] != consent["consent_id"]
    chain = await fetch_all(
        conn,
        """SELECT 1 FROM consent_artefact WHERE consent_id = %s AND supersedes_consent_id = %s""",
        (renewed["consent_id"], consent["consent_id"]),
    )
    assert chain, "the second consent supersedes the first"

    rows = await fetch_all(
        conn,
        f"SELECT * FROM ({LAPSED.replace('LIMIT 5000', '')}) l WHERE l.consent_id = %s",
        (consent["consent_id"],),
    )
    assert len(rows) == 1 and rows[0]["lapse_behaviour"] == "quarantine"
