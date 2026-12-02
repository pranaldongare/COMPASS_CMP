"""The names routes actually write.

Every guard in this package composed into the annotated types a route signature
uses. A route says what it needs and gets it:

    async def list_projects(principal: ProjectReader, page: Paged) -> ...:

Collected here rather than defined beside each guard so that a reader can see
the whole vocabulary of route requirements in one screen — and so adding a new
one is a deliberate act in a file whose diff gets read.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends

from cmp.api.dependencies.authentication import (
    current_principal,
    optional_principal,
    partial_principal,
)
from cmp.api.dependencies.authorization import RequireResource, RequireRole
from cmp.auth.identity import Principal
from cmp.core.permissions import Role

# ------------------------------------------------------------- who is calling
#: A full session. Anything less is 401.
CurrentUser = Annotated[Principal, Depends(current_principal)]

#: Password accepted, second factor outstanding. Authorises the MFA verify
#: route and nothing else — which is why it has a name of its own rather than
#: being a flag on CurrentUser that somebody forgets to check.
PartialUser = Annotated[Principal, Depends(partial_principal)]

#: Signed in or not. For routes that behave differently but work either way.
MaybeUser = Annotated[Principal | None, Depends(optional_principal)]

# ----------------------------------------------------------------- by role
RequireDPO = Annotated[Principal, Depends(RequireRole(Role.DPO))]
RequireAdmin = Annotated[Principal, Depends(RequireRole(Role.ADMIN))]
RequireDPOorAdmin = Annotated[Principal, Depends(RequireRole(Role.DPO, Role.ADMIN))]
#: The Legal office's officer (ADR 0032).
RequireLegal = Annotated[Principal, Depends(RequireRole(Role.LEGAL))]
#: Either office's officer, or the administrator who reads across both.
RequireOfficerOrAdmin = Annotated[Principal, Depends(RequireRole(Role.DPO, Role.LEGAL, Role.ADMIN))]
#: Everyone who is not a data principal.
#:
#: Defined by exclusion, and that direction matters. Listing the staff roles by
#: name meant a role added later was silently not staff: the DCO Admin could not
#: read the ownership lookup its own routing screen is built on, and the failure
#: was a 403 on a page the sidebar offered them.
#:
#: The risk of the other direction is a new role getting staff access it should
#: not have - but a new role is added deliberately, and every route behind this
#: guard applies the permission matrix afterwards anyway. A role with no grants
#: reaches nothing.
#: Every role that is staff in full. A breach-only login (S3-09) signs in to
#: the console like staff but is not staff for these guards: it reaches its own
#: tickets and the personal pages, never the staff-wide routes.
STAFF_ROLES = tuple(r for r in Role if r not in (Role.DATA_SUBJECT, Role.BREACH_HOLDER))

RequireStaff = Annotated[Principal, Depends(RequireRole(*STAFF_ROLES))]
RequireDataSubject = Annotated[Principal, Depends(RequireRole(Role.DATA_SUBJECT))]

# ------------------------------------------------------------- by resource
# Read guards. The matrix decides, and the principal comes back carrying the row
# scope the repository will turn into a WHERE predicate.
ProjectReader = Annotated[Principal, Depends(RequireResource("project"))]
NoticeReader = Annotated[Principal, Depends(RequireResource("notice"))]
ConsentReader = Annotated[Principal, Depends(RequireResource("consent"))]
LinkReader = Annotated[Principal, Depends(RequireResource("link"))]
ExportReader = Annotated[Principal, Depends(RequireResource("export"))]
CollectionReader = Annotated[Principal, Depends(RequireResource("collection"))]
AuditReader = Annotated[Principal, Depends(RequireResource("audit"))]
RightsReader = Annotated[Principal, Depends(RequireResource("rights_request"))]
RightsWriter = Annotated[Principal, Depends(RequireResource("rights_request", write=True))]
LegalHoldReader = Annotated[Principal, Depends(RequireResource("legal_hold"))]
LegalHoldWriter = Annotated[Principal, Depends(RequireResource("legal_hold", write=True))]
#: The breach register. Hidden: any other role is answered 404, not 403.
BreachReader = Annotated[Principal, Depends(RequireResource("breach", hidden=True))]
BreachWriter = Annotated[Principal, Depends(RequireResource("breach", write=True, hidden=True))]
#: How the office hears of a breach (0058). Not hidden: it says nothing of one.
BreachSettingsReader = Annotated[Principal, Depends(RequireResource("breach_settings"))]
BreachSettingsWriter = Annotated[Principal, Depends(RequireResource("breach_settings", write=True))]
#: Where DataVault is reached (0070): the administrator's.
DataVaultConnectionReader = Annotated[Principal, Depends(RequireResource("datavault_connection"))]
DataVaultConnectionWriter = Annotated[
    Principal, Depends(RequireResource("datavault_connection", write=True))
]
#: VerifyEmail and the organisation's domains (0075): the administrator's.
EmployeeCheckReader = Annotated[Principal, Depends(RequireResource("employee_check"))]
EmployeeCheckWriter = Annotated[Principal, Depends(RequireResource("employee_check", write=True))]
#: Signing in to Grafana (2026-12-02): the administrator's.
MonitoringUser = Annotated[Principal, Depends(RequireResource("monitoring", write=True))]
#: Retention reviews (0076, ADR 0047).
RetentionReader = Annotated[Principal, Depends(RequireResource("retention"))]
RetentionWriter = Annotated[Principal, Depends(RequireResource("retention", write=True))]
RetentionSettingReader = Annotated[Principal, Depends(RequireResource("retention_setting"))]
RetentionSettingWriter = Annotated[
    Principal, Depends(RequireResource("retention_setting", write=True))
]
RetentionActionWriter = Annotated[
    Principal, Depends(RequireResource("retention_action", write=True))
]
#: The address links to the portal start with (0072): the administrator's.
PortalAddressReader = Annotated[Principal, Depends(RequireResource("portal_address"))]
PortalAddressWriter = Annotated[Principal, Depends(RequireResource("portal_address", write=True))]
#: A breach ticket addressed to me (S3-08). Not hidden: the resource is the
#: holder's own ticket, and a ticket that is not theirs is 404 by its WHERE.
BreachTicketReader = Annotated[Principal, Depends(RequireResource("breach_ticket"))]
BreachTicketWriter = Annotated[Principal, Depends(RequireResource("breach_ticket", write=True))]
#: The account register: the administrator, and each office's officer.
UserReader = Annotated[Principal, Depends(RequireResource("user"))]
#: Purposes: every collection role reads them, the two officers write them.
PurposeWriter = Annotated[Principal, Depends(RequireResource("purpose", write=True))]
#: Notice templates: the DPO's and the Legal PoC's, each in their own office.
TemplateReader = Annotated[Principal, Depends(RequireResource("notice_template"))]
TemplateWriter = Annotated[Principal, Depends(RequireResource("notice_template", write=True))]
#: The Legal office's categories (ADR 0033). Hidden, as another office's
#: records are (ADR 0032): a role with no grant - the DPO's - is told there is
#: nothing there, not that it may not look.
HrCategoryReader = Annotated[Principal, Depends(RequireResource("hr_category", hidden=True))]
HrCategoryWriter = Annotated[
    Principal, Depends(RequireResource("hr_category", write=True, hidden=True))
]
TransferListReader = Annotated[Principal, Depends(RequireResource("restricted_country"))]
TransferListWriter = Annotated[
    Principal, Depends(RequireResource("restricted_country", write=True))
]
