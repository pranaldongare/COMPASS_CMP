"""The testing team's fixes, over HTTP (2026-12-11).

A published notice's next version, and deleting that draft; a PDF's or text
file's wording for the composing form; a suspended processor reinstated.
"""

from __future__ import annotations

from typing import Any

import httpx
import pytest

from tests.http.conftest import SessionFactory
from tests.http.contract import call
from tests.http.world import World, build


@pytest.fixture(scope="module")
def _world_box() -> dict[str, Any]:
    return {}


@pytest.fixture
async def world(
    http: httpx.AsyncClient, session_for: SessionFactory, queued: Any, _world_box: dict[str, Any]
) -> World:
    if "w" not in _world_box:
        _world_box["w"] = await build(http, session_for, queued)
    return _world_box["w"]


async def test_a_published_notice_gets_a_new_version_and_the_draft_can_go(
    http: httpx.AsyncClient, world: World
) -> None:
    made = await call(
        http,
        "POST",
        f"/notices/{world.notice_uuid}/new-version",
        template="/notices/{notice_uuid}/new-version",
        session=world.dpo,
        expect=201,
    )
    draft = made.json()
    assert draft["status"] == "draft"
    # One draft of a code at a time.
    await call(
        http,
        "POST",
        f"/notices/{world.notice_uuid}/new-version",
        template="/notices/{notice_uuid}/new-version",
        session=world.dpo,
        expect=409,
    )
    # The published one is not deleted; the draft is.
    await call(
        http,
        "DELETE",
        f"/notices/{world.notice_uuid}",
        template="/notices/{notice_uuid}",
        session=world.dpo,
        expect=409,
    )
    await call(
        http,
        "DELETE",
        f"/notices/{draft['notice_uuid']}",
        template="/notices/{notice_uuid}",
        session=world.dpo,
    )
    await call(
        http,
        "GET",
        f"/notices/{draft['notice_uuid']}",
        template="/notices/{notice_uuid}",
        session=world.dpo,
        expect=404,
    )


async def test_a_text_file_s_wording_comes_back_and_nothing_is_written(
    http: httpx.AsyncClient, world: World
) -> None:
    text = "Notice of collection.\r\n\r\nWe collect your step count to evaluate a feature."
    read = await call(
        http,
        "POST",
        f"/projects/{world.project_uuid}/notices/import/text",
        template="/projects/{project_uuid}/notices/import/text",
        session=world.dpo,
        files={"document": ("notice.txt", text.encode(), "text/plain")},
    )
    body = read.json()
    assert body["kind"] == "text"
    assert "step count" in body["rendered_text"]
    # Composing is the Privacy Office's.
    await call(
        http,
        "POST",
        f"/projects/{world.project_uuid}/notices/import/text",
        template="/projects/{project_uuid}/notices/import/text",
        session=world.rnd,
        expect=403,
        files={"document": ("notice.txt", text.encode(), "text/plain")},
    )


async def test_a_suspended_processor_is_reinstated(http: httpx.AsyncClient, world: World) -> None:
    for action in ("suspend", "reinstate"):
        await call(
            http,
            "POST",
            f"/processors/{world.processor_uuid}/{action}",
            template=f"/processors/{{processor_uuid}}/{action}",
            session=world.admin,
        )
    again = await call(
        http,
        "POST",
        f"/processors/{world.processor_uuid}/reinstate",
        template="/processors/{processor_uuid}/reinstate",
        session=world.admin,
        expect=409,
    )
    assert again.json()["error"]["code"] == "not_suspended"
