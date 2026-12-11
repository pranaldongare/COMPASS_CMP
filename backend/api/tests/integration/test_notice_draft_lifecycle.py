"""A draft notice can be deleted, and a published one gets a new version
(testing, 2026-12-11)."""

from __future__ import annotations

from typing import Any

import pytest

from cmp.core.errors import Conflict
from cmp.core.permissions import Role
from cmp.db.repositories import notices as repo
from cmp.db.sql import fetch_one
from cmp.domain.notices import service

pytestmark = pytest.mark.asyncio


async def _published(conn: Any, seeded: dict[str, Any]) -> dict[str, Any]:
    notice = await repo.by_uuid(
        conn,
        str(seeded["notice"]["notice_uuid"]),
        role=Role.DPO,
        user_id=seeded["users"]["dpo"]["id"],
    )
    assert notice is not None
    return notice


async def _reload(conn: Any, seeded: dict[str, Any], uuid: Any) -> dict[str, Any] | None:
    return await repo.by_uuid(conn, str(uuid), role=Role.DPO, user_id=seeded["users"]["dpo"]["id"])


async def test_a_new_version_carries_the_text_and_purposes(
    conn: Any, seeded: dict[str, Any]
) -> None:
    source = await _published(conn, seeded)
    draft = await service.new_version(
        conn, source=source, actor_id=seeded["users"]["dpo"]["id"], role=Role.DPO
    )
    assert draft["notice_code"] == source["notice_code"]
    assert draft["version"] == source["version"] + 1
    assert draft["status"] == "draft"
    again = await _reload(conn, seeded, draft["notice_uuid"])
    assert again is not None
    assert again["purpose_count"] == source["purpose_count"] >= 1
    assert again["language_count"] == source["language_count"] >= 1


async def test_one_draft_per_code_at_a_time(conn: Any, seeded: dict[str, Any]) -> None:
    source = await _published(conn, seeded)
    dpo = seeded["users"]["dpo"]["id"]
    await service.new_version(conn, source=source, actor_id=dpo, role=Role.DPO)
    with pytest.raises(Conflict) as raised:
        await service.new_version(conn, source=source, actor_id=dpo, role=Role.DPO)
    assert raised.value.code == "draft_exists"


async def test_a_draft_is_deleted_with_its_text_and_purposes(
    conn: Any, seeded: dict[str, Any]
) -> None:
    source = await _published(conn, seeded)
    dpo = seeded["users"]["dpo"]["id"]
    made = await service.new_version(conn, source=source, actor_id=dpo, role=Role.DPO)
    draft = await _reload(conn, seeded, made["notice_uuid"])
    assert draft is not None
    await service.delete_draft(conn, draft)
    assert await _reload(conn, seeded, made["notice_uuid"]) is None
    left = await fetch_one(
        conn,
        """SELECT (SELECT count(*) FROM notice_language WHERE notice_id = %(id)s)
                + (SELECT count(*) FROM notice_purpose  WHERE notice_id = %(id)s) AS n""",
        {"id": draft["notice_id"]},
    )
    assert left is not None and left["n"] == 0
    trail = await fetch_one(
        conn, "SELECT count(*) AS n FROM audit_log WHERE event_type = 'notice.deleted'"
    )
    assert trail is not None and trail["n"] >= 1
    # And the code is free for the next attempt.
    again = await service.new_version(conn, source=source, actor_id=dpo, role=Role.DPO)
    assert again["version"] == source["version"] + 1


async def test_a_published_notice_is_not_deleted(conn: Any, seeded: dict[str, Any]) -> None:
    with pytest.raises(Conflict) as raised:
        await service.delete_draft(conn, await _published(conn, seeded))
    assert raised.value.code == "notice_not_draft"


async def test_a_draft_is_not_new_versioned(conn: Any, seeded: dict[str, Any]) -> None:
    source = await _published(conn, seeded)
    dpo = seeded["users"]["dpo"]["id"]
    made = await service.new_version(conn, source=source, actor_id=dpo, role=Role.DPO)
    draft = await _reload(conn, seeded, made["notice_uuid"])
    assert draft is not None
    with pytest.raises(Conflict):
        await service.new_version(conn, source=draft, actor_id=dpo, role=Role.DPO)
