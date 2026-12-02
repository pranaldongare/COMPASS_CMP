"""Prometheus metrics for the key service (2026-12-02).

What is counted: calls by route and status, how long each took, and how many
records each batch carried. What never is: a value, a field name from a
request, a data type asked for, a key or its version. A route is labelled by
its path - the service's routes have no parameters - and anything that is not
one of its own routes is counted as `other`, so a scan cannot grow the label
set.

`/metrics` answers the addresses in `DKMS_METRICS_ALLOWED_IPS` (the
monitoring server's; default this machine) from the socket, never from a
forwarded header, and is a 404 to everybody else.
"""

from __future__ import annotations

import ipaddress
import time
from collections.abc import Awaitable, Callable
from functools import lru_cache

from fastapi import APIRouter, HTTPException, Request, Response
from prometheus_client import (
    CONTENT_TYPE_LATEST,
    CollectorRegistry,
    Counter,
    Histogram,
    generate_latest,
)
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import get_settings

REGISTRY = CollectorRegistry(auto_describe=True)

#: The routes counted by name; anything else is `other`.
ROUTES = frozenset(
    {
        "/bulk_encrypt",
        "/bulk_decrypt",
        "/auto_decrypt",
        "/bulk_hash",
        "/search",
        "/search_ngram",
        "/types",
        "/health",
    }
)

REQUESTS = Counter(
    "dkms_requests",
    "Calls to the key service, by route and status.",
    ("route", "status"),
    registry=REGISTRY,
)
LATENCY = Histogram(
    "dkms_request_duration_seconds",
    "Time to answer a call, by route.",
    ("route",),
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0),
    registry=REGISTRY,
)
RECORDS = Histogram(
    "dkms_batch_records",
    "Records in one batch call, by route.",
    ("route",),
    buckets=(1, 5, 10, 50, 100, 500, 1000, 2500, 5000),
    registry=REGISTRY,
)


def route_label(path: str) -> str:
    return path if path in ROUTES else "other"


def observe_batch(path: str, records: int) -> None:
    RECORDS.labels(route_label(path)).observe(records)


class MetricsMiddleware(BaseHTTPMiddleware):
    async def dispatch(
        self, request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        path = request.url.path
        if path == "/metrics":
            return await call_next(request)
        route = route_label(path)
        started = time.perf_counter()
        status = 500
        try:
            response = await call_next(request)
            status = response.status_code
            return response
        finally:
            LATENCY.labels(route).observe(time.perf_counter() - started)
            REQUESTS.labels(route, str(status)).inc()


@lru_cache(maxsize=8)
def _networks(raw: str) -> tuple[ipaddress.IPv4Network | ipaddress.IPv6Network, ...]:
    return tuple(ipaddress.ip_network(p.strip(), strict=False) for p in raw.split(",") if p.strip())


def from_monitoring(request: Request) -> bool:
    if "x-forwarded-for" in request.headers or "forwarded" in request.headers:
        return False
    host = request.client.host if request.client else None
    try:
        address = ipaddress.ip_address(host or "")
    except ValueError:
        return False
    return any(address in n for n in _networks(get_settings().metrics_allowed_ips))


router = APIRouter()


@router.get("/metrics", include_in_schema=False)
async def metrics(request: Request) -> Response:
    if not from_monitoring(request):
        raise HTTPException(status_code=404, detail="Not Found")
    return Response(generate_latest(REGISTRY), media_type=CONTENT_TYPE_LATEST)
