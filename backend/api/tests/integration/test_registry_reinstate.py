"""A suspension made by mistake can be undone (testing, 2026-12-11)."""

from __future__ import annotations

from typing import Any

import pytest

from cmp.core.errors import Conflict
from cmp.db.sql import fetch_one
from cmp.domain.registry import service as registry

pytestmark = pytest.mark.asyncio


async def _status(conn: Any, table: str, key: str, uuid: Any) -> str:
    row = await fetch_one(conn, f"SELECT status FROM {table} WHERE {key} = %s", (uuid,))
    assert row is not None
    return str(row["status"])


async def test_a_suspended_processor_takes_projects_again(
    conn: Any, seeded: dict[str, Any]
) -> None:
    uuid = str(seeded["processors"]["external"]["processor_uuid"])
    await registry.suspend_processor(conn, uuid)
    assert await _status(conn, "processor", "processor_uuid", uuid) == "suspended"
    await registry.reinstate_processor(conn, uuid)
    assert await _status(conn, "processor", "processor_uuid", uuid) == "active"
    trail = await fetch_one(
        conn,
        "SELECT count(*) AS n FROM audit_log WHERE event_type = 'processor.reinstated'",
    )
    assert trail is not None and int(trail["n"]) >= 1


async def test_an_active_one_is_not_reinstated(conn: Any, seeded: dict[str, Any]) -> None:
    with pytest.raises(Conflict):
        await registry.reinstate_processor(
            conn, str(seeded["processors"]["external"]["processor_uuid"])
        )


async def test_a_suspended_source_takes_imports_again(conn: Any, seeded: dict[str, Any]) -> None:
    row = await fetch_one(
        conn,
        """INSERT INTO data_source (source_code, name, source_role, exchange_mode, processor_id)
           VALUES ('REINST-1', 'Rig to reinstate', 'collection', 'manual_upload', %s)
           RETURNING source_uuid""",
        (seeded["processors"]["external"]["processor_id"],),
    )
    assert row is not None
    uuid = str(row["source_uuid"])
    await registry.suspend_source(conn, uuid)
    await registry.reinstate_source(conn, uuid)
    assert await _status(conn, "data_source", "source_uuid", uuid) == "active"
