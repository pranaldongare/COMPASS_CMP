"""Filters a figure on Analytics opens a register with (2026-11-30).

A figure counts over a period, so a click on it opens the register for the
same dates: requests by the date received (or closed), projects by the date
registered. An audit report narrows its entries to one event, one role or
some words, and keeps the whole period's shape for its bars.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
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


def _day(delta: int) -> str:
    return (datetime.now(UTC) + timedelta(days=delta)).isoformat()


async def test_requests_and_projects_open_for_the_period_counted(
    http: httpx.AsyncClient, world: World
) -> None:
    made = await call(
        http,
        "POST",
        "/me/requests",
        session=world.principal,
        expect=201,
        json={"request_type": "access", "request_text": "What do you hold about me?"},
    )
    reference = made.json()["reference"]

    now = await call(
        http, "GET", "/requests", session=world.dpo, params={"from": _day(-1), "to": _day(1)}
    )
    assert reference in [r["reference"] for r in now.json()["items"]]
    before = await call(
        http, "GET", "/requests", session=world.dpo, params={"from": _day(-30), "to": _day(-2)}
    )
    assert reference not in [r["reference"] for r in before.json()["items"]]
    closed = await call(
        http,
        "GET",
        "/requests",
        session=world.dpo,
        params={"date": "closed", "from": _day(-1), "to": _day(1)},
    )
    assert reference not in [r["reference"] for r in closed.json()["items"]], "not closed"
    await call(http, "GET", "/requests", session=world.dpo, params={"date": "opened"}, expect=422)

    projects = await call(
        http, "GET", "/projects", session=world.rnd, params={"from": _day(-1), "to": _day(1)}
    )
    assert world.project_uuid in [p["project_uuid"] for p in projects.json()["items"]]
    old = await call(http, "GET", "/projects", session=world.rnd, params={"to": _day(-2)})
    assert world.project_uuid not in [p["project_uuid"] for p in old.json()["items"]]


async def test_an_audit_report_narrows_to_an_event_a_role_or_words(
    http: httpx.AsyncClient, world: World
) -> None:
    path = "/analytics/audit-reports/privileged"
    tpl = "/analytics/audit-reports/{key}"
    whole = await call(
        http, "GET", path, template=tpl, session=world.admin, params={"period": "last_7_days"}
    )
    events = whole.json()["events"]
    one = await call(
        http,
        "GET",
        path,
        template=tpl,
        session=world.admin,
        params={"period": "last_7_days", "event": events[0], "role": "admin"},
    )
    assert all(r["event_type"] == events[0] for r in one.json()["items"])
    assert all(r["actor_role"] == "admin" for r in one.json()["items"])
    assert one.json()["summary"] == whole.json()["summary"], "the bars keep the whole period"
    await call(
        http,
        "GET",
        path,
        template=tpl,
        session=world.admin,
        params={"event": "consent.given"},
        expect=422,
    )
    await call(
        http, "GET", path, template=tpl, session=world.admin, params={"q": "nothing-like-this"}
    )


async def test_collections_narrow_by_words_project_gap_and_day(
    http: httpx.AsyncClient, world: World
) -> None:
    who = world.dco_admin
    every = await call(http, "GET", "/collections", session=who)
    ours = [c for c in every.json()["items"] if c["collection_uuid"] == world.collection_uuid]
    assert ours, "the world's collection is in the list"
    ref = ours[0]["source_collection_ref"]

    by_project = await call(
        http, "GET", "/collections", session=who, params={"project": world.project_uuid}
    )
    assert {c["project_uuid"] for c in by_project.json()["items"]} == {world.project_uuid}
    by_words = await call(http, "GET", "/collections", session=who, params={"q": ref})
    assert world.collection_uuid in [c["collection_uuid"] for c in by_words.json()["items"]]
    gaps = await call(http, "GET", "/collections", session=who, params={"gap": "true"})
    assert all(c["unaccounted"] > 0 for c in gaps.json()["items"])
    day = ours[0]["collected_on"]
    on_day = await call(http, "GET", "/collections", session=who, params={"from": day, "to": day})
    assert world.collection_uuid in [c["collection_uuid"] for c in on_day.json()["items"]]
    after = await call(http, "GET", "/collections", session=who, params={"from": "2999-01-01"})
    assert after.json()["items"] == []
