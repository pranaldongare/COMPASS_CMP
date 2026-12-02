"""The background work, counted for the monitoring (2026-12-02).

A task's ending is counted by name - never by an argument - into Redis, so a
restarted worker adds to the same figures; the exporter reads them, the queue
depths and the workers answering at each scrape, and answers the monitoring
server's address only.
"""

from __future__ import annotations

import io
from collections.abc import Iterator
from types import SimpleNamespace
from typing import Any

import pytest
from celery import signals

from cmp.core.config import settings
from cmp.tasks import monitoring
from cmp.tasks.app import celery_app

AUDIT = "cmp.maintenance.verify_audit_chain"
LOGIN_CODE = "cmp.notifications.send_login_code"


@pytest.fixture
def counts() -> Iterator[Any]:
    r = monitoring._redis()
    keys = (monitoring.RUNS, monitoring.SECONDS, monitoring.LAST_SUCCESS)
    saved = {k: r.hgetall(k) for k in keys}
    r.delete(*keys)
    yield r
    r.delete(*keys)
    for k, v in saved.items():
        if v:
            r.hset(k, mapping=v)


class _Sender:
    """What Celery passes as the sender: hashable, with a name and a request."""

    def __init__(self, name: str, task_id: str = "t-1") -> None:
        self.name = name
        self.request = SimpleNamespace(id=task_id)


def _task(name: str, task_id: str = "t-1") -> Any:
    return _Sender(celery_app.tasks[name].name, task_id)


def test_a_tasks_ending_is_counted_by_name_only(counts: Any) -> None:
    sender = _task(AUDIT, "id-1")
    signals.task_prerun.send(sender=sender, task_id="id-1", task=sender)
    signals.task_success.send(sender=sender, result=None)
    signals.task_failure.send(sender=_task(AUDIT, "id-2"), task_id="id-2", exception=ValueError())
    code = _task(LOGIN_CODE, "id-3")
    # A sign-in code's arguments travel with the request; the count never sees them.
    code.request.args = ["uuid", "+919876543210", "123456"]
    signals.task_retry.send(sender=code, request=code.request, reason="smtp down")
    # Not the platform's: not counted.
    signals.task_success.send(sender=_Sender("celery.backend_cleanup"), result=None)

    runs = counts.hgetall(monitoring.RUNS)
    assert runs == {f"{AUDIT}|succeeded": "1", f"{AUDIT}|failed": "1", f"{LOGIN_CODE}|retried": "1"}
    assert float(counts.hget(monitoring.LAST_SUCCESS, AUDIT)) > 0
    assert float(counts.hget(monitoring.SECONDS, AUDIT)) >= 0
    everything = str(runs) + str(counts.hgetall(monitoring.SECONDS))
    assert "+919876543210" not in everything and "123456" not in everything
    assert monitoring._started == {}


def test_a_count_that_cannot_be_written_never_fails_the_task(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class Down:
        def pipeline(self, **_: Any) -> Any:
            raise ConnectionError("redis away")

    monkeypatch.setattr(monitoring, "_redis", lambda: Down())
    monitoring.record(AUDIT, "succeeded", seconds=0.1)  # no exception


def _scrape(remote: str = "127.0.0.1", **headers: str) -> tuple[str, str]:
    app = monitoring.make_app()
    environ: dict[str, Any] = {
        "REQUEST_METHOD": "GET",
        "PATH_INFO": "/metrics",
        "QUERY_STRING": "",
        "REMOTE_ADDR": remote,
        "SERVER_NAME": "x",
        "SERVER_PORT": "9808",
        "wsgi.input": io.BytesIO(),
        "wsgi.url_scheme": "http",
        **headers,
    }
    status: list[str] = []
    body = b"".join(app(environ, lambda s, h: status.append(s)))
    return status[0], body.decode()


def test_the_exporter_serves_the_counts_to_the_monitoring_server(
    counts: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(monitoring, "_workers_answering", lambda: 2)
    monitoring.record(AUDIT, "succeeded", seconds=1.5)
    counts.hincrby(monitoring.RUNS, "cmp.not.a.real.task|succeeded", 1)

    status, text = _scrape()
    assert status.startswith("200")
    assert f'cmp_task_runs_total{{state="succeeded",task="{AUDIT}"}} 1.0' in text
    assert f'cmp_task_last_success_timestamp_seconds{{task="{AUDIT}"}}' in text
    assert 'cmp_queue_depth{queue="high_priority"}' in text
    assert "cmp_workers_answering 2.0" in text
    assert "cmp_task_counts_up 1.0" in text
    assert "cmp.not.a.real.task" not in text


def test_everybody_else_is_told_it_does_not_exist(monkeypatch: pytest.MonkeyPatch) -> None:
    assert _scrape(HTTP_X_FORWARDED_FOR="127.0.0.1")[0].startswith("404")
    assert _scrape(remote="10.9.9.9")[0].startswith("404")
    monkeypatch.setattr(settings, "metrics_allowed_ips", ("10.9.9.0/24",))
    monkeypatch.setattr(monitoring, "_workers_answering", lambda: 0)
    assert _scrape(remote="10.9.9.9")[0].startswith("200")
