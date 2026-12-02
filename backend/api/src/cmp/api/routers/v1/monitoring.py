"""Opening Grafana, the technical monitoring, from the console (2026-12-02).

`GET /monitoring` - whether monitoring sign-in is set up (`GRAFANA_URL` and a
signing key), for the console to show **Open monitoring** or not.
`POST /monitoring/token` - a one-minute token and the Grafana address to open
with it. The administrator's alone (the product owner, 2026-12-01), signed
in with the second factor as every console session is; each token is on the
trail.
`GET /monitoring/jwks` - the public keys Grafana verifies tokens with. No
session: Grafana's server reads it, and only from `METRICS_ALLOWED_IPS`;
everybody else is told it does not exist.

None of this is on the portal, so none of it is in the relay's allow-list.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends

from cmp.api.dependencies import MonitoringUser
from cmp.api.dependencies.monitoring_address import require_monitoring_address
from cmp.core.errors import ServiceUnavailable
from cmp.core.logging import get_logger
from cmp.db.pool import transaction
from cmp.domain.audit import service as audit
from cmp.domain.audit.service import Event
from cmp.infrastructure import monitoring_token
from cmp.schemas.common import Out

log = get_logger("cmp.monitoring")

router = APIRouter(prefix="/monitoring", tags=["monitoring"])
jwks_router = APIRouter(prefix="/monitoring", tags=["monitoring"])


class MonitoringOut(Out):
    #: Monitoring sign-in is set up: Grafana's address and a signing key.
    enabled: bool


class MonitoringTokenOut(Out):
    #: Grafana's address with the token in it: open it, once.
    url: str
    expires_at: datetime


@router.get("", response_model=MonitoringOut, summary="Is monitoring sign-in set up")
async def monitoring_status(principal: MonitoringUser) -> dict[str, Any]:
    return {"enabled": monitoring_token.enabled()}


@router.post(
    "/token",
    response_model=MonitoringTokenOut,
    summary="Open Grafana: a one-minute token for this administrator",
)
async def monitoring_open(principal: MonitoringUser) -> dict[str, Any]:
    if not monitoring_token.enabled():
        raise ServiceUnavailable(
            "Monitoring is not set up: GRAFANA_URL and MONITORING_TOKEN_PRIVATE_KEY are needed."
        )
    try:
        token, jti, expires = monitoring_token.mint(principal.uuid)
    except monitoring_token.MonitoringKeyInvalid as exc:
        log.error("monitoring.key_invalid")
        raise ServiceUnavailable("Monitoring's signing key is not usable.") from exc
    async with transaction() as conn:
        await audit.record(
            conn,
            event=Event.MONITORING_TOKEN_ISSUED,
            entity_type="auth_user",
            entity_id=principal.user_id,
            subject_user_id=principal.user_id,
            detail={"token_id": jti},
        )
    return {"url": monitoring_token.grafana_login_url(token), "expires_at": expires}


@jwks_router.get(
    "/jwks",
    include_in_schema=False,
    dependencies=[Depends(require_monitoring_address)],
)
async def monitoring_jwks() -> dict[str, Any]:
    try:
        return monitoring_token.jwks()
    except monitoring_token.MonitoringKeyInvalid as exc:
        log.error("monitoring.key_invalid")
        raise ServiceUnavailable("Monitoring's signing key is not usable.") from exc
