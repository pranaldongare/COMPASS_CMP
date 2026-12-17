"""Correlation id and audit context.

The first middleware entered, and it has to be: everything after it — including
the failure of anything after it — needs somewhere to record which request it
was. A traceback with no request id is a traceback nobody can match to the
support ticket that produced it.

The id is bound to a contextvar rather than passed as an argument, because the
alternative is threading it through four hundred function signatures to reach
the one log line at the bottom that needs it.

A client-supplied `X-Request-ID` is honoured so a caller can correlate across
systems, but it is sanitised and bounded first — it reaches a log line, and an
unbounded client-controlled string in a log line is log injection.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

from cmp.core.constants import REQUEST_ID_HEADER
from cmp.core.context import RequestContext, new_request_id, reset_context, set_context
from cmp.infrastructure import devcodes

Next = Callable[[Request], Awaitable[Response]]

#: Paths whose parameters must never appear intact in a log line. The consent
#: token is a capability: anything that can read the access log could otherwise
#: impersonate the link. A nomination acceptance link is one too: it opens the
#: page on which a nominee proves a contact, and the log must not hand it out.
#: So is an outside holder's ticket link (0049), and a retention link (ADR 0047).
SENSITIVE_PATH_PREFIXES = (
    "/c/",
    "/rights/nominations/",
    "/holder-tickets/",
    "/breach-notices/",
    "/retention-links/",
)


def safe_path(path: str) -> str:
    """Scrub capability tokens out of anything that gets logged."""
    for prefix in SENSITIVE_PATH_PREFIXES:
        if path.startswith(prefix):
            rest = path[len(prefix) :]
            tail = rest.partition("/")[2]
            return f"{prefix}[token]" + (f"/{tail}" if tail else "")
    return path


def clean_request_id(value: str) -> str:
    """Bound and sanitise a client-supplied id before it reaches a log line."""
    allowed = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"
    return "".join(c for c in value if c in allowed)[:64]


def client_ip(request: Request) -> str | None:
    """The client address: the socket's, as the server resolved it.

    Never read from `X-Forwarded-For` here. That header is client-controlled:
    every proxy in front (the ALB, CloudFront, the console's `/api` rewrite)
    appends to it or passes it on, so its *leftmost* entry is whatever the
    visitor typed, and it used to be what production recorded - in the audit
    trail and in every per-address budget, the failed sign-in one included.

    uvicorn (under gunicorn, `forwarded_allow_ips` in `gunicorn.conf.py`, from
    `FORWARDED_ALLOW_IPS`) replaces the socket address with the header's value
    only for a connection from a trusted address, and then takes the
    *rightmost* entry that is not itself trusted: the address the last proxy
    we run was connected from. The relay collector sends exactly one entry
    (the visitor, as the bridge read it). So one rule serves every environment,
    and a caller reaching the API directly can choose nothing.
    """
    return request.client.host if request.client else None


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Establish the correlation id and the audit context for this request.

    An inbound `X-Request-ID` is honoured so a trace started at the proxy or in
    the browser survives into our logs - but it is bounded and sanitised, because
    it ends up in log lines and must not be able to inject one.
    """

    async def dispatch(self, request: Request, call_next: Next) -> Response:
        incoming = request.headers.get(REQUEST_ID_HEADER, "")
        request_id = clean_request_id(incoming) or new_request_id()

        extra: dict[str, str] = {}
        # The development code popup's tab id, carried only while the popup is
        # on (local and test): it says which screen a code belongs to.
        if devcodes.enabled():
            client = devcodes.client_id(request.headers.get(devcodes.CLIENT_HEADER))
            if client:
                extra[devcodes.CONTEXT_KEY] = client
        token = set_context(
            RequestContext(
                request_id=request_id,
                ip_address=client_ip(request),
                user_agent=request.headers.get("user-agent", "")[:300] or None,
                extra=extra,
            )
        )
        request.state.request_id = request_id
        try:
            response = await call_next(request)
        finally:
            reset_context(token)
        response.headers[REQUEST_ID_HEADER] = request_id
        return response
