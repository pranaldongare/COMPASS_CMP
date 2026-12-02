"""Version 1 of the authenticated API.

Every route here requires a session, and every one names its guard in its
signature — a route with no guard is a route that is open, and that should be
visible on the line that declares it rather than inferred from its absence.

Versioned as a package rather than a URL prefix. The paths are unprefixed today
because the console is the only client and ships with the API; when a second
client exists, a `v2` package can carry changed contracts while `v1` keeps
serving the first one, and the mount point is one line in `bootstrap.routers`.
"""

from cmp.api.routers.v1.analytics import reports_router
from cmp.api.routers.v1.analytics import router as analytics_router
from cmp.api.routers.v1.audit import router as audit_router
from cmp.api.routers.v1.auth import router as auth_router
from cmp.api.routers.v1.breach_settings import router as breach_settings_router
from cmp.api.routers.v1.breach_tickets import router as breach_tickets_router
from cmp.api.routers.v1.breaches import router as breaches_router
from cmp.api.routers.v1.consents import router as consents_router
from cmp.api.routers.v1.dashboard import router as dashboard_router
from cmp.api.routers.v1.datavault import connection_router as datavault_connection_router
from cmp.api.routers.v1.datavault import request_router as datavault_request_router
from cmp.api.routers.v1.datavault import ticket_router as datavault_ticket_router
from cmp.api.routers.v1.delegations import router as delegations_router
from cmp.api.routers.v1.employee_check import router as employee_check_router
from cmp.api.routers.v1.exchange import router as exchange_router
from cmp.api.routers.v1.hr_activities import router as hr_activities_router
from cmp.api.routers.v1.hr_categories import router as hr_categories_router
from cmp.api.routers.v1.legal_holds import router as legal_holds_router
from cmp.api.routers.v1.me import router as me_router
from cmp.api.routers.v1.messages import router as messages_router
from cmp.api.routers.v1.monitoring import jwks_router as monitoring_jwks_router
from cmp.api.routers.v1.monitoring import router as monitoring_router
from cmp.api.routers.v1.notice_templates import router as notice_templates_router
from cmp.api.routers.v1.notices import router as notices_router
from cmp.api.routers.v1.offices import router as offices_router
from cmp.api.routers.v1.portal_address import router as portal_address_router
from cmp.api.routers.v1.projects import router as projects_router
from cmp.api.routers.v1.registry import router as registry_router
from cmp.api.routers.v1.retention import actions_router as retention_actions_router
from cmp.api.routers.v1.retention import router as retention_router
from cmp.api.routers.v1.rights import router as rights_router
from cmp.api.routers.v1.rights import subject_router as rights_subject_router
from cmp.api.routers.v1.rights import ticket_router as tickets_router
from cmp.api.routers.v1.system import router as system_router
from cmp.api.routers.v1.transfers import router as transfers_router
from cmp.api.routers.v1.users import router as users_router

__all__ = [
    "analytics_router",
    "audit_router",
    "auth_router",
    "breach_settings_router",
    "breach_tickets_router",
    "breaches_router",
    "consents_router",
    "dashboard_router",
    "datavault_connection_router",
    "datavault_request_router",
    "datavault_ticket_router",
    "delegations_router",
    "employee_check_router",
    "exchange_router",
    "hr_activities_router",
    "hr_categories_router",
    "legal_holds_router",
    "me_router",
    "messages_router",
    "monitoring_jwks_router",
    "monitoring_router",
    "notice_templates_router",
    "notices_router",
    "offices_router",
    "portal_address_router",
    "projects_router",
    "registry_router",
    "reports_router",
    "retention_actions_router",
    "retention_router",
    "rights_router",
    "rights_subject_router",
    "system_router",
    "tickets_router",
    "transfers_router",
    "users_router",
]
