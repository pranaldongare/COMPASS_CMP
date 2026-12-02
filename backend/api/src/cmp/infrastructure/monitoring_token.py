"""The token an administrator opens Grafana with (2026-12-02).

Grafana's own JWT sign-in trusts a token signed by a key whose public half it
reads from the API (`/monitoring/jwks`). The console asks for one, the
browser carries it to Grafana once, and Grafana starts its own session.

- **Its own key** (`MONITORING_TOKEN_PRIVATE_KEY`, RSA, RS256): never a
  session, cookie or sealing secret, so a leak of one is not a leak of the
  other. During a rotation the previous public key is listed beside it.
- **One minute.** Long enough for the browser to open Grafana; a token
  copied out of a browser history is dead by the time anyone reads it.
  Grafana takes it in the address (`?auth_token=`), so it may reach
  Grafana's access log - which is why it is short-lived and carries nothing
  about the person.
- **Nothing personal.** The login is the account's uuid; no name, no email.
  The audit trail says whose uuid it is (`auth.monitoring_token_issued`).
"""

from __future__ import annotations

import base64
import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from typing import Any, Final

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.rsa import RSAPrivateKey, RSAPublicKey

from cmp.core.config import settings

ISSUER: Final = "compass-cmp"
AUDIENCE: Final = "grafana"
LIFETIME: Final = timedelta(seconds=60)
#: Grafana's organisation role for every token: administrators only.
GRAFANA_ROLE: Final = "Admin"


class MonitoringKeyInvalid(ValueError):
    """The configured key is not a usable RSA key."""


def enabled() -> bool:
    """Both a Grafana address and a signing key: otherwise no button, no token."""
    return bool(settings.grafana_url and settings.monitoring_token_private_key.get_secret_value())


@lru_cache(maxsize=4)
def _private(pem: str) -> RSAPrivateKey:
    try:
        key = serialization.load_pem_private_key(pem.encode(), password=None)
    except (ValueError, TypeError) as exc:
        raise MonitoringKeyInvalid("MONITORING_TOKEN_PRIVATE_KEY is not a PEM private key") from exc
    if not isinstance(key, RSAPrivateKey) or key.key_size < 2048:
        raise MonitoringKeyInvalid("MONITORING_TOKEN_PRIVATE_KEY must be an RSA key of 2048+ bits")
    return key


@lru_cache(maxsize=4)
def _public(pem: str) -> RSAPublicKey:
    try:
        key = serialization.load_pem_public_key(pem.encode())
    except (ValueError, TypeError) as exc:
        raise MonitoringKeyInvalid(
            "MONITORING_TOKEN_PREVIOUS_PUBLIC_KEY is not a PEM public key"
        ) from exc
    if not isinstance(key, RSAPublicKey):
        raise MonitoringKeyInvalid("MONITORING_TOKEN_PREVIOUS_PUBLIC_KEY must be an RSA key")
    return key


def _b64(n: int) -> str:
    raw = n.to_bytes((n.bit_length() + 7) // 8, "big")
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _kid(key: RSAPublicKey) -> str:
    der = key.public_bytes(
        serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    return hashlib.sha256(der).hexdigest()[:16]


def _jwk(key: RSAPublicKey) -> dict[str, str]:
    numbers = key.public_numbers()
    return {
        "kty": "RSA",
        "use": "sig",
        "alg": "RS256",
        "kid": _kid(key),
        "n": _b64(numbers.n),
        "e": _b64(numbers.e),
    }


def jwks() -> dict[str, Any]:
    """The public keys Grafana verifies with: the current one, and the previous
    one while a rotation is under way. Empty when monitoring is off."""
    keys: list[dict[str, str]] = []
    pem = settings.monitoring_token_private_key.get_secret_value()
    if pem:
        keys.append(_jwk(_private(pem).public_key()))
    previous = settings.monitoring_token_previous_public_key.strip()
    if previous:
        keys.append(_jwk(_public(previous)))
    return {"keys": keys}


def mint(user_uuid: str, *, now: datetime | None = None) -> tuple[str, str, datetime]:
    """A signed token for one administrator: (token, its id, when it expires)."""
    key = _private(settings.monitoring_token_private_key.get_secret_value())
    issued = now or datetime.now(UTC)
    expires = issued + LIFETIME
    jti = secrets.token_hex(16)
    claims = {
        "iss": ISSUER,
        "aud": AUDIENCE,
        "sub": user_uuid,
        "login": f"cmp-{user_uuid}",
        "role": GRAFANA_ROLE,
        "iat": int(issued.timestamp()),
        "nbf": int(issued.timestamp()) - 5,
        "exp": int(expires.timestamp()),
        "jti": jti,
    }
    token = jwt.encode(claims, key, algorithm="RS256", headers={"kid": _kid(key.public_key())})
    return token, jti, expires


def grafana_login_url(token: str) -> str:
    """Where the browser goes: Grafana takes the token from `auth_token`."""
    return f"{settings.grafana_url}/?auth_token={token}"


def main() -> None:
    """Print the JWKS for Grafana's `jwk_set_file`:

    python -m cmp.infrastructure.monitoring_token > /etc/grafana/cmp-jwks.json
    """
    import json
    import sys

    keys = jwks()
    if not keys["keys"]:
        sys.exit("MONITORING_TOKEN_PRIVATE_KEY is not set: there is no key to publish.")
    sys.stdout.write(json.dumps(keys, indent=2) + "\n")


if __name__ == "__main__":
    main()
