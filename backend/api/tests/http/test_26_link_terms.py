"""A consent link's expiry and use limit, changed in place (0077, 2026-11-30).

Later or sooner, with a reason, keeping the URL; a link that ran out comes
back with the same address; a revoked one never does; the limit never below
the uses made. Replacing a link may take new terms. The register finds the
links running out soon. Every change is kept, its reason sealed.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest

from tests.http.conftest import SessionFactory
from tests.http.contract import call
from tests.http.world import World, build

TERMS = "/links/{link_uuid}/terms"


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


def _at(days: float) -> str:
    return (datetime.now(UTC) + timedelta(days=days)).isoformat()


async def _mint(http: httpx.AsyncClient, world: World, days: float = 3) -> dict[str, Any]:
    made = await call(
        http,
        "POST",
        f"/sites/{world.site_uuid}/agent",
        template="/sites/{site_uuid}/agent",
        session=world.dco_admin,
        json={"expires_at": _at(days), "max_uses": 10},
    )
    return dict(made.json())


async def test_a_link_s_terms_change_in_place_and_an_expired_one_renews(
    http: httpx.AsyncClient, world: World, committed: Any
) -> None:
    link = await _mint(http, world)
    path = f"/links/{link['link_uuid']}/terms"

    expiring = await call(http, "GET", "/links", session=world.dco_admin, params={"expiring": 7})
    assert link["link_uuid"] in [r["link_uuid"] for r in expiring.json()["items"]]

    await call(
        http,
        "POST",
        path,
        template=TERMS,
        session=world.rnd,
        expect=403,
        json={"expires_at": _at(30), "reason": "x"},
    )
    await call(
        http,
        "POST",
        path,
        template=TERMS,
        session=world.dco_admin,
        expect=422,
        json={"expires_at": _at(-1), "reason": "Back in time"},
    )
    moved = await call(
        http,
        "POST",
        path,
        template=TERMS,
        session=world.dco_admin,
        json={"expires_at": _at(60), "reason": "The site runs another month"},
    )
    assert moved.json()["status"] == "active" and moved.json()["max_uses"] == 10, "limit kept"
    unlimited = await call(
        http,
        "POST",
        path,
        template=TERMS,
        session=world.dco_admin,
        json={"expires_at": _at(60), "max_uses": None, "reason": "No cap now"},
    )
    assert unlimited.json()["max_uses"] is None
    after = await call(http, "GET", "/links", session=world.dco_admin, params={"expiring": 7})
    assert link["link_uuid"] not in [r["link_uuid"] for r in after.json()["items"]]

    # Ran out: renewed with the same URL.
    await committed.execute("SELECT set_config('app.office', 'all', false)")
    await committed.execute(
        """UPDATE consent_link SET expires_at = now() - interval '1 hour', status = 'expired'
            WHERE link_uuid = %s""",
        (link["link_uuid"],),
    )
    renewed = await call(
        http,
        "POST",
        path,
        template=TERMS,
        session=world.dco_admin,
        json={"expires_at": _at(14), "reason": "Collection resumes"},
    )
    assert renewed.json()["status"] == "active"
    opened = await call(http, "GET", f"/c/{link['token']}", template="/c/{token}")
    assert opened.status_code == 200, "the URL handed out works again"

    history = await call(
        http,
        "GET",
        f"/links/{link['link_uuid']}/changes",
        template="/links/{link_uuid}/changes",
        session=world.dco_admin,
    )
    rows = history.json()
    assert len(rows) == 3 and rows[0]["renewed"] is True

    # Revoked: never back.
    await call(
        http,
        "POST",
        f"/links/{link['link_uuid']}/revoke",
        template="/links/{link_uuid}/revoke",
        session=world.dco_admin,
    )
    await call(
        http,
        "POST",
        path,
        template=TERMS,
        session=world.dco_admin,
        expect=409,
        json={"expires_at": _at(14), "reason": "Try"},
    )


async def test_a_replacement_may_take_new_terms(http: httpx.AsyncClient, world: World) -> None:
    link = await _mint(http, world)
    fresh = await call(
        http,
        "POST",
        f"/links/{link['link_uuid']}/remint",
        template="/links/{link_uuid}/remint",
        session=world.dco_admin,
        json={"expires_at": _at(45), "max_uses": 200},
    )
    assert fresh.json()["max_uses"] == 200
    assert fresh.json()["expires_at"][:10] == _at(45)[:10]
    kept = await call(
        http,
        "POST",
        f"/links/{fresh.json()['link_uuid']}/remint",
        template="/links/{link_uuid}/remint",
        session=world.dco_admin,
    )
    assert kept.json()["max_uses"] == 200, "no body: the terms are kept"
