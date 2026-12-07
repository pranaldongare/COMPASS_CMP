"""Web traffic through the real application (ADR 0051).

A signed-in request from the console is counted once as a visitor and once
as a signed-in member of staff; its log line names the app and the client's
families and carries no address, User-Agent or Referer; the exporter reads
the same figures back; and Redis holds no address or account number.
"""

from __future__ import annotations

import time
from typing import Any

import httpx
import pytest

from cmp.core.config import settings
from cmp.infrastructure import traffic
from tests.http.conftest import SessionFactory
from tests.http.contract import call

pytestmark = pytest.mark.integration

EDGE = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"
)
SECRET_PAGE = "/c/s3cr3t-t0ken?ref=x"


class _Lines:
    """The access log's lines. structlog caches a logger on first use, so
    `capture_logs` sees them in only the first test that runs."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch) -> None:
        from cmp.api.middleware import access_log

        self.lines: list[dict[str, Any]] = []
        monkeypatch.setattr(access_log, "log", self)

    def info(self, event: str, **fields: Any) -> None:
        self.lines.append({"event": event, **fields})

    error = info


async def _clear(redis: Any) -> None:
    async for k in redis.scan_iter(match="trf:*"):
        await redis.delete(k)
    traffic._salts.clear()


async def test_a_console_request_is_counted_and_logged_safely(
    http: httpx.AsyncClient,
    session_for: SessionFactory,
    redis_conn: Any,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _clear(redis_conn)
    dpo = await session_for("dpo")
    headers = {
        "user-agent": EDGE,
        "origin": settings.console_base_url,
        "referer": settings.console_base_url + SECRET_PAGE,
    }
    logs = _Lines(monkeypatch).lines
    for _ in range(3):
        await call(http, "GET", "/auth/me", session=dpo, headers=headers)

    [line, *_] = [e for e in logs if e.get("event") == "request.completed"]
    assert line["app"] == "console"
    assert (line["browser"], line["os"], line["device"]) == ("edge", "windows", "desktop")
    assert line["signed_in"] is True
    flat = repr(logs)
    for leaked in ("Edg/131", "s3cr3t", "127.0.0.1", "testclient", str(dpo.user["id"])):
        assert leaked not in flat, leaked

    day = traffic.day_of(time.time())
    assert await redis_conn.pfcount(traffic.visitors_key("console", day)) == 1
    assert await redis_conn.pfcount(traffic.people_key("staff", "d", day)) == 1
    assert await redis_conn.pfcount(traffic.people_key("principal", "d", day)) == 0

    # Nothing in Redis is the address or the account.
    for k in [k async for k in redis_conn.scan_iter(match="trf:*")]:
        assert str(dpo.user["id"]) not in k
        raw = await redis_conn.dump(k)
        assert b"127.0.0.1" not in raw and b"testclient" not in raw


async def test_a_principal_and_a_bot(
    http: httpx.AsyncClient,
    session_for: SessionFactory,
    redis_conn: Any,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await _clear(redis_conn)
    her = await session_for("data_subject")
    await call(
        http,
        "GET",
        "/auth/me",
        session=her,
        headers={"user-agent": EDGE, "origin": settings.public_base_url},
    )
    logs = _Lines(monkeypatch).lines
    await call(http, "GET", "/auth/me", headers={"user-agent": "curl/8.5.0"}, expect=401)
    [line] = [e for e in logs if e.get("event") == "request.completed"]
    assert line["device"] == "bot" and line["signed_in"] is False

    import redis as sync_redis

    counts = traffic.read_counts(sync_redis.Redis.from_url(settings.redis_url))
    visitors = dict(counts["visitors"])
    people = dict(counts["people"])
    # The bot is not a visitor; she is one, and signed in.
    assert visitors[("portal", "today")] == 1
    assert visitors[("other", "today")] == 0
    assert people[("principal", "today")] == 1
    assert people[("principal", "10m")] == 1
    assert people[("principal", "month")] == 1
    assert people[("staff", "today")] == 0


async def test_through_the_relay_it_is_the_portal(
    http: httpx.AsyncClient,
    session_for: SessionFactory,
    redis_conn: Any,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from pydantic import SecretStr

    monkeypatch.setattr(settings, "relay_ingress_key", SecretStr("k" * 40))
    her = await session_for("data_subject")
    logs = _Lines(monkeypatch).lines
    await call(
        http,
        "GET",
        "/auth/me",
        session=her,
        headers={"user-agent": EDGE, "x-cmp-relay-key": "k" * 40},
        # A relayed reply is opened on purpose (ADR 0035).
        check_sealed=False,
    )
    [line] = [e for e in logs if e.get("event") == "request.completed"]
    assert line["app"] == "portal" and line["signed_in"] is True


async def test_a_console_read_with_no_origin_or_referer_is_the_console(
    http: httpx.AsyncClient,
    session_for: SessionFactory,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Both apps send no Referer, and a same-origin GET has no Origin: what
    a real console read looks like once Next's rewrite has passed it on."""
    from urllib.parse import urlsplit

    dpo = await session_for("dpo")
    logs = _Lines(monkeypatch).lines
    await call(
        http,
        "GET",
        "/auth/me",
        session=dpo,
        headers={
            "user-agent": EDGE,
            "x-forwarded-host": urlsplit(settings.console_base_url).netloc,
        },
    )
    [line] = [e for e in logs if e.get("event") == "request.completed"]
    assert line["app"] == "console"
