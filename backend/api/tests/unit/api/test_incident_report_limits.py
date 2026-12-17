"""The public link's limits count the address the platform trusts.

Behind the relay's collector, or a proxy, every socket is the same one: counted
there, all reporters would share one bucket and twenty codes an hour between
them. `client_ip` is the one place that decides which address is the caller's.
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any

import pytest
from fastapi import Response
from starlette.requests import Request

from cmp.api.routers.public import incident_reports as public
from cmp.domain.breach import intake


def _request(forwarded: str | None = None) -> Request:
    headers = [(b"x-forwarded-for", forwarded.encode())] if forwarded else []
    return Request(
        {
            "type": "http",
            "method": "POST",
            "path": "/incident-reports",
            "query_string": b"",
            "headers": headers,
            "client": ("10.0.0.9", 40000),
        }
    )


@pytest.fixture
def seen(monkeypatch: pytest.MonkeyPatch) -> dict[str, Any]:
    out: dict[str, Any] = {}

    async def send_code(*, email: str, ip_address: str | None) -> str:
        out["code"] = ip_address
        return "On its way"

    async def submit(conn: Any, **kwargs: Any) -> dict[str, Any]:
        out["report"] = kwargs["ip_address"]
        return {"reference": "INC-2026-0001", "message": "Thank you"}

    @asynccontextmanager
    async def transaction() -> Any:
        yield None

    monkeypatch.setattr(intake, "send_code", send_code)
    monkeypatch.setattr(intake, "submit", submit)
    monkeypatch.setattr(public, "transaction", transaction)
    return out


async def _both(request: Request) -> None:
    await public.report_code(public.IncidentCodeIn(email="a@example.org"), request, Response())
    body = public.IncidentReportIn(
        name="Asha", email="a@example.org", code="123456", title="A", incident_details="B"
    )
    await public.report_incident(body, request, Response())


async def test_behind_the_collector_the_limits_count_the_caller_the_server_resolved(
    seen: dict[str, Any],
) -> None:
    """uvicorn's proxy-header handling has already put the visitor in the
    socket address (a trusted peer, the rightmost untrusted hop); the header
    left on the request is not read again."""
    request = _request("198.51.100.1, 203.0.113.7")
    request.scope["client"] = ("203.0.113.7", 0)
    await _both(request)
    assert seen == {"code": "203.0.113.7", "report": "203.0.113.7"}


async def test_a_header_cannot_choose_the_bucket(seen: dict[str, Any]) -> None:
    """In production as anywhere: the leftmost `X-Forwarded-For` entry is
    whatever the visitor sent, as every proxy in front appends to it."""
    await _both(_request("203.0.113.7"))
    assert seen == {"code": "10.0.0.9", "report": "10.0.0.9"}


async def test_the_server_believes_only_a_trusted_peer_and_takes_the_rightmost_hop() -> None:
    from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

    seen_client: list[Any] = []

    async def app(scope: Any, receive: Any, send: Any) -> None:
        seen_client.append(scope["client"])

    proxied = ProxyHeadersMiddleware(app, trusted_hosts="127.0.0.1")
    spoofed = [(b"x-forwarded-for", b"1.2.3.4, 203.0.113.7")]
    await proxied({"type": "http", "headers": spoofed, "client": ("127.0.0.1", 1)}, None, None)
    await proxied({"type": "http", "headers": spoofed, "client": ("10.0.0.9", 1)}, None, None)
    assert [c[0] for c in seen_client] == ["203.0.113.7", "10.0.0.9"]
