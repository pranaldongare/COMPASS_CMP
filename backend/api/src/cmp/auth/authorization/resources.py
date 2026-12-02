"""The things a permission can be about.

Twenty-six names, each corresponding to one row of the API reference's permission
tables. They are strings rather than an enum for one reason: a route names its
resource inline — `RequireResource("project")` — and an enum member there would
be noise without adding safety, because `verify_resources()` below checks the
whole set at import.

**A resource absent from this module is denied to everyone.** That is the
default, and it is why adding an endpoint for something new fails closed rather
than open.
"""

from __future__ import annotations

from typing import Final

# --------------------------------------------------------------- identity
USER: Final = "user"
ME: Final = "me"

# --------------------------------------------------------------- registry
PURPOSE: Final = "purpose"
PROCESSOR: Final = "processor"
DATA_SOURCE: Final = "data_source"

# --------------------------------------------------------------- projects
PROJECT: Final = "project"
APPROVAL: Final = "approval"
SITE: Final = "site"

# ---------------------------------------------------------------- notices
NOTICE: Final = "notice"

# ---------------------------------------------------------------- consent
LINK: Final = "link"
CONSENT: Final = "consent"

# --------------------------------------------------------------- exchange
EXPORT: Final = "export"
IMPORT: Final = "import"
COLLECTION: Final = "collection"
ASSET: Final = "asset"

# ----------------------------------------------------------------- audit
AUDIT: Final = "audit"

# ---------------------------------------------------------------- rights
RIGHTS_REQUEST: Final = "rights_request"
#: A ticket on a rights request, addressed to a member of staff: the portal
#: channel for a holder that is one of our own teams.
TICKET: Final = "ticket"
#: What stops an erasure until it is released: a hold on an asset or a person.
LEGAL_HOLD: Final = "legal_hold"
#: The Government's s.16 list of countries transfers may not go to.
RESTRICTED_COUNTRY: Final = "restricted_country"
#: A personal data breach, its determination, assessment and duties.
BREACH: Final = "breach"
#: A breach ticket addressed to a member of staff (S3-08): their own only.
BREACH_TICKET: Final = "breach_ticket"
#: Who hears of a breach, and how (0058): the office's settings, no breach in them.
BREACH_SETTINGS: Final = "breach_settings"
#: Where DataVault is reached and with what key (0070): the administrator's.
DATAVAULT_CONNECTION: Final = "datavault_connection"
#: The address links to the portal start with (0072): the administrator's.
PORTAL_ADDRESS: Final = "portal_address"
#: VerifyEmail and the organisation's domains (0075): the administrator's.
EMPLOYEE_CHECK: Final = "employee_check"
#: Signing in to Grafana, the monitoring (2026-12-02): the administrator's.
MONITORING: Final = "monitoring"
#: Retention reviews (0076, ADR 0047): the officers' register, the settings,
#: and each one's own actions.
RETENTION: Final = "retention"
RETENTION_SETTING: Final = "retention_setting"
RETENTION_ACTION: Final = "retention_action"

#: The words of a message the platform sends, per junction and channel.
MESSAGE_TEMPLATE: Final = "message_template"

# ------------------------------------------------------------------ the HR track
#: A notice template: the DPO office's (0044) and the Legal office's (ADR 0033).
NOTICE_TEMPLATE: Final = "notice_template"
#: A category of HR activity, the Legal office's registry (ADR 0033).
HR_CATEGORY: Final = "hr_category"
#: Analytics and reports (2026-11-23, ADR 0045).
ANALYTICS: Final = "analytics"
AUDIT_REPORT: Final = "audit_report"
HEALTH_REPORT: Final = "health_report"
ANALYTICS_SETTING: Final = "analytics_setting"
REPORT: Final = "report"

#: Every resource this system knows about. `verify_resources()` asserts the
#: matrix and this set agree, so a resource named in one and not the other is an
#: import-time failure rather than a silent deny in production.
ALL: Final[frozenset[str]] = frozenset(
    {
        USER,
        ME,
        PURPOSE,
        PROCESSOR,
        DATA_SOURCE,
        PROJECT,
        APPROVAL,
        SITE,
        NOTICE,
        LINK,
        CONSENT,
        EXPORT,
        IMPORT,
        COLLECTION,
        ASSET,
        AUDIT,
        RIGHTS_REQUEST,
        MESSAGE_TEMPLATE,
        TICKET,
        ANALYTICS,
        AUDIT_REPORT,
        HEALTH_REPORT,
        ANALYTICS_SETTING,
        REPORT,
        LEGAL_HOLD,
        RESTRICTED_COUNTRY,
        BREACH,
        BREACH_TICKET,
        BREACH_SETTINGS,
        DATAVAULT_CONNECTION,
        PORTAL_ADDRESS,
        EMPLOYEE_CHECK,
        MONITORING,
        RETENTION,
        RETENTION_SETTING,
        RETENTION_ACTION,
        NOTICE_TEMPLATE,
        HR_CATEGORY,
    }
)
