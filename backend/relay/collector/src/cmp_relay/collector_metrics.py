"""Prometheus metrics for the collector (2026-12-02).

What is counted, from the one log line each message already produces: how
each message ended (`outcome`), why it was refused or dropped (`reason`, from
the collector's own fixed list - anything else is `other`), the status class
of the answer, how long the message waited on the queue, and how often a
receive from SQS failed. Never a request id, a path, a header, a body or an
address.

Served on `RELAY_METRICS_PORT` on 127.0.0.1 only - the collector opens no
port anybody else can reach. The agent on the same machine (Grafana Alloy)
scrapes it and forwards to Prometheus. Unset or 0: off.
"""

from __future__ import annotations

import logging
from typing import Final

from prometheus_client import CollectorRegistry, Counter, Gauge, Histogram, start_http_server

REGISTRY = CollectorRegistry(auto_describe=True)

OUTCOMES: Final = frozenset({"executed", "refused", "dropped", "expired", "duplicate", "failed"})
REASONS: Final = frozenset(
    {
        "bad_request",
        "bad_request_id",
        "body_unreadable",
        "deadline_too_close",
        "id_mismatch",
        "malformed",
        "not_found",
        "reply_to_not_allowed",
        "sealed_value_refused",
        "unsealable",
        "after_delete",
        "api_unavailable",
        "api_timeout",
        "api_error",
    }
)

MESSAGES = Counter(
    "relay_collector_messages",
    "Messages taken from the request queue, by how they ended.",
    ("outcome", "reason", "status_class"),
    registry=REGISTRY,
)
QUEUED = Histogram(
    "relay_collector_queued_seconds",
    "How long a request waited between the bridge and this collector.",
    buckets=(0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 30, 60, 120),
    registry=REGISTRY,
)
HANDLING = Histogram(
    "relay_collector_handling_seconds",
    "Time from receiving a message to its reply.",
    buckets=(0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 20, 50),
    registry=REGISTRY,
)
RECEIVE_FAILED = Counter(
    "relay_collector_receive_failures",
    "Polls of the request queue that failed (AWS, the network, the proxy).",
    registry=REGISTRY,
)
LAST_MESSAGE = Gauge(
    "relay_collector_last_message_timestamp_seconds",
    "When the last message was handled, as a Unix time.",
    registry=REGISTRY,
)
CLOCK_OFFSET = Gauge(
    "relay_collector_clock_offset_seconds",
    "This host's clock against AWS's, as the collector estimates it.",
    registry=REGISTRY,
)


def _status_class(status: int | None) -> str:
    if status is None:
        return "none"
    return f"{status // 100}xx" if 100 <= status < 600 else "other"


def observe(
    *,
    outcome: str,
    reason: str | None,
    status: int | None,
    queued_ms: int | None,
    handling_s: float,
    offset_ms: int | None,
    now: float,
) -> None:
    MESSAGES.labels(
        outcome if outcome in OUTCOMES else "other",
        (reason if reason in REASONS else "other") if reason else "none",
        _status_class(status),
    ).inc()
    if queued_ms is not None and queued_ms >= 0:
        QUEUED.observe(queued_ms / 1000)
    HANDLING.observe(handling_s)
    LAST_MESSAGE.set(now)
    if offset_ms is not None:
        CLOCK_OFFSET.set(offset_ms / 1000)


def receive_failed() -> None:
    RECEIVE_FAILED.inc()


def serve(port: int) -> bool:
    """Expose the metrics on loopback. Port 0: nothing is opened.

    A port that cannot be opened (taken by something else) is logged and the
    collector carries on: the metrics are for watching it, never a reason for
    public requests to stop being collected."""
    if not port:
        return False
    try:
        start_http_server(port, addr="127.0.0.1", registry=REGISTRY)
    except OSError as exc:
        logging.getLogger("cmp_relay.collector").warning(
            "relay.metrics_unavailable port=%s error=%s", port, type(exc).__name__
        )
        return False
    return True
