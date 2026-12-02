"""The key service's `/metrics` (2026-12-02): the monitoring server's address
only, and nothing in it but routes, statuses, times and batch sizes - never a
value, a field name, a data type or a key."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

import pytest

SECRET_NAME = "Amruta Shukla"


@pytest.fixture
def loopback() -> Iterator[Any]:
    from app.main import app
    from fastapi.testclient import TestClient

    with TestClient(app, client=("127.0.0.1", 50000)) as c:
        yield c


def test_the_monitoring_address_reads_it(loopback: Any) -> None:
    body = {
        "data": [{"fullName": SECRET_NAME, "panNumber": "ABCDE1234F"}],
        "key": {"fullName": "NAME", "panNumber": "ORG_ID"},
    }
    sealed = loopback.post("/bulk_encrypt", json=body)
    assert sealed.status_code == 200
    loopback.post("/bulk_decrypt", json={"data": sealed.json()["data"], "key": body["key"]})
    loopback.get("/no-such-route-" + "x" * 40)

    text = loopback.get("/metrics").text
    assert 'dkms_requests_total{route="/bulk_encrypt",status="200"}' in text
    assert 'dkms_batch_records_count{route="/bulk_encrypt"}' in text
    assert 'route="other"' in text
    for leak in (SECRET_NAME, "ABCDE1234F", "fullName", "panNumber", "SE::", "x" * 40):
        assert leak not in text, leak


def test_everybody_else_is_told_it_does_not_exist(client: Any, loopback: Any) -> None:
    # The suite's default client is not an address at all.
    assert client.get("/metrics").status_code == 404
    proxied = loopback.get("/metrics", headers={"X-Forwarded-For": "127.0.0.1"})
    assert proxied.status_code == 404


def test_the_allowed_list_is_checked_at_startup(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.config import Settings
    from pydantic import ValidationError

    monkeypatch.setenv("DKMS_METRICS_ALLOWED_IPS", "10.0.0.0/24,monitoring.internal")
    with pytest.raises(ValidationError, match="DKMS_METRICS_ALLOWED_IPS"):
        Settings()
