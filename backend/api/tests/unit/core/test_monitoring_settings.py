"""The monitoring's settings fail at startup, not at the first scrape or the
first administrator who opens Grafana (2026-12-02); and gunicorn's hooks keep
the multiprocess metrics honest."""

from __future__ import annotations

import importlib.util
import os
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa

# Imported before any test sets PROMETHEUS_MULTIPROC_DIR: the client picks
# single- or multi-process counters once, at its first import, for the whole
# process - the suite's API included.
from prometheus_client import multiprocess
from pydantic import ValidationError

from cmp.core.config import Settings
from tests.unit.core.test_production_guards import PRODUCTION


def _local(**kw: Any) -> Settings:
    return Settings(_env_file=None, **kw)


def _pem(key: Any) -> str:
    return key.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    ).decode()


def test_allowed_addresses_are_addresses_or_networks() -> None:
    s = _local(metrics_allowed_ips="10.0.5.7, 10.0.6.0/28,::1")
    assert s.metrics_allowed_ips == ("10.0.5.7", "10.0.6.0/28", "::1")
    with pytest.raises(ValidationError, match="not an address or network"):
        _local(metrics_allowed_ips="monitoring.internal")


def test_the_signing_key_must_be_a_real_rsa_key() -> None:
    good = _pem(rsa.generate_private_key(public_exponent=65537, key_size=2048))
    assert _local(monitoring_token_private_key=good).monitoring_token_private_key
    with pytest.raises(ValidationError, match="not a PEM private key"):
        _local(monitoring_token_private_key="not a key")
    with pytest.raises(ValidationError, match="RSA key of 2048"):
        _local(monitoring_token_private_key=_pem(ec.generate_private_key(ec.SECP256R1())))
    with pytest.raises(ValidationError, match="RSA key of 2048"):
        _local(
            monitoring_token_private_key=_pem(
                rsa.generate_private_key(public_exponent=65537, key_size=1024)  # noqa: S505 - refused
            )
        )


def test_grafana_must_be_https_in_production() -> None:
    with pytest.raises(ValidationError, match="GRAFANA_URL must be an https"):
        Settings(**{**PRODUCTION, "grafana_url": "http://grafana.internal"})
    s = Settings(**{**PRODUCTION, "grafana_url": "https://grafana.internal/"})
    assert s.grafana_url == "https://grafana.internal"


def _gunicorn_conf() -> Any:
    path = Path(__file__).resolve().parents[3] / "gunicorn.conf.py"
    spec = importlib.util.spec_from_file_location("gunicorn_conf", path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_gunicorn_empties_the_metrics_directory_and_forgets_dead_workers(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    conf = _gunicorn_conf()
    assert conf.worker_class == "uvicorn.workers.UvicornWorker"
    assert conf.accesslog is None
    target = tmp_path / "prom"
    target.mkdir()
    (target / "counter_123.db").write_bytes(b"stale")
    monkeypatch.setenv("PROMETHEUS_MULTIPROC_DIR", str(target))
    conf.on_starting(None)
    assert os.listdir(target) == []

    marked: list[int] = []
    monkeypatch.setattr(multiprocess, "mark_process_dead", marked.append)
    conf.child_exit(None, SimpleNamespace(pid=4242))
    assert marked == [4242]


def test_without_the_directory_gunicorn_does_nothing(monkeypatch: pytest.MonkeyPatch) -> None:
    conf = _gunicorn_conf()
    monkeypatch.delenv("PROMETHEUS_MULTIPROC_DIR", raising=False)
    conf.on_starting(None)
    conf.child_exit(None, SimpleNamespace(pid=1))
