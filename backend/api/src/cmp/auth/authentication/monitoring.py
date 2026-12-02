"""Opening Grafana from the console (2026-12-02, ADR 0048).

The administrator is handed a one-minute token Grafana trusts
(`cmp.infrastructure.monitoring_token`), and the trail says so - the token's
id, never the token. The router decides who may ask; this mints and records.
"""

from __future__ import annotations

from datetime import datetime

from cmp.auth.identity.principal import Principal
from cmp.core.errors import ServiceUnavailable
from cmp.core.logging import get_logger
from cmp.db.sql import Conn
from cmp.domain.audit import service as audit
from cmp.domain.audit.service import Event
from cmp.infrastructure import monitoring_token

log = get_logger("cmp.monitoring")


async def open_grafana(conn: Conn, principal: Principal) -> tuple[str, datetime]:
    """Grafana's address with a fresh token in it, and when the token expires."""
    if not monitoring_token.enabled():
        raise ServiceUnavailable(
            "Monitoring is not set up: GRAFANA_URL and MONITORING_TOKEN_PRIVATE_KEY are needed."
        )
    try:
        token, jti, expires = monitoring_token.mint(principal.uuid)
    except monitoring_token.MonitoringKeyInvalid as exc:
        log.error("monitoring.key_invalid")
        raise ServiceUnavailable("Monitoring's signing key is not usable.") from exc
    await audit.record(
        conn,
        event=Event.MONITORING_TOKEN_ISSUED,
        entity_type="auth_user",
        entity_id=principal.user_id,
        subject_user_id=principal.user_id,
        detail={"token_id": jti},
    )
    return monitoring_token.grafana_login_url(token), expires
