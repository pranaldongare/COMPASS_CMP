"""Closing one site stops collection there and nowhere else (testing, 2026-12-11).

Deactivating a site revoked every live link on its project, so closing one
campus silently stopped collection at all the others.
"""

from __future__ import annotations

from typing import Any

import pytest

from cmp.core.errors import Conflict
from cmp.core.permissions import Role
from cmp.db.sql import fetch_one
from cmp.domain.projects import service

pytestmark = pytest.mark.asyncio


async def _link_status(conn: Any, link_id: int) -> str:
    row = await fetch_one(conn, "SELECT status FROM consent_link WHERE link_id = %s", (link_id,))
    assert row is not None
    return str(row["status"])


async def _second_site_with_link(conn: Any, seeded: dict[str, Any]) -> tuple[str, int]:
    site = await fetch_one(
        conn,
        """INSERT INTO project_site (project_id, site_label, location, processor_id)
           VALUES (%s, 'Second Site', 'Nashik', %s) RETURNING site_id, site_uuid""",
        (seeded["project"]["project_id"], seeded["processors"]["external"]["processor_id"]),
    )
    assert site is not None
    link = await fetch_one(
        conn,
        """INSERT INTO consent_link (notice_id, site_id, token, expires_at, created_by)
           VALUES (%s, %s, 'test-token-second-site-000000000', now() + interval '7 days', %s)
           RETURNING link_id""",
        (seeded["notice"]["notice_id"], site["site_id"], seeded["users"]["dpo"]["id"]),
    )
    assert link is not None
    return str(site["site_uuid"]), int(link["link_id"])


async def test_only_the_sites_own_links_are_revoked(conn: Any, seeded: dict[str, Any]) -> None:
    second_uuid, second_link = await _second_site_with_link(conn, seeded)
    revoked = await service.deactivate_site(
        conn, second_uuid, role=Role.DPO, actor_id=seeded["users"]["dpo"]["id"]
    )
    assert revoked == 1
    assert await _link_status(conn, second_link) == "revoked"
    assert await _link_status(conn, int(seeded["link"]["link_id"])) == "active"


async def test_a_deactivated_site_is_neither_closed_twice_nor_edited(
    conn: Any, seeded: dict[str, Any]
) -> None:
    second_uuid, _ = await _second_site_with_link(conn, seeded)
    dpo = seeded["users"]["dpo"]["id"]
    await service.deactivate_site(conn, second_uuid, role=Role.DPO, actor_id=dpo)
    with pytest.raises(Conflict):
        await service.deactivate_site(conn, second_uuid, role=Role.DPO, actor_id=dpo)
    with pytest.raises(Conflict):
        await service.update_site(
            conn, second_uuid, role=Role.DPO, user_id=dpo, site_label="Renamed", location=None
        )


async def test_an_active_site_can_be_renamed(conn: Any, seeded: dict[str, Any]) -> None:
    updated = await service.update_site(
        conn,
        str(seeded["site"]["site_uuid"]),
        role=Role.DPO,
        user_id=seeded["users"]["dpo"]["id"],
        site_label="Pune Campus B",
        location="Hinjewadi, Pune",
    )
    assert updated["site_label"] == "Pune Campus B"
    assert updated["location"] == "Hinjewadi, Pune"
