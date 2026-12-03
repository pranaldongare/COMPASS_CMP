"""What the trail can be filtered by, in words.

The console used to carry its own list of entity types - twenty-two table
names, typed by hand, and eight tables behind the truth by the time anyone
looked. This is the one place the vocabulary is spelled out: every entity
type the trail may name, with the noun a person reads; every event type,
grouped by the thing it concerns, with a label. The API serves it and the
console renders it, so a new event or table appears in the filters on the
day the code lands.
"""

from __future__ import annotations

from typing import Any, Final

from cmp.db.repositories.audit import WHOLE_RECORDS
from cmp.db.repositories.audit_lookup import FILTERABLE_BY_UUID, LOOKUP_KINDS
from cmp.db.repositories.entities import nouns
from cmp.domain.audit.service import ENTITY_TYPES, Event

#: The prefix of an event type, and what it concerns. A prefix not listed
#: here is still served, under its own name, so nothing is hidden.
GROUP_LABELS: Final[dict[str, str]] = {
    "auth": "Sign-in and access",
    "user": "Accounts",
    "purpose": "Purposes",
    "processor": "Processors",
    "source": "Data sources",
    "registry": "Registry",
    "project": "Projects",
    "approval": "Approvals",
    "site": "Collection sites",
    "link": "Consent links",
    "subject": "Data principals",
    "notice": "Notices",
    "notice_template": "Notice templates",
    "hr_category": "HR categories",
    "template_version": "Template versions",
    "activity": "HR activities",
    "consent": "Consent",
    "export": "Exports",
    "import": "Imports",
    "asset": "Assets",
    "delegation": "Delegation",
    "rights": "Rights requests",
    "nomination": "Nominations",
    "legal_hold": "Legal holds",
    "transfer": "Cross-border transfers",
    "breach": "Incidents and breaches",
    "breach_notice": "Breach notices",
    "breach_ticket": "Breach tickets",
    "incident_report": "Incident reports",
    "breach_settings": "Breach settings",
    "datavault": "DataVault",
    "employee_check": "Employee check",
    "retention": "Retention reviews",
    "employee": "Employee check",
    "portal_address": "Portal address",
    "message_template": "Messages",
    "report": "Reports",
    "analytics": "Analytics",
    "audit": "Audit trail",
}

#: Events the words of their own name would not explain.
EVENT_LABELS: Final[dict[str, str]] = {
    "breach.affected_revised": "People affected confirmed",
    "breach.affected_uploaded": "People affected added from a list",
    "breach.report_drafted": "Report drafted",
    "breach.report_edited": "Report edited",
    "breach.report_finalised": "Report finalised",
    "breach.report_resent": "Report sent to the board again",
    "breach.report_delivered": "Report mail delivered to an address",
    "breach.report_failed": "Report mail not delivered to an address",
    "breach.report_proof_added": "Proof added to a report",
    "breach.report_filed": "Report recorded as sent to the regulator",
    "breach.report_read": "Report downloaded as a PDF",
    "breach.report_released": "Report held for the board sent at the validation",
    "breach.report_withheld": "Report held for the board not sent at the validation",
    "incident_report.reporter_erased": "Reporter's name and email erased",
    "incident_report.escalated": "Report escalated to management",
    "incident_report.acknowledged": "Reporter acknowledged",
    "breach.transferred": "Reassigned to the other office",
    "datavault.checked": "Checked in DataVault",
    "datavault.connection_changed": "DataVault connection changed",
    "employee_check.connection_changed": "Employee check settings changed",
    "employee_check.domain_added": "Organisation email domain added",
    "employee_check.domain_removed": "Organisation email domain removed",
    "employee.checked": "Employee status checked",
    "auth.monitoring_token_issued": "Monitoring (Grafana) opened",
    "user.adult_confirmed": "Confirmed 18 or over",
    "employee.check_failed": "Employee status could not be checked",
    "retention.settings_changed": "Retention settings changed",
    "retention.actions_opened": "Retention actions asked",
    "retention.action_answered": "Retention action answered",
    "retention.action_accepted": "Retention answer accepted",
    "retention.action_sent_back": "Retention answer sent back",
    "retention.action_not_needed": "Retention action set aside",
    "retention.reconsent_sent": "Invitations to consent again sent",
    "retention.review_closed": "Retention review closed",
    "retention.link_opened": "Retention link opened",
    "retention.certificate_downloaded": "Retention certificate downloaded",
    "retention.evidence_added": "Proof added to a retention answer",
    "retention.evidence_downloaded": "Proof of a retention answer downloaded",
    "portal_address.changed": "Portal address changed",
    "datavault.erasure_sent": "DataVault told to erase",
    "datavault.erasure_checked": "DataVault asked how far an erasure has got",
    "datavault.consent_change_queued": "Consent change to tell DataVault",
    "datavault.consent_change_delivered": "DataVault told of a consent change",
    "report.schedule_created": "Report schedule set up",
    "report.schedule_updated": "Report schedule changed",
    "report.schedule_deleted": "Report schedule removed",
}

#: Which pickers the console offers, and the plain name of each.
LOOKUP_LABELS: Final[dict[str, str]] = {
    "data_subject": "Data principal",
    "staff": "Member of staff",
    "consent": "Consent record",
    "processor": "Processor",
    "data_source": "Data source",
    "project": "Project",
    "notice": "Notice",
    "site": "Collection site",
    "rights_request": "Rights request",
}


def _label(part: str) -> str:
    return part.replace("_", " ").capitalize()


def event_types() -> list[dict[str, str]]:
    out = []
    for name, value in vars(Event).items():
        if name.startswith("_") or not isinstance(value, str) or "." not in value:
            continue
        group, _, rest = value.partition(".")
        out.append(
            {
                "value": value,
                "group": group,
                "group_label": GROUP_LABELS.get(group, _label(group)),
                "label": EVENT_LABELS.get(value) or _label(rest),
            }
        )
    return sorted(out, key=lambda e: (e["group_label"], e["label"]))


def vocabulary() -> dict[str, Any]:
    events = event_types()
    groups_seen = {e["group"]: e["group_label"] for e in events}
    noun_of = nouns()
    return {
        "entity_types": sorted(
            (
                {
                    "value": t,
                    "label": noun_of.get(t) or _label(t),
                    "filterable_by_uuid": t in FILTERABLE_BY_UUID,
                    "with_parts": t in WHOLE_RECORDS,
                }
                for t in ENTITY_TYPES
            ),
            key=lambda e: e["label"],
        ),
        "event_groups": sorted(
            ({"value": g, "label": label} for g, label in groups_seen.items()),
            key=lambda g: g["label"],
        ),
        "event_types": events,
        "lookups": [
            {"kind": kind, "label": LOOKUP_LABELS.get(kind, _label(kind)), "filter": filt}
            for kind, filt in LOOKUP_KINDS.items()
        ],
    }
