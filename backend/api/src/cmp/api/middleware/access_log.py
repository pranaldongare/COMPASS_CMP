"""One structured line per request.

Method, scrubbed path, status, latency and the correlation id. Enough to answer
"what happened to request X" without being a second copy of the audit trail —
the audit trail records *what was done to data*; this records *what was asked
of the server*.

The path is scrubbed through `safe_path` before it is logged. A consent link
token in an access log is a credential in a file that gets shipped to a log
aggregator and read by people who were never meant to hold it.

Each line also says which app asked and what kind of client it was - browser,
operating system and device, from fixed lists (ADR 0051) - and the request is
added to the traffic counts. Never the address, the User-Agent itself, a
Referer or a query string.
"""

from __future__ import annotations

import time
from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

from cmp.api.middleware.request_context import safe_path
from cmp.core.constants import RESPONSE_TIME_HEADER
from cmp.core.logging import get_logger
from cmp.infrastructure import traffic

log = get_logger("cmp.api")

Next = Callable[[Request], Awaitable[Response]]


class AccessLogMiddleware(BaseHTTPMiddleware):
    """One structured line per request: method, path, status, latency.

    Uvicorn's own access log is disabled in `configure_logging` - two access logs
    in different formats is worse than either alone.
    """

    async def dispatch(self, request: Request, call_next: Next) -> Response:
        started = time.perf_counter()
        holder: dict[str, object] = {}
        request.state.traffic = holder
        try:
            response = await call_next(request)
        except Exception:
            log.error(
                "request.errored",
                method=request.method,
                endpoint=safe_path(request.url.path),
                latency_ms=round((time.perf_counter() - started) * 1000, 2),
            )
            raise

        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        path = request.url.path
        # Health checks at 10s intervals would drown everything else.
        if path not in ("/health", "/health/live", "/health/ready", "/ready"):
            fields: dict[str, object] = {}
            if path not in traffic.NOT_TRAFFIC and request.method != "OPTIONS":
                fields = await _count(request, holder)
            log.info(
                "request.completed",
                method=request.method,
                endpoint=safe_path(path),
                status=response.status_code,
                latency_ms=latency_ms,
                **fields,
            )
        response.headers[RESPONSE_TIME_HEADER] = str(latency_ms)
        return response


async def _count(request: Request, holder: dict[str, object]) -> dict[str, object]:
    """Classify and count one request; the safe fields for its log line."""
    from cmp.api.middleware.request_context import client_ip
    from cmp.db.redis import get_redis

    user_agent = request.headers.get("user-agent")
    client = traffic.classify(user_agent)
    app = traffic.app_of(
        relayed=bool(holder.get("relayed")),
        origin=request.headers.get("origin"),
        referer=request.headers.get("referer"),
        forwarded_host=request.headers.get("x-forwarded-host"),
    )
    traffic.observe(app, client)
    person = holder.get("person")
    try:
        redis = get_redis()
    except RuntimeError:  # pragma: no cover - not connected (a bare test app)
        redis = None
    if redis is not None:
        await traffic.count(
            redis,
            app=app,
            client=client,
            address=client_ip(request),
            user_agent=user_agent,
            person=person if isinstance(person, tuple) else None,
        )
    return {
        "app": app,
        "browser": client.browser,
        "os": client.os,
        "device": client.device,
        "signed_in": person is not None,
    }
