"""The technical monitoring (2026-12-02): who may scrape, and who opens Grafana.

`/metrics` and the JWKS answer the monitoring server's address only, never a
request that came through a proxy, and nobody else learns they exist. An
administrator - only an administrator - gets a one-minute token Grafana
verifies with the API's public key; it names the account by uuid and carries
nothing personal; each one is on the trail. Nothing in a scrape is a person.
"""

from __future__ import annotations

import re
from typing import Any

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

from cmp.core.config import settings
from cmp.db.sql import fetch_one
from tests.http.conftest import SessionFactory
from tests.http.contract import call

GRAFANA = "https://grafana.monitoring.test"


def _pem() -> str:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return key.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    ).decode()


@pytest.fixture
def monitoring_on(monkeypatch: pytest.MonkeyPatch) -> str:
    from pydantic import SecretStr

    pem = _pem()
    monkeypatch.setattr(settings, "grafana_url", GRAFANA)
    monkeypatch.setattr(settings, "monitoring_token_private_key", SecretStr(pem))
    return pem


async def test_metrics_answer_the_monitoring_address_only(
    http: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    ok = await http.get("/metrics")
    assert ok.status_code == 200
    assert "http_requests_total" in ok.text or "http_request_duration" in ok.text

    # Through a proxy: refused whatever the socket says.
    proxied = await http.get("/metrics", headers={"X-Forwarded-For": "127.0.0.1"})
    assert proxied.status_code == 404
    assert "http_request" not in proxied.text

    # Another monitoring server configured: loopback is nobody special.
    monkeypatch.setattr(settings, "metrics_allowed_ips", ("10.20.30.0/24",))
    assert (await http.get("/metrics")).status_code == 404


async def test_only_the_administrator_may_open_the_monitoring(
    http: httpx.AsyncClient, session_for: SessionFactory
) -> None:
    admin = await session_for("admin")
    off = await call(http, "GET", "/monitoring", session=admin)
    assert off.json() == {"enabled": False}
    await call(http, "POST", "/monitoring/token", session=admin, expect=503)

    for role in ("dpo", "legal", "management", "dco"):
        someone = await session_for(role)
        await call(http, "GET", "/monitoring", session=someone, expect=403)
        await call(http, "POST", "/monitoring/token", session=someone, expect=403)

    # No session at all.
    await call(http, "POST", "/monitoring/token", expect=(401, 403))


async def test_the_token_is_short_signed_and_names_nobody(
    http: httpx.AsyncClient, session_for: SessionFactory, monitoring_on: str, db_pool: Any
) -> None:
    admin = await session_for("admin")
    assert (await call(http, "GET", "/monitoring", session=admin)).json() == {"enabled": True}

    opened = (await call(http, "POST", "/monitoring/token", session=admin)).json()
    assert opened["url"].startswith(f"{GRAFANA}/?auth_token=")
    token = opened["url"].split("auth_token=", 1)[1]

    keys = await http.get("/monitoring/jwks")
    assert keys.status_code == 200
    jwk = keys.json()["keys"][0]
    assert jwk["alg"] == "RS256" and "d" not in jwk
    public = jwt.PyJWK(jwk).key
    claims = jwt.decode(
        token, public, algorithms=["RS256"], audience="grafana", issuer="compass-cmp"
    )
    assert claims["sub"] == admin.uuid
    assert claims["role"] == "Admin"
    assert claims["exp"] - claims["iat"] == 60
    assert "@" not in token and not {"email", "name"} & set(claims)

    # Signed by this key and no other: a token minted elsewhere does not verify.
    forged = jwt.encode(dict(claims), _pem(), algorithm="RS256")
    with pytest.raises(jwt.InvalidSignatureError):
        jwt.decode(forged, public, algorithms=["RS256"], audience="grafana")

    async with db_pool.connection() as conn:
        row = await fetch_one(
            conn,
            "SELECT detail_json FROM audit_log WHERE event_type = 'auth.monitoring_token_issued' "
            "AND actor_user_id = %(u)s ORDER BY log_id DESC LIMIT 1",
            {"u": admin.user["id"]},
        )
    assert row is not None
    assert row["detail_json"]["token_id"] == claims["jti"]
    assert token not in str(row["detail_json"])


async def test_the_jwks_is_hidden_from_everybody_else(
    http: httpx.AsyncClient, monitoring_on: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    proxied = await http.get("/monitoring/jwks", headers={"X-Forwarded-For": "8.8.8.8"})
    assert proxied.status_code == 404
    monkeypatch.setattr(settings, "metrics_allowed_ips", ("10.20.30.0/24",))
    assert (await http.get("/monitoring/jwks")).status_code == 404


async def test_a_rotation_lists_the_previous_key(
    http: httpx.AsyncClient, monitoring_on: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    old = serialization.load_pem_private_key(_pem().encode(), password=None)
    old_public = old.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    monkeypatch.setattr(settings, "monitoring_token_previous_public_key", old_public.decode())
    keys = (await http.get("/monitoring/jwks")).json()["keys"]
    assert len(keys) == 2 and keys[0]["kid"] != keys[1]["kid"]


#: What must never appear in a scrape: an address, a mobile, a uuid, a token.
_PERSONAL = {
    "email": re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"),
    "mobile": re.compile(r"\+?91[6-9]\d{9}\b"),
    "uuid": re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b"),
    "token": re.compile(r"\b[A-Za-z0-9_-]{32,}\b"),
}


async def test_a_scrape_holds_no_personal_data(
    http: httpx.AsyncClient, session_for: SessionFactory
) -> None:
    """After requests that carry an address, a uuid in the path and a
    capability token, the scrape names routes by their template only."""
    dpo = await session_for("dpo")
    await call(http, "GET", "/auth/me", session=dpo)
    await http.get(
        f"/users/{dpo.uuid}",
        headers={"Cookie": "; ".join(f"{k}={v}" for k, v in dpo.cookies.items())},
    )
    await http.get("/c/" + "A" * 43)
    await http.post("/auth/otp/request", json={"contact": "someone.personal@http-suite.test"})

    text = (await http.get("/metrics")).text
    labels = " ".join(re.findall(r'="([^"]*)"', text))
    assert "A" * 43 not in text
    assert "someone.personal" not in text
    for name, pattern in _PERSONAL.items():
        # A metric's own name is long and word-like; a token can only hide in
        # a label's value.
        found = pattern.findall(labels if name == "token" else text)
        assert not found, f"{name} in /metrics: {found[:3]}"
