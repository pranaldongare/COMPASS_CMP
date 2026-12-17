"""The audit trail.

Built second, before any resource that writes. Retrofitting audit coverage across
a finished codebase means hand-checking every write path, and missing some.

Three rules this module exists to hold:

1. **Only services record.** A router that writes to the database bypasses the
   audit call; that is how audit trails end up patchy. `record()` takes the
   connection the service is already inside, so the audit row and the change it
   describes commit or roll back together. An audited change that rolled back is
   a lie, and a change that committed without its audit row is worse.

2. **`entity_type` is the table name, exactly.** Free text produces
   `consent_artefact`, `ConsentArtefact` and `consent` in the same column within a
   month, and the rights-request query then silently misses rows. The vocabulary
   below is closed and validated.

3. **Actor and subject are different people.** When a DCO runs an export the
   actor is the DCO and the subject is null. When a data subject withdraws, both
   are her. Confusing the two makes the DSAR query wrong in the direction that
   under-reports.
"""

from __future__ import annotations

import json
from typing import Any, Final

from psycopg.types.json import Jsonb

from cmp.core.context import current_context
from cmp.core.logging import get_logger
from cmp.db.sql import Conn, fetch_all, fetch_one
from cmp.infrastructure.dkms.blind import index_of

log = get_logger("cmp.audit")

# The table names that may appear in audit_log.entity_type. Exactly the 22 tables
# of DATA-MODEL.md - no display names, no aggregates, no invented nouns.
ENTITY_TYPES: Final[frozenset[str]] = frozenset(
    {
        "auth_user",
        "person_type_history",
        "processor",
        "data_source",
        "purpose",
        "project",
        "project_status_history",
        "project_approval",
        "project_site",
        "notice",
        "notice_purpose",
        "notice_language",
        # The DPO's notice written before a project exists (0044).
        "notice_template",
        "consent_link",
        "consent_artefact",
        "consent_purpose_grant",
        "export_log",
        "export_line",
        "import_batch",
        "collection",
        "data_asset",
        "asset_consent",
        "audit_log",
        "delegation",
        # The rights module: a data principal's request, the holders it was
        # ticketed to, the erasure scope it decided, and a nomination.
        "rights_request",
        "rights_request_holder",
        "rights_request_item",
        "nomination",
        # What stops an erasure until it is released (S2-03).
        "legal_hold",
        # The Government's s.16 list, as the office keeps it (S2-04).
        "restricted_country",
        # A personal data breach and its duties (S3-01).
        "breach",
        # A notice to the people a breach affected (S3-03). Her notification
        # names this, not the breach, which is the office's alone.
        "breach_notice",
        # A breach ticket (S3-08): named by the breach reference only.
        "breach_ticket",
        # An incident reported through the public link (0058), and how the
        # office has set up who hears of one. Neither belongs to an office.
        "incident_report",
        "breach_settings",
        # Where DataVault is reached (0070): the administrator's one row.
        "datavault_connection",
        # Where VerifyEmail is reached, and the organisation's domains (0075).
        "employee_check_connection",
        # Retention reviews and their settings (0076, ADR 0047).
        "retention_review",
        "retention_setting",
        "portal_address",
        # The office's replacement words for a message junction.
        "message_template",
        # The Legal office's category of HR activity (0052, ADR 0033): its
        # processors and its HR PoCs are recorded against it.
        "hr_category",
        # A version of a Legal office template: what Legal approves (0053).
        "template_version",
        # Analytics (0074, ADR 0045): a generated report and its schedule, a
        # metric's target, the one row of analytics settings.
        "report",
        "report_schedule",
        "analytics_target",
        "analytics_setting",
    }
)


class Event:
    """Closed event vocabulary.

    Grouped by the resource they concern. Adding one means adding it here, which
    is the point: a grep for `Event.` enumerates everything the platform claims
    to have recorded.
    """

    # accounts
    USER_CREATED = "user.created"
    USER_UPDATED = "user.updated"
    USER_ROLE_CHANGED = "user.role_changed"
    USER_DEACTIVATED = "user.deactivated"
    USER_REACTIVATED = "user.reactivated"
    USER_PERSON_TYPE_CHANGED = "user.person_type_changed"
    USER_MFA_RESET = "user.mfa_reset"
    USER_SESSIONS_REVOKED = "user.sessions_revoked"
    USER_INVITED = "user.invited"
    USER_ACTIVATED = "user.activated"
    USER_STAFF_ACCESS_ENDED = "user.staff_access_ended"
    #: A breach-only login granted, and ended (S3-09). Detail: the breach
    #: reference and the cause - never a name or an address.
    USER_TEMPORARY_ACCESS_GRANTED = "user.temporary_access_granted"
    USER_TEMPORARY_ACCESS_ENDED = "user.temporary_access_ended"
    USER_CONTACT_CHANGED = "user.contact_changed"
    #: The person confirmed they are 18 or over (0078): at sign-up, through a
    #: consent link, or on the portal when asked. Detail: where - never a date.
    USER_ADULT_CONFIRMED = "user.adult_confirmed"
    #: The processors a DCO or an RCO collects for, set by the administrator
    #: (0050). Detail: the processor uuids before and after.
    USER_PROCESSORS_SET = "user.processors_set"
    #: The categories an HR PoC runs activities in, set by the administrator
    #: (0052). Detail: the category codes before and after; on Legal's trail.
    USER_CATEGORIES_SET = "user.categories_set"

    # authentication
    LOGIN_SUCCEEDED = "auth.login_succeeded"
    LOGIN_FAILED = "auth.login_failed"
    LOGIN_LOCKED_OUT = "auth.login_locked_out"
    MFA_VERIFIED = "auth.mfa_verified"
    MFA_FAILED = "auth.mfa_failed"
    OTP_REQUESTED = "auth.otp_requested"
    OTP_VERIFIED = "auth.otp_verified"
    OTP_FAILED = "auth.otp_failed"
    LOGOUT = "auth.logout"
    PASSWORD_CHANGED = "auth.password_changed"
    PASSWORD_RESET_REQUESTED = "auth.password_reset_requested"
    PASSWORD_RESET_COMPLETED = "auth.password_reset_completed"
    ACCESS_DENIED = "auth.access_denied"  # every 403 is audited
    #: A consent link's sign-in through the organisation (ADR 0034). Never the
    #: claims: the account, the link, and for a conflict which account the
    #: asserted address already belongs to.
    SSO_SIGNED_IN = "auth.sso_signed_in"
    #: An administrator opened the monitoring (Grafana) from the console
    #: (2026-12-02). Detail: the token's id - never the token.
    MONITORING_TOKEN_ISSUED = "auth.monitoring_token_issued"
    SSO_ACCOUNT_CREATED = "auth.sso_account_created"
    SSO_IDENTITY_CONFLICT = "auth.sso_identity_conflict"
    SSO_ASSERTION_REFUSED = "auth.sso_assertion_refused"

    # registry
    PURPOSE_CREATED = "purpose.created"
    PURPOSE_UPDATED = "purpose.updated"
    PURPOSE_ACTIVATED = "purpose.activated"
    PURPOSE_RETIRED = "purpose.retired"
    PROCESSOR_CREATED = "processor.created"
    PROCESSOR_UPDATED = "processor.updated"
    PROCESSOR_SUSPENDED = "processor.suspended"
    PROCESSOR_REINSTATED = "processor.reinstated"
    SOURCE_CREATED = "source.created"
    SOURCE_UPDATED = "source.updated"
    SOURCE_SUSPENDED = "source.suspended"
    SOURCE_REINSTATED = "source.reinstated"
    #: A source changed hands. Every project deploying it follows, so this is
    #: one event with many consequences - the count is in the detail.
    SOURCE_OWNER_ASSIGNED = "source.owner_assigned"

    # projects
    PROJECT_CREATED = "project.created"
    PROJECT_UPDATED = "project.updated"
    PROJECT_TRANSITIONED = "project.transitioned"
    PROJECT_DCO_ASSIGNED = "project.dco_assigned"
    #: A collector was proposed for a project the DPO had already approved,
    #: and the two answers that can follow. Separate events rather than one
    #: with a flag, because "who approved this partner and when" is a question
    #: asked on its own and an event type is what makes it answerable.
    PROCESSOR_REQUESTED = "project.processor_requested"
    PROCESSOR_APPROVED = "project.processor_approved"
    PROCESSOR_REJECTED = "project.processor_rejected"
    PROJECT_CLOSED = "project.closed"
    APPROVAL_UPLOADED = "approval.uploaded"
    APPROVAL_PROOF_DOWNLOADED = "approval.proof_downloaded"
    SITE_CREATED = "site.created"
    SITE_UPDATED = "site.updated"
    SITE_DEACTIVATED = "site.deactivated"
    SITE_AGENT_ASSIGNED = "site.agent_assigned"
    #: A data source was attached to a site, or detached from it. The source
    #: carries its owner and the project follows the primary site, so this event
    #: is the record of *why* a project appeared in somebody else's list.
    #:
    #: The string still says `dco_assigned` because rows written before sources
    #: carried ownership say that, and renaming it would split one history into
    #: two names for the same thing.
    SITE_DCO_ASSIGNED = "site.dco_assigned"
    #: A capability link was replaced: the old one revoked, a new one minted.
    #: Two events would be truthful and would separate a single decision.
    LINK_REMINTED = "link.reminted"

    # delegation
    DELEGATION_GRANTED = "delegation.granted"
    DELEGATION_REVOKED = "delegation.revoked"

    # notices
    NOTICE_CREATED = "notice.created"
    NOTICE_UPDATED = "notice.updated"
    NOTICE_DELETED = "notice.deleted"
    NOTICE_PURPOSE_ATTACHED = "notice.purpose_attached"
    NOTICE_PURPOSE_DETACHED = "notice.purpose_detached"
    #: Rule 3(b) narrowed for one notice, without touching the shared purpose.
    NOTICE_PURPOSE_OVERRIDDEN = "notice.purpose_overridden"
    NOTICE_LANGUAGE_ADDED = "notice.language_added"
    NOTICE_LANGUAGE_UPDATED = "notice.language_updated"
    NOTICE_LANGUAGE_APPROVED = "notice.language_approved"
    NOTICE_PUBLISHED = "notice.published"
    NOTICE_SUPERSEDED = "notice.superseded"
    #: The DPO's templates (0044): written, edited, retired, and used - a
    #: project's draft notice made from one is `notice.created` with the
    #: template named in its detail.
    NOTICE_TEMPLATE_CREATED = "notice_template.created"
    NOTICE_TEMPLATE_UPDATED = "notice_template.updated"
    NOTICE_TEMPLATE_PURPOSE_ATTACHED = "notice_template.purpose_attached"
    NOTICE_TEMPLATE_PURPOSE_DETACHED = "notice_template.purpose_detached"
    NOTICE_TEMPLATE_LANGUAGE_SET = "notice_template.language_set"
    NOTICE_TEMPLATE_LANGUAGE_REMOVED = "notice_template.language_removed"
    NOTICE_TEMPLATE_RETIRED = "notice_template.retired"
    NOTICE_TEMPLATE_REACTIVATED = "notice_template.reactivated"
    #: The Legal office's categories of HR activity (0052). Processors set is
    #: the whole list, before and after, by processor uuid and role.
    HR_CATEGORY_CREATED = "hr_category.created"
    HR_CATEGORY_UPDATED = "hr_category.updated"
    HR_CATEGORY_RETIRED = "hr_category.retired"
    HR_CATEGORY_REACTIVATED = "hr_category.reactivated"
    HR_CATEGORY_PROCESSORS_SET = "hr_category.processors_set"
    #: A Legal office template's versions (0053): opened as a draft, edited,
    #: approved (frozen, with each language's hash in the detail), retired.
    TEMPLATE_VERSION_OPENED = "template_version.opened"
    TEMPLATE_VERSION_UPDATED = "template_version.updated"
    TEMPLATE_VERSION_APPROVED = "template_version.approved"
    TEMPLATE_VERSION_RETIRED = "template_version.retired"
    #: An HR activity (ADR 0033): created live, in one transaction, from an
    #: approved version; moved to another version. Recorded against `project`.
    ACTIVITY_CREATED = "activity.created"
    ACTIVITY_UPGRADED = "activity.upgraded"

    # consent
    LINK_CREATED = "link.created"
    #: A link's expiry or use limit changed in place, keeping its URL (2026-11-30).
    LINK_TERMS_CHANGED = "link.terms_changed"
    LINK_REVOKED = "link.revoked"
    LINK_OPENED = "link.opened"
    SUBJECT_REGISTERED = "subject.registered"
    NOTICE_SERVED = "notice.served"
    CONSENT_GIVEN = "consent.given"
    CONSENT_DECLINED = "consent.declined"
    CONSENT_WITHDRAWN = "consent.withdrawn"
    #: A consent record was taken away as a PDF (2026-10-15): by staff, one at a
    #: time or in an archive, or by the person, a copy of her own. The PDF
    #: carries her name and a masked contact, so each copy is a disclosure.
    CONSENT_RECORD_DOWNLOADED = "consent.record_downloaded"

    # exchange
    EXPORT_GENERATED = "export.generated"
    EXPORT_DOWNLOADED = "export.downloaded"
    IMPORT_VALIDATED = "import.validated"
    IMPORT_RECEIVED = "import.received"
    IMPORT_ACCEPTED = "import.accepted"
    IMPORT_REJECTED = "import.rejected"
    ASSET_DISPOSITION_CHANGED = "asset.disposition_changed"

    # rights - sections 11 to 14. One vocabulary for four flows, because the
    # trail a data principal reads is the same rows the DPO's is drawn from.
    RIGHTS_REQUEST_RECEIVED = "rights.request_received"
    RIGHTS_ACKNOWLEDGED = "rights.acknowledged"
    RIGHTS_VERIFICATION_CODE_SENT = "rights.verification_code_sent"
    RIGHTS_VERIFIED = "rights.verified"
    #: A request made without an account behind it - the public form, an
    #: email the office logged - joined to the account whose owner has since
    #: proved the contact it was made with, by a code (2026-12-07).
    RIGHTS_ACCOUNT_LINKED = "rights.account_linked"
    RIGHTS_VERIFICATION_FAILED = "rights.verification_failed"
    RIGHTS_CLASSIFIED = "rights.classified"
    RIGHTS_INTENT_CONFIRMED = "rights.intent_confirmed"
    RIGHTS_EVENT_EVIDENCED = "rights.event_evidenced"
    RIGHTS_ESCALATED = "rights.escalated"
    RIGHTS_REVIEWER_ASSIGNED = "rights.reviewer_assigned"
    #: Out of the shared intake into an office's queue; to the other office,
    #: with a reason (0055).
    RIGHTS_CLAIMED = "rights.claimed"
    RIGHTS_TRANSFERRED = "rights.transferred"
    RIGHTS_STATUS_CHANGED = "rights.status_changed"
    RIGHTS_HOLDERS_DERIVED = "rights.holders_derived"
    RIGHTS_HOLDER_ADDED = "rights.holder_added"
    RIGHTS_HOLDER_CONFIRMED = "rights.holder_confirmed"
    RIGHTS_TICKET_ISSUED = "rights.ticket_issued"
    RIGHTS_TICKET_RETURNED = "rights.ticket_returned"
    RIGHTS_TICKET_ESCALATED = "rights.ticket_escalated"
    RIGHTS_HOLDER_CONTACTED = "rights.holder_contacted"
    RIGHTS_TICKET_MESSAGE = "rights.ticket_message"
    RIGHTS_TICKET_WITHDRAWN = "rights.ticket_withdrawn"
    RIGHTS_TICKET_REASSIGNED = "rights.ticket_reassigned"
    RIGHTS_TICKET_REMINDED = "rights.ticket_reminded"
    RIGHTS_TICKET_SENT_BACK = "rights.ticket_sent_back"
    #: The office or the holder moved the date a ticket is to be answered by
    #: (2026-11-12). The detail carries the two dates, which side moved it and
    #: the reason, sealed: the product owner asked for the reason on the trail.
    RIGHTS_TICKET_DATE_CHANGED = "rights.ticket_date_changed"
    #: The office read a holder's answer and took it (0048); a withdrawn
    #: ticket reopened; a holder found by mistake removed before it was sent.
    RIGHTS_TICKET_ACCEPTED = "rights.ticket_accepted"
    RIGHTS_TICKET_REOPENED = "rights.ticket_reopened"
    RIGHTS_HOLDER_REMOVED = "rights.holder_removed"
    RIGHTS_HOLDER_INSTRUCTION_SET = "rights.holder_instruction_set"
    RIGHTS_HOLDER_CONTACT_CORRECTED = "rights.holder_contact_corrected"
    PROCESSOR_RESPONDENT_ADDED = "registry.respondent_added"
    PROCESSOR_RESPONDENT_REMOVED = "registry.respondent_removed"
    RIGHTS_SCOPE_DERIVED = "rights.scope_derived"
    RIGHTS_SCOPE_DECIDED = "rights.scope_decided"
    RIGHTS_SCOPE_APPLIED = "rights.scope_applied"
    RIGHTS_FLOOR_PASSED = "rights.retention_floor_passed"
    #: Every store holding an item confirmed erased (S2-03).
    RIGHTS_ITEM_EXECUTED = "rights.item_executed"
    LEGAL_HOLD_PLACED = "legal_hold.placed"
    LEGAL_HOLD_RELEASED = "legal_hold.released"
    #: An export that failed the s.16 check, with the reasons (S2-04).
    EXPORT_REFUSED = "export.refused"
    TRANSFER_COUNTRY_RESTRICTED = "transfer.country_restricted"
    TRANSFER_COUNTRY_LIFTED = "transfer.country_lifted"
    # breach (S3-01): what the office recorded, never what it wrote.
    #: An incident logged. The key predates the incident-first order (ADR 0022)
    #: and rows already carry it; `breach.confirmed` is the breach recorded.
    BREACH_RECORDED = "breach.recorded"
    BREACH_CONFIRMED = "breach.confirmed"
    #: Reassigned to the other office, as it stands (0073): from and to.
    BREACH_TRANSFERRED = "breach.transferred"
    BREACH_DETERMINED = "breach.determined"
    BREACH_ASSESSED = "breach.assessed"
    BREACH_CERT_IN_MARKED = "breach.cert_in_marked"
    BREACH_CERT_IN_SET_ASIDE = "breach.cert_in_set_aside"
    BREACH_OBLIGATION_CREATED = "breach.obligation_created"
    BREACH_OBLIGATION_COMPLETED = "breach.obligation_completed"
    BREACH_OBLIGATION_NOT_APPLICABLE = "breach.obligation_not_applicable"
    BREACH_OBLIGATION_REINSTATED = "breach.obligation_reinstated"
    BREACH_OBLIGATION_EXTENDED = "breach.obligation_extended"
    BREACH_CLOSED = "breach.closed"
    BREACH_REOPENED = "breach.reopened"
    #: A file kept with the incident (2026-10-06): its kind, never its name.
    BREACH_ATTACHMENT_ADDED = "breach.attachment_added"
    #: An attached file was read: every read is audited.
    BREACH_ATTACHMENT_READ = "breach.attachment_read"
    #: A confirmation of the people affected: counts, never people (S3-02).
    BREACH_AFFECTED_REVISED = "breach.affected_revised"
    #: A list of the people a breach affected, or of its assets, was taken
    #: (2026-10-07). Detail: its kind and counts - never a name or contact.
    BREACH_AFFECTED_UPLOADED = "breach.affected_uploaded"
    #: The principals' duty owed again: people listed after it completed.
    BREACH_OBLIGATION_REOPENED = "breach.obligation_reopened"
    # Notices to the people it affected (S3-03).
    BREACH_NOTICE_DRAFTED = "breach.notice_drafted"
    BREACH_NOTICE_EDITED = "breach.notice_edited"
    BREACH_NOTICE_APPROVED = "breach.notice_approved"
    BREACH_NOTICE_SENT = "breach.notice_sent"
    #: Written against her: the notice is in her account. Her portal's bell.
    BREACH_NOTICE_DELIVERED = "breach_notice.delivered"
    #: A person with no account opened the notice's link with the code sent to
    #: the mobile it went to (2026-11-20). Against the breach, no actor.
    BREACH_NOTICE_OPENED = "breach_notice.opened"
    # Breach tickets (S3-08), against `breach_ticket`, subject the holder.
    BREACH_TICKET_ASSIGNED = "breach_ticket.assigned"
    BREACH_TICKET_MESSAGE = "breach_ticket.message"
    BREACH_TICKET_RETURNED = "breach_ticket.returned"
    BREACH_TICKET_SENT_BACK = "breach_ticket.sent_back"
    BREACH_TICKET_CLOSED = "breach_ticket.closed"
    BREACH_TICKET_WITHDRAWN = "breach_ticket.withdrawn"
    BREACH_TICKET_REOPENED = "breach_ticket.reopened"
    #: Its resolve-by date moved, by either side, with a reason (0061).
    BREACH_TICKET_DATE_CHANGED = "breach_ticket.date_changed"
    #: A file on a ticket's thread was read: every read is audited.
    BREACH_TICKET_FILE_READ = "breach_ticket.file_read"
    #: A holder added a colleague, who got their own ticket (S3-09).
    BREACH_TICKET_COLLEAGUE_ADDED = "breach_ticket.colleague_added"
    # An incident reported through the public link (0058), against the report.
    INCIDENT_REPORT_RECEIVED = "incident_report.received"
    INCIDENT_REPORT_CLAIMED = "incident_report.claimed"
    INCIDENT_REPORT_DISMISSED = "incident_report.dismissed"
    #: Nobody took it up within half an hour: management was mailed (0073).
    INCIDENT_REPORT_ESCALATED = "incident_report.escalated"
    #: An officer sent the reporter an acknowledgement, and no more (0073).
    INCIDENT_REPORT_ACKNOWLEDGED = "incident_report.acknowledged"
    #: A dismissed report's reporter erased under a rights request (0065). Its
    #: `reference` is the request's, so the request's trail carries it; the
    #: report's own number is `incident_reference`.
    INCIDENT_REPORT_REPORTER_ERASED = "incident_report.reporter_erased"
    # A report on a breach (0059), against the breach.
    BREACH_REPORT_DRAFTED = "breach.report_drafted"
    BREACH_REPORT_EDITED = "breach.report_edited"
    BREACH_REPORT_FINALISED = "breach.report_finalised"
    BREACH_REPORT_RESENT = "breach.report_resent"
    #: What became of one mail of a report - it went, or it did not once its
    #: retries were spent (2026-11-12). The worker's entry, so no actor; the
    #: address is named by its row's uuid and never written (ADR 0015).
    BREACH_REPORT_DELIVERED = "breach.report_delivered"
    BREACH_REPORT_FAILED = "breach.report_failed"
    BREACH_REPORT_PROOF_ADDED = "breach.report_proof_added"
    BREACH_REPORT_FILED = "breach.report_filed"
    BREACH_REPORT_READ = "breach.report_read"
    #: A report to CERT-In held for the first yes, sent at it, or not sent:
    #: the mark was set aside then, or nobody it was chosen for was still on
    #: the list (`why`, 0064).
    BREACH_REPORT_RELEASED = "breach.report_released"
    BREACH_REPORT_WITHHELD = "breach.report_withheld"
    #: Who is told of a report, or who is on the organisation's board.
    BREACH_SETTINGS_CHANGED = "breach_settings.changed"
    #: DataVault asked what it holds of a request's person (0070), and the
    #: administrator's change to where it is reached.
    DATAVAULT_CHECKED = "datavault.checked"
    DATAVAULT_CONNECTION_CHANGED = "datavault.connection_changed"
    #: VerifyEmail (0075, ADR 0046): the administrator's change to where it is
    #: reached or to the organisation's domains, and each answer about an
    #: account - against the account, the flow and the result, never the
    #: address asked about.
    EMPLOYEE_CHECK_CHANGED = "employee_check.connection_changed"
    #: Retention reviews (0076, ADR 0047): against the review, never a person.
    RETENTION_SETTINGS_CHANGED = "retention.settings_changed"
    RETENTION_ACTIONS_OPENED = "retention.actions_opened"
    RETENTION_ACTION_ANSWERED = "retention.action_answered"
    RETENTION_ACTION_ACCEPTED = "retention.action_accepted"
    RETENTION_ACTION_SENT_BACK = "retention.action_sent_back"
    RETENTION_ACTION_NOT_NEEDED = "retention.action_not_needed"
    RETENTION_RECONSENT_SENT = "retention.reconsent_sent"
    RETENTION_REVIEW_CLOSED = "retention.review_closed"
    RETENTION_LINK_OPENED = "retention.link_opened"
    RETENTION_CERTIFICATE_DOWNLOADED = "retention.certificate_downloaded"
    RETENTION_EVIDENCE_ADDED = "retention.evidence_added"
    RETENTION_EVIDENCE_DOWNLOADED = "retention.evidence_downloaded"
    ORGANISATION_DOMAIN_ADDED = "employee_check.domain_added"
    ORGANISATION_DOMAIN_REMOVED = "employee_check.domain_removed"
    EMPLOYEE_CHECKED = "employee.checked"
    EMPLOYEE_CHECK_FAILED = "employee.check_failed"
    #: The address links to the portal start with was set (0072).
    PORTAL_ADDRESS_CHANGED = "portal_address.changed"
    #: DataVault told to erase assets on an erasure request, and each time it
    #: was asked how far that has got (0071).
    DATAVAULT_ERASURE_SENT = "datavault.erasure_sent"
    DATAVAULT_ERASURE_CHECKED = "datavault.erasure_checked"
    #: A consent change DataVault must be told of, and DataVault told: on the
    #: consent, against the person, and read with the project's trail (0071).
    DATAVAULT_CONSENT_CHANGE_QUEUED = "datavault.consent_change_queued"
    DATAVAULT_CONSENT_CHANGE_DELIVERED = "datavault.consent_change_delivered"
    RIGHTS_RESPONDED = "rights.responded"
    RIGHTS_RESPONSE_DOWNLOADED = "rights.response_downloaded"
    #: A document the requester sent with the request, and every read of one.
    RIGHTS_ATTACHMENT_ADDED = "rights.attachment_added"
    RIGHTS_ATTACHMENT_READ = "rights.attachment_read"
    RIGHTS_CLOSED = "rights.closed"
    RIGHTS_GRIEVANCE_DECIDED = "rights.grievance_decided"
    NOMINATION_CREATED = "nomination.created"
    NOMINATION_ACCEPTED = "nomination.accepted"
    NOMINATION_DECLINED = "nomination.declined"
    NOMINATION_REVOKED = "nomination.revoked"
    NOMINATION_INVOKED = "nomination.invoked"

    # platform
    AUDIT_VERIFIED = "audit.verified"
    #: A download of the trail itself is an action on the trail: who took
    #: what, when, under which filters.
    AUDIT_EXPORTED = "audit.exported"

    # messages
    MESSAGE_TEMPLATE_UPDATED = "message_template.updated"
    MESSAGE_TEMPLATE_RESET = "message_template.reset"
    #: Who a message is copied to was changed (0046). Detail: the message and
    #: how many addresses - never an address.
    MESSAGE_COPIES_UPDATED = "message_template.copies_updated"
    # Analytics and reports (0074, ADR 0045). Never a figure, only that a
    # report was made, read or deleted, and that a target or setting changed.
    REPORT_GENERATED = "report.generated"
    REPORT_DOWNLOADED = "report.downloaded"
    REPORT_DELETED = "report.deleted"
    REPORT_SCHEDULE_CREATED = "report.schedule_created"
    REPORT_SCHEDULE_UPDATED = "report.schedule_updated"
    REPORT_SCHEDULE_DELETED = "report.schedule_deleted"
    ANALYTICS_TARGET_CHANGED = "analytics.target_changed"
    ANALYTICS_SETTING_CHANGED = "analytics.setting_changed"


_INSERT = """
INSERT INTO audit_log (event_type, actor_user_id, subject_user_id,
                       entity_type, entity_id, detail_json)
VALUES (%(event)s, %(actor)s, %(subject)s, %(entity_type)s, %(entity_id)s, %(detail)s)
RETURNING log_id, log_uuid, occurred_at
"""

#: The office of the record an event is about, by the record's table: the
#: query that finds its `office_id` from the id the row names (ADR 0032).
#: The trail is one chain and is not policed, so each row says whose it is,
#: and an officer's read of it is filtered on that. The office is the
#: record's, not the actor's: a consent captured on the Legal office's link
#: by a data principal is on Legal's trail, and an administrator's change to
#: a DPO-office record is on the DPO's. A table that is not here - accounts,
#: the registry of processors and sources, messages - belongs to no office,
#: and its rows are read by both officers.
_OFFICE_ID_OF: Final[dict[str, str]] = {
    "project": "SELECT office_id FROM project WHERE project_id = %(id)s",
    "retention_review": "SELECT office_id FROM retention_review WHERE review_id = %(id)s",
    "purpose": "SELECT office_id FROM purpose WHERE purpose_id = %(id)s",
    "notice_template": "SELECT office_id FROM notice_template WHERE template_id = %(id)s",
    "hr_category": "SELECT office_id FROM hr_category WHERE category_id = %(id)s",
    "template_version": """SELECT t.office_id FROM template_version v
                           JOIN notice_template t USING (template_id)
                           WHERE v.version_id = %(id)s""",
    "notice": "SELECT office_id FROM notice WHERE notice_id = %(id)s",
    "consent_link": "SELECT office_id FROM consent_link WHERE link_id = %(id)s",
    "export_log": "SELECT office_id FROM export_log WHERE export_id = %(id)s",
    "breach": "SELECT office_id FROM breach WHERE breach_id = %(id)s",
    "rights_request": "SELECT office_id FROM rights_request WHERE request_id = %(id)s",
    # A hold names its office (0055): the asset's project's, or the placing
    # officer's for a person.
    "legal_hold": "SELECT office_id FROM legal_hold WHERE hold_id = %(id)s",
    "project_site": """SELECT p.office_id FROM project_site s JOIN project p USING (project_id)
                       WHERE s.site_id = %(id)s""",
    "project_approval": """SELECT p.office_id FROM project_approval a
                           JOIN project p USING (project_id) WHERE a.approval_id = %(id)s""",
    "project_status_history": """SELECT p.office_id FROM project_status_history h
                                 JOIN project p USING (project_id) WHERE h.history_id = %(id)s""",
    "import_batch": """SELECT p.office_id FROM import_batch b JOIN project p USING (project_id)
                       WHERE b.batch_id = %(id)s""",
    "collection": """SELECT p.office_id FROM collection c JOIN project p USING (project_id)
                     WHERE c.collection_id = %(id)s""",
    "data_asset": """SELECT p.office_id FROM data_asset a
                     JOIN collection c USING (collection_id) JOIN project p USING (project_id)
                     WHERE a.asset_id = %(id)s""",
    "asset_consent": """SELECT p.office_id FROM asset_consent ac
                        JOIN data_asset a USING (asset_id)
                        JOIN collection c USING (collection_id) JOIN project p USING (project_id)
                        WHERE ac.asset_consent_id = %(id)s""",
    "notice_purpose": """SELECT n.office_id FROM notice_purpose np JOIN notice n USING (notice_id)
                         WHERE np.notice_purpose_id = %(id)s""",
    "notice_language": """SELECT n.office_id FROM notice_language nl JOIN notice n USING (notice_id)
                          WHERE nl.notice_language_id = %(id)s""",
    "consent_artefact": """SELECT l.office_id FROM consent_artefact ca
                           JOIN consent_link l USING (link_id) WHERE ca.consent_id = %(id)s""",
    "consent_purpose_grant": """SELECT l.office_id FROM consent_purpose_grant g
                                JOIN consent_artefact ca USING (consent_id)
                                JOIN consent_link l USING (link_id) WHERE g.grant_id = %(id)s""",
    "export_line": """SELECT e.office_id FROM export_line x JOIN export_log e USING (export_id)
                      WHERE x.line_id = %(id)s""",
    "rights_request_holder": """SELECT r.office_id FROM rights_request_holder h
                                JOIN rights_request r USING (request_id)
                                WHERE h.holder_id = %(id)s""",
    "rights_request_item": """SELECT r.office_id FROM rights_request_item i
                              JOIN rights_request r USING (request_id) WHERE i.item_id = %(id)s""",
    "breach_notice": """SELECT b.office_id FROM breach_notice n JOIN breach b USING (breach_id)
                        WHERE n.notice_id = %(id)s""",
    "breach_ticket": """SELECT b.office_id FROM breach_ticket t JOIN breach b USING (breach_id)
                        WHERE t.ticket_id = %(id)s""",
    # A report and a schedule name their office, or none for both (ADR 0045).
    "report": "SELECT office_id FROM report WHERE report_id = %(id)s",
    "report_schedule": "SELECT office_id FROM report_schedule WHERE schedule_id = %(id)s",
}

#: The same insert, with the office found in the same statement: one round
#: trip, and the office the row records is the one the database holds.
_INSERT_WITH_OFFICE = """
INSERT INTO audit_log (event_type, actor_user_id, subject_user_id,
                       entity_type, entity_id, detail_json)
SELECT %(event)s, %(actor)s, %(subject)s, %(entity_type)s, %(entity_id)s,
       CASE WHEN o.office_code IS NULL THEN %(detail)s
            ELSE %(detail)s || jsonb_build_object('office', o.office_code) END
  FROM (SELECT (SELECT f.office_code FROM office f WHERE f.office_id = ({lookup}))
               AS office_code) o
RETURNING log_id, log_uuid, occurred_at
"""


async def record(
    conn: Conn,
    *,
    event: str,
    entity_type: str,
    entity_id: int,
    subject_user_id: int | None = None,
    actor_user_id: int | None = None,
    detail: dict[str, Any] | None = None,
    office_of: tuple[str, int] | None = None,
) -> dict[str, Any]:
    """Write one audit row on the caller's connection, inside the caller's transaction.

    `actor_user_id` defaults to the authenticated actor from the request context.
    Pass it explicitly only where there is no request - a Celery beat sweep acts
    as the system, and a system action has no actor rather than a fake one.

    The row records the office of the record it is about (`_OFFICE_ID_OF`).
    `office_of` names that record when it is not the entity itself - a row
    about something just deleted, whose office is its parent's.
    """
    if entity_type not in ENTITY_TYPES:
        # A programming error, and one that silently corrupts the DSAR query if
        # it reaches production. Fail here, in review and in tests, not there.
        raise ValueError(
            f"entity_type must be a table name; {entity_type!r} is not in ENTITY_TYPES"
        )

    ctx = current_context()
    actor = actor_user_id if actor_user_id is not None else ctx.actor_user_id

    payload: dict[str, Any] = dict(detail or {})
    payload.setdefault("request_id", ctx.request_id)
    if ctx.ip_address:
        # The address's blind index, not the address. This trail can never be
        # edited or erased, so an address written here would outlive every
        # right its owner has to have it removed. The index still answers what
        # an investigator asks of it - "was this the same address as that", and
        # "did this known address appear" - and nothing else. ADR 0015.
        payload.setdefault("ip", index_of("ip", ctx.ip_address))

    office_type, office_id = office_of or (entity_type, entity_id)
    lookup = _OFFICE_ID_OF.get(office_type) if "office" not in payload else None
    row = await fetch_one(
        conn,
        _INSERT_WITH_OFFICE.format(lookup=lookup) if lookup else _INSERT,
        {
            "event": event,
            "actor": actor,
            "subject": subject_user_id,
            "entity_type": entity_type,
            "entity_id": entity_id,
            "detail": Jsonb(payload),
            "id": office_id,
        },
    )
    assert row is not None  # RETURNING on a successful INSERT always yields a row

    log.info(
        "audit.recorded",
        event_type=event,
        entity_type=entity_type,
        entity_id=entity_id,
        subject_user_id=subject_user_id,
    )
    return row


async def record_denial(
    conn: Conn, *, resource: str, entity_id: int = 0, reason: str = "not permitted"
) -> None:
    """Every 403 is audited (API reference §1.4).

    A refusal is evidence of an attempt. The pattern of attempts is what shows a
    compromised account before the successful call does.
    """
    ctx = current_context()
    await record(
        conn,
        event=Event.ACCESS_DENIED,
        entity_type="auth_user",
        entity_id=ctx.actor_user_id or 0,
        detail={
            "resource": resource,
            "target_id": entity_id,
            # A denial's cause is the system's sentence, never a person's words.
            "cause": reason,
            "role": ctx.actor_role,
        },
    )


_VERIFY = "SELECT * FROM cmp_audit_verify(%s)"
_COUNT = "SELECT count(*) AS n, max(log_id) AS last_id FROM audit_log"


async def verify_chain(
    conn: Conn, *, from_log_id: int = 0, statement_timeout_ms: int | None = None
) -> dict[str, Any]:
    """Recompute the hash chain. Backs GET /audit/verify.

    Each row carries a digest over its own content and its predecessor's digest.
    Editing row N changes its digest, which no longer matches what N+1 recorded,
    and every row after it fails too - so the answer is not "something changed"
    but "the trail is sound up to exactly here".

    `statement_timeout_ms` replaces the pool's per-statement limit for these
    two statements only (0: none): the nightly walk of the whole trail takes
    longer than a request may.
    """
    async with conn.transaction():
        was = None
        if statement_timeout_ms is not None:
            was = await fetch_one(
                conn,
                "SELECT current_setting('statement_timeout') AS was,"
                " set_config('statement_timeout', %s, true)",
                (str(statement_timeout_ms),),
            )
        breaks = await fetch_all(conn, _VERIFY, (from_log_id,))
        totals = await fetch_one(conn, _COUNT) or {"n": 0, "last_id": None}
        if was is not None:
            await conn.execute(
                "SELECT set_config('statement_timeout', %s, true)", (str(was["was"]),)
            )
    return {
        "intact": not breaks,
        "rows_checked": totals["n"],
        "last_log_id": totals["last_id"],
        "first_break": breaks[0] if breaks else None,
    }


def canonical_detail(value: Any) -> str:
    """Stable JSON for anything that must hash identically twice."""
    return json.dumps(value, sort_keys=True, separators=(",", ":"), default=str)
