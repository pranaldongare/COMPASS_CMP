"""Who may read what only the monitoring server reads (2026-12-02).

`/metrics` and `/auth/monitoring-jwks` answer the addresses in
`METRICS_ALLOWED_IPS` and nobody else - and to everybody else they do not
exist (404), so a scan learns nothing from them.

The address is the socket's. `X-Forwarded-For` is never believed here: the
monitoring server scrapes the API directly, so a request that carries the
header came through a proxy, and a proxy on the same machine would look like
loopback. Such a request is refused whatever its socket says.
"""

from __future__ import annotations

import ipaddress
from functools import lru_cache

from fastapi import HTTPException, Request

from cmp.core.config import settings


@lru_cache(maxsize=8)
def _networks(
    entries: tuple[str, ...],
) -> tuple[ipaddress.IPv4Network | ipaddress.IPv6Network, ...]:
    return tuple(ipaddress.ip_network(e, strict=False) for e in entries)


def from_monitoring(request: Request) -> bool:
    """True when the caller is the monitoring server, as configured."""
    if "x-forwarded-for" in request.headers or "forwarded" in request.headers:
        return False
    host = request.client.host if request.client else None
    if not host:
        return False
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        return False
    return any(address in net for net in _networks(settings.metrics_allowed_ips))


def require_monitoring_address(request: Request) -> None:
    """A dependency: 404 for anybody who is not the monitoring server."""
    if not from_monitoring(request):
        raise HTTPException(status_code=404, detail="Not Found")
