"""A task that fails is logged by the type of what it raised, not its words.

smtplib's exceptions carry the recipient's address in their words, and the
worker's `task.failed` line is kept wherever the logs go; the type is what an
operator needs to tell a busy server from a refused login.
"""

from __future__ import annotations

import smtplib
from typing import Any

import pytest

from cmp.tasks import app as task_app


def test_a_failed_task_is_logged_by_type_only(monkeypatch: pytest.MonkeyPatch) -> None:
    lines: list[tuple[str, dict[str, Any]]] = []

    class Recorder:
        def error(self, event: str, **kw: Any) -> None:
            lines.append((event, kw))

    monkeypatch.setattr(task_app, "log", Recorder())
    error = smtplib.SMTPRecipientsRefused({"asha.rao@corp.example": (450, b"Mailbox busy")})
    task_app._log_task_failure(task_id="t-1", exception=error)
    [(event, kw)] = lines
    assert event == "task.failed"
    assert kw["exc_type"] == "SMTPRecipientsRefused"
    assert "asha.rao" not in repr(kw)
