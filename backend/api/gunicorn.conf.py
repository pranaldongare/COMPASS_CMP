"""Gunicorn settings for the API in production (2026-12-02).

    gunicorn -c gunicorn.conf.py cmp.main:app

Prometheus multiprocess mode: every worker writes its counters to files in
PROMETHEUS_MULTIPROC_DIR, and `/metrics` reads them all, so one scrape sees
the whole API rather than one worker picked at random. The directory is
emptied when the master starts - files left by an earlier run would be
counted again - and a worker's live gauges are dropped when it exits.

The directory must be set in the service's environment (not `.env`: the
client library reads it at import, before settings load), writable by the
service user, and on local disk (tmpfs is ideal).
"""

from __future__ import annotations

import os
import shutil
from typing import Any

bind = os.environ.get("GUNICORN_BIND", "127.0.0.1:8000")
workers = int(os.environ.get("GUNICORN_WORKERS", "4"))
worker_class = "uvicorn.workers.UvicornWorker"
# The access log is the API's own (structlog, with tokens scrubbed); gunicorn's
# would print raw paths, `/c/{token}` included.
accesslog = None
forwarded_allow_ips = os.environ.get("FORWARDED_ALLOW_IPS", "127.0.0.1")


def _multiproc_dir() -> str | None:
    return os.environ.get("PROMETHEUS_MULTIPROC_DIR") or None


def on_starting(server: Any) -> None:
    path = _multiproc_dir()
    if path:
        if os.path.isdir(path):
            for entry in os.listdir(path):
                full = os.path.join(path, entry)
                if os.path.isdir(full):
                    shutil.rmtree(full)
                else:
                    os.unlink(full)
        else:
            os.makedirs(path, exist_ok=True)


def child_exit(server: Any, worker: Any) -> None:
    if _multiproc_dir():
        from prometheus_client import multiprocess

        multiprocess.mark_process_dead(worker.pid)
