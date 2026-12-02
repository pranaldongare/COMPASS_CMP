"""Router registry.

`ROUTERS` is the order routes are registered, which is also the order they are
matched. One placement is load-bearing: the **public** routers come before the
authenticated ones, so `/c/{token}` can never be shadowed by a path parameter on
another router.

The rest of the order is grouped for reading — identity, then the registry, then
the project lifecycle, then oversight — and nothing depends on it.
"""

from __future__ import annotations

from fastapi import APIRouter

from cmp.api.routers import public, v1

ROUTERS: tuple[APIRouter, ...] = (
    # System first: health and readiness must answer even if something below
    # fails to import cleanly in a partial deploy.
    v1.system_router,
    v1.auth_router,
    # Public before authenticated — see the module docstring.
    public.consent_router,
    public.rights_router,
    # An outside holder's ticket, by its link (0049).
    public.holder_tickets_router,
    public.breach_notices_router,
    # Reporting an incident with no account (0058).
    public.incident_reports_router,
    # An outside processor's retention action, by its link (ADR 0047).
    public.retention_links_router,
    # Identity and the reference registry.
    v1.users_router,
    v1.offices_router,
    v1.me_router,
    # The principal's own requests and nomination live under /me with the rest
    # of her surface; the DPO's register is its own area, in the oversight group.
    v1.rights_subject_router,
    v1.delegations_router,
    v1.registry_router,
    # The Legal office's registry (ADR 0033).
    v1.hr_categories_router,
    # The HR track's activities (ADR 0033).
    v1.hr_activities_router,
    # The project lifecycle, in the order it is walked.
    v1.projects_router,
    v1.notices_router,
    v1.notice_templates_router,
    v1.consents_router,
    v1.exchange_router,
    v1.transfers_router,
    # Oversight.
    v1.rights_router,
    v1.legal_holds_router,
    # Personal data breaches and the duties they start (S3-01).
    v1.breaches_router,
    v1.breach_tickets_router,
    v1.breach_settings_router,
    # Retention reviews: what to do when a consent or its data runs out (ADR 0047).
    v1.retention_router,
    v1.retention_actions_router,
    v1.datavault_connection_router,
    v1.datavault_request_router,
    v1.datavault_ticket_router,
    # VerifyEmail and the organisation's domains (ADR 0046).
    v1.employee_check_router,
    # Grafana, the technical monitoring: the administrator signs in from here.
    v1.monitoring_router,
    v1.monitoring_jwks_router,
    v1.portal_address_router,
    # A team's own tickets on rights requests - the portal channel.
    v1.tickets_router,
    v1.audit_router,
    # Analytics, audit and health reports, generated reports (ADR 0045).
    v1.analytics_router,
    v1.reports_router,
    # The words of every message the platform sends, for the office to edit.
    v1.messages_router,
    v1.dashboard_router,
)

__all__ = ["ROUTERS"]


def _development_routers() -> tuple[APIRouter, ...]:
    """Routers that exist only on a developer's machine, and only when asked."""
    from cmp.core.config import settings
    from cmp.infrastructure import devcodes

    routers: list[APIRouter] = []
    if devcodes.enabled():
        from cmp.api.routers.public.devcodes import router as devcodes_router

        routers.append(devcodes_router)
    if settings.sso_mock and settings.environment in ("local", "test"):
        from cmp.api.routers.public.devsso import router as devsso_router

        routers.append(devsso_router)
    if settings.dev_verify_email and settings.environment in ("local", "test"):
        # A stand-in for VerifyEmail (ADR 0046), so the employee check can be
        # tried end to end before the organisation's address is known.
        from cmp.api.routers.public.devverify import router as devverify_router

        routers.append(devverify_router)
    return tuple(routers)


ROUTERS = (*ROUTERS, *_development_routers())
