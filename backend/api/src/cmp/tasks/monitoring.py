"""The background work, counted for the monitoring (2026-12-02).

Two halves:

1. **In every worker**, Celery's own signals count how each task ended -
   succeeded, failed, retried - how long it ran, and when it last succeeded,
   into one Redis hash per figure (`mon:*`, in the API's Redis database).
   Counted where the work happens, so a worker that restarts, or a second
   worker on another machine, adds to the same figures; and from the task's
   name alone - the signal is never asked for an argument, which may be a
   sign-in code or an address.
2. **The exporter** (`python -m cmp.tasks.monitoring`) reads those hashes,
   the depth of each queue in the broker, and how many workers answer a ping,
   at each scrape, and serves them as Prometheus metrics - with the web
   traffic's visitor and signed-in estimates (ADR 0051). It answers only
   `METRICS_ALLOWED_IPS`, like the API's `/metrics`.

A count that cannot be written is logged and lost; it never fails a task.
Only the platform's own tasks are named (`cmp.`), so a stray name cannot
grow the label set.
"""

from __future__ import annotations

import ipaddress
import os
import threading
import time
from collections.abc import Callable, Iterable, Iterator
from typing import Any, Final
from wsgiref.simple_server import WSGIRequestHandler, make_server

from celery import signals

from cmp.core.config import settings
from cmp.core.logging import get_logger
from cmp.db.redis import K_MONITOR
from cmp.db.redis import key as rkey

log = get_logger("cmp.tasks.monitoring")

RUNS: Final = rkey(K_MONITOR, "task_runs")
SECONDS: Final = rkey(K_MONITOR, "task_seconds")
LAST_SUCCESS: Final = rkey(K_MONITOR, "task_last_success")
STATES: Final = ("succeeded", "failed", "retried")
#: The broker's queues, as `cmp.tasks.app` declares them.
QUEUES: Final = ("high_priority", "email", "documents", "reports", "notifications", "default")
#: kombu's Redis transport keeps a priority's messages under `<queue>\x06\x16<n>`.
_PRIORITY_SEP: Final = "\x06\x16"

_redis_lock = threading.Lock()
_redis_client: Any = None
_started: dict[str, float] = {}


def _redis() -> Any:
    global _redis_client
    with _redis_lock:
        if _redis_client is None:
            import redis

            _redis_client = redis.Redis.from_url(
                settings.redis_url,
                decode_responses=True,
                socket_timeout=2.0,
                socket_connect_timeout=2.0,
            )
        return _redis_client


def _name(sender: Any) -> str | None:
    name = getattr(sender, "name", None)
    return name if isinstance(name, str) and name.startswith("cmp.") else None


def record(task: str, state: str, *, seconds: float | None = None) -> None:
    """Count one task ending. Never raises."""
    try:
        pipe = _redis().pipeline(transaction=False)
        pipe.hincrby(RUNS, f"{task}|{state}", 1)
        if seconds is not None:
            pipe.hincrbyfloat(SECONDS, task, round(seconds, 4))
        if state == "succeeded":
            pipe.hset(LAST_SUCCESS, task, f"{time.time():.3f}")
        pipe.execute()
    except Exception as exc:  # the count is not the work
        log.warning("monitoring.count_lost", task=task, state=state, error=type(exc).__name__)


@signals.task_prerun.connect
def _started_at(task_id: str | None = None, **_: object) -> None:
    if task_id:
        _started[task_id] = time.monotonic()


def _elapsed(task_id: str | None) -> float | None:
    begun = _started.pop(task_id, None) if task_id else None
    return None if begun is None else time.monotonic() - begun


@signals.task_success.connect
def _succeeded(sender: Any = None, **_: object) -> None:
    name = _name(sender)
    request = getattr(sender, "request", None)
    seconds = _elapsed(getattr(request, "id", None))
    if name:
        record(name, "succeeded", seconds=seconds)


@signals.task_failure.connect
def _failed(sender: Any = None, task_id: str | None = None, **_: object) -> None:
    name = _name(sender)
    seconds = _elapsed(task_id)
    if name:
        record(name, "failed", seconds=seconds)


@signals.task_postrun.connect
def _forget(task_id: str | None = None, **_: object) -> None:
    """Whatever ended without a success or failure signal (revoked, say) is
    not kept: the start times never outgrow the tasks running now."""
    if task_id:
        _started.pop(task_id, None)


@signals.task_retry.connect
def _retried(sender: Any = None, request: Any = None, **_: object) -> None:
    name = _name(sender)
    _elapsed(getattr(request, "id", None))
    if name:
        record(name, "retried")


# ---------------------------------------------------------------- the exporter


def _known(task: str) -> bool:
    from cmp.tasks.app import celery_app

    return task in celery_app.tasks


def _queue_depths() -> dict[str, int]:
    import redis

    broker = redis.Redis.from_url(
        settings.celery_broker_url, socket_timeout=2.0, socket_connect_timeout=2.0
    )
    try:
        pipe = broker.pipeline(transaction=False)
        for queue in QUEUES:
            pipe.llen(queue)
            for priority in range(1, 10):
                pipe.llen(f"{queue}{_PRIORITY_SEP}{priority}")
        counts = pipe.execute()
    finally:
        broker.close()
    out: dict[str, int] = {}
    for i, queue in enumerate(QUEUES):
        out[queue] = sum(int(c) for c in counts[i * 10 : (i + 1) * 10])
    return out


def _workers_answering() -> int:
    from cmp.tasks.app import celery_app

    replies = celery_app.control.ping(timeout=1.0) or []
    return len(replies)


class _Collector:
    """Read at each scrape: nothing is kept in this process."""

    def collect(self) -> Iterator[Any]:
        from prometheus_client.core import CounterMetricFamily, GaugeMetricFamily

        runs = CounterMetricFamily(
            "cmp_task_runs", "Tasks ended, by task and how.", labels=["task", "state"]
        )
        seconds = CounterMetricFamily(
            "cmp_task_seconds", "Time spent running each task.", labels=["task"]
        )
        last = GaugeMetricFamily(
            "cmp_task_last_success_timestamp_seconds",
            "When each task last succeeded, as a Unix time.",
            labels=["task"],
        )
        up = GaugeMetricFamily(
            "cmp_task_counts_up", "1 when the counts could be read from Redis, else 0."
        )
        try:
            r = _redis()
            for field, value in r.hgetall(RUNS).items():
                task, _, state = field.rpartition("|")
                if state in STATES and _known(task):
                    runs.add_metric([task, state], float(value))
            for task, value in r.hgetall(SECONDS).items():
                if _known(task):
                    seconds.add_metric([task], float(value))
            for task, value in r.hgetall(LAST_SUCCESS).items():
                if _known(task):
                    last.add_metric([task], float(value))
            up.add_metric([], 1.0)
        except Exception as exc:
            log.warning("monitoring.read_failed", error=type(exc).__name__)
            up.add_metric([], 0.0)
        yield from (runs, seconds, last, up)

        depth = GaugeMetricFamily(
            "cmp_queue_depth", "Messages waiting in each broker queue.", labels=["queue"]
        )
        broker_up = GaugeMetricFamily("cmp_broker_up", "1 when the broker answered, else 0.")
        try:
            for queue, count in _queue_depths().items():
                depth.add_metric([queue], float(count))
            broker_up.add_metric([], 1.0)
        except Exception as exc:
            log.warning("monitoring.broker_unreadable", error=type(exc).__name__)
            broker_up.add_metric([], 0.0)
        yield from (depth, broker_up)

        # Web traffic (ADR 0051): estimates from the API's HyperLogLogs - no
        # address, account or User-Agent is in Redis to read.
        visitors = GaugeMetricFamily(
            "cmp_traffic_visitors",
            "Different visitors to each app (a day's salted estimate).",
            labels=["app", "period"],
        )
        people = GaugeMetricFamily(
            "cmp_traffic_signed_in",
            "Different signed-in people, staff or principal, in each period.",
            labels=["kind", "period"],
        )
        traffic_up = GaugeMetricFamily(
            "cmp_traffic_counts_up", "1 when the traffic counts could be read, else 0."
        )
        try:
            from cmp.infrastructure.traffic import read_counts

            counts = read_counts(_redis())
            for labels, value in counts["visitors"]:
                visitors.add_metric(list(labels), value)
            for labels, value in counts["people"]:
                people.add_metric(list(labels), value)
            traffic_up.add_metric([], 1.0)
        except Exception as exc:
            log.warning("monitoring.traffic_read_failed", error=type(exc).__name__)
            traffic_up.add_metric([], 0.0)
        yield from (visitors, people, traffic_up)

        workers = GaugeMetricFamily("cmp_workers_answering", "Workers that answered a ping.")
        try:
            workers.add_metric([], float(_workers_answering()))
        except Exception as exc:
            log.warning("monitoring.ping_failed", error=type(exc).__name__)
            workers.add_metric([], 0.0)
        yield workers


def _allowed(remote: str | None) -> bool:
    try:
        address = ipaddress.ip_address(remote or "")
    except ValueError:
        return False
    return any(
        address in ipaddress.ip_network(n, strict=False) for n in settings.metrics_allowed_ips
    )


def make_app() -> Callable[[dict[str, Any], Callable[..., Any]], Iterable[bytes]]:
    """The WSGI app: `/metrics` for the monitoring server, 404 for everyone else."""
    from prometheus_client import CollectorRegistry, make_wsgi_app

    registry = CollectorRegistry(auto_describe=False)
    registry.register(_Collector())
    metrics = make_wsgi_app(registry)

    def app(environ: dict[str, Any], start_response: Callable[..., Any]) -> Iterable[bytes]:
        forwarded = "HTTP_X_FORWARDED_FOR" in environ or "HTTP_FORWARDED" in environ
        if (
            environ.get("PATH_INFO") != "/metrics"
            or forwarded
            or not _allowed(environ.get("REMOTE_ADDR"))
        ):
            start_response("404 Not Found", [("Content-Type", "text/plain")])
            return [b"Not Found"]
        return metrics(environ, start_response)

    return app


class _Quiet(WSGIRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        return


def main() -> None:
    """`CMP_EXPORTER_BIND` (host:port, default 127.0.0.1:9808)."""
    from cmp.core.logging import configure_logging

    configure_logging()
    host, _, port = os.environ.get("CMP_EXPORTER_BIND", "127.0.0.1:9808").rpartition(":")
    server = make_server(host or "127.0.0.1", int(port), make_app(), handler_class=_Quiet)
    log.info("monitoring.exporter_started", bind=f"{host}:{port}")
    server.serve_forever()


if __name__ == "__main__":
    main()
