"""The authorisation vocabulary and the permission table.

Two things live here and nothing else: the types that name an authorisation
concept, and the static table mapping resource x role -> grant.

Both are *data*. There is no evaluation with side effects in this module - no
raising, no logging, no audit row. Those belong to `cmp.auth.authorization`,
which imports from here.

The split is what keeps the dependency graph acyclic, and it is not cosmetic.
Half the codebase needs to name a `Role`: a repository takes one to build its
scope predicate, the state machine takes one to decide a transition, a response
model serialises one. None of them should have to import the authorisation
package - which sits *above* them - to do it. `core` depends on nothing local,
so anything may depend on `core`.

`role` is authorisation and `person_type` is identity (DATA-MODEL, Identity).
Nothing here reads person_type: a DPO who becomes an ex-employee keeps her
permissions until somebody changes her role.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum
from typing import Final

from cmp.core.offices import HR, RND


class Role(StrEnum):
    """The ten roles. Values match the `user_role` PostgreSQL enum exactly.

    Two of them exist because collection has two shapes:

    * **`DCO_ADMIN`** routes a project collected by an external processor. They
      assign its data sources, and each source's owner picks it up. They hold a
      DCO's powers across every such project rather than over their own sources.
    * **`RCO`** — R&D Collection Owner — is the same accountability where the
      R&D team collects for itself and no external processor is involved. The
      role is separate rather than reusing DCO because the two answer to
      different people, and a permission table that cannot tell them apart
      cannot express that.
    """

    DPO = "dpo"
    DCO = "dco"
    DCO_ADMIN = "dco_admin"
    RCO = "rco"
    RND_USER = "rnd_user"
    ADMIN = "admin"
    DATA_SUBJECT = "data_subject"
    #: A breach-only login (S3-09, ADR 0023): somebody without a console
    #: account given one to answer a breach ticket. Reaches its own tickets and
    #: the personal pages, nothing else; granted only by a breach ticket, never
    #: by hand, and taken away when the breach closes.
    BREACH_HOLDER = "breach_holder"
    #: The Legal office's officer (ADR 0032): governs the HR track as the DPO
    #: governs the R&D track. Same kind of authority, the other office's rows.
    LEGAL = "legal"
    #: An HR point of contact: creates the HR track's consent activities in
    #: the categories assigned to them (ADR 0033).
    HR_USER = "hr_user"
    #: The people the organisation reports to (2026-11-23, ADR 0045): a
    #: read-only login to the analytics, across both offices, with no office
    #: of its own. Reads aggregates, never a record.
    MANAGEMENT = "management"


#: What each role is called in a sentence written to a person.
#:
#: Here rather than in the API's dropdown labels because a message sent to a new
#: member of staff has to name their role, and "Dco admin" is not a job title.
ROLE_TITLES: Final[dict[str, str]] = {
    Role.DPO.value: "Data Protection Officer",
    Role.DCO.value: "Data Collection Owner",
    Role.DCO_ADMIN.value: "DCO Admin",
    Role.RCO.value: "Research Collection Owner",
    Role.RND_USER.value: "R&D User",
    Role.ADMIN.value: "Administrator",
    Role.DATA_SUBJECT.value: "Data Subject",
    Role.BREACH_HOLDER.value: "Temporary ticket holder",
    Role.LEGAL.value: "Legal PoC",
    Role.HR_USER.value: "HR PoC",
    Role.MANAGEMENT.value: "Management",
}

#: The roles that work in one office (ADR 0032), whose account names it
#: (`auth_user.office_id`, required by CHECK) and whose session reads only
#: its rows. The administrator, a data principal and a breach-only login
#: work across both, bounded by the matrix, the account or the ticket.
OFFICE_ROLES: Final[frozenset[str]] = frozenset(
    {
        Role.DPO.value,
        Role.LEGAL.value,
        Role.RND_USER.value,
        Role.DCO.value,
        Role.RCO.value,
        Role.DCO_ADMIN.value,
        Role.HR_USER.value,
    }
)

#: The office each role of one track works in (open point F-20): the Legal
#: PoC and the HR PoC the Legal office's, the R&D roles the DPO's. Every
#: role in `OFFICE_ROLES` is here today; one that is not may be placed in
#: any office, as a role of a third office would be.
OFFICE_OF_ROLE: Final[dict[str, str]] = {
    Role.DPO.value: RND,
    Role.RND_USER.value: RND,
    Role.DCO.value: RND,
    Role.RCO.value: RND,
    Role.DCO_ADMIN.value: RND,
    Role.LEGAL.value: HR,
    Role.HR_USER.value: HR,
}

#: Each office's officer: who answers its rights requests and its breaches,
#: and who is told when one arrives (ADR 0032, 0055).
OFFICER_OF: Final[dict[str, str]] = {RND: Role.DPO.value, HR: Role.LEGAL.value}

#: How a sentence names an office.
OFFICE_TITLES: Final[dict[str, str]] = {RND: "DPO office", HR: "Legal office"}


class Scope(StrEnum):
    """How far a role can see within a resource it is permitted to call.

    A scope is only ever realised as a WHERE predicate. Applying it to rows that
    have already been fetched is not access control - the rows are already in
    the response, they were already counted, they already moved a cursor.
    """

    ALL = "all"  # every row
    SCOPED = "scoped"  # rows assigned to them (a DCO: projects they are DCO of)
    OWN = "own"  # rows they created, or that are about them
    NONE = "none"  # no rows


@dataclass(frozen=True, slots=True)
class Grant:
    """What one role holds on one resource.

    Frozen: a grant read out of the matrix must not be editable by the code that
    read it. A mutable grant is one careless line away from a request widening
    its own permissions for the rest of the process.
    """

    scope: Scope
    write: bool = False

    @property
    def readable(self) -> bool:
        return self.scope is not Scope.NONE


_DENY = Grant(Scope.NONE)


# Resource -> role -> grant. Derived directly from the API reference permission
# tables. A resource absent from this map is denied to everyone.
MATRIX: dict[str, dict[Role, Grant]] = {
    "user": {
        Role.ADMIN: Grant(Scope.ALL, write=True),
        Role.DPO: Grant(Scope.ALL),  # read-only: DPO sees the register, admin provisions
        Role.LEGAL: Grant(Scope.ALL),  # the same, for the Legal office (ADR 0032)
    },
    "purpose": {
        Role.DPO: Grant(Scope.ALL, write=True),
        # The Legal office's purposes, as the DPO keeps the DPO office's: the
        # office on the session decides which rows (ADR 0032), not the grant.
        Role.LEGAL: Grant(Scope.ALL, write=True),
        Role.ADMIN: Grant(Scope.ALL),
        Role.DCO: Grant(Scope.ALL),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.ALL),
        Role.RCO: Grant(Scope.ALL),
        Role.RND_USER: Grant(Scope.ALL),
    },
    "processor": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.ADMIN: Grant(Scope.ALL, write=True),
        # Reads the register to name a category's processors (ADR 0033); the
        # register itself stays the DPO's and the administrator's.
        Role.LEGAL: Grant(Scope.ALL),
        # Who collects is the R&D User's first decision, taken at creation
        # before any site exists - but naming a registered processor on a
        # project is not the same as keeping the register. The register is
        # the DPO's and the administrator's; a researcher reads it.
        Role.RND_USER: Grant(Scope.ALL),
        Role.DCO: Grant(Scope.ALL),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.ALL),
        Role.RCO: Grant(Scope.ALL),
    },
    "data_source": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.ADMIN: Grant(Scope.ALL, write=True),
        # A DCO Admin registers the sources under the processors they route
        # for. Collection the R&D team does itself is the RCO's to register;
        # a researcher reads the sources on their project and registers none.
        Role.DCO_ADMIN: Grant(Scope.ALL, write=True),
        Role.RND_USER: Grant(Scope.ALL),
        # A DCO and an RCO register the sources they will run: a campus lead
        # who needs a second rig should not have to ask somebody else to type it
        # in. Which *processor* they may register it under is the constraint,
        # not whether they may - a DCO's is a third party's, an RCO's is
        # in-house - and that is enforced in the service, where the processor
        # being written is in hand.
        Role.DCO: Grant(Scope.ALL, write=True),
        Role.RCO: Grant(Scope.ALL, write=True),
    },
    "project": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.DCO: Grant(Scope.SCOPED, write=True),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.SCOPED, write=True),
        Role.RCO: Grant(Scope.SCOPED, write=True),
        Role.RND_USER: Grant(Scope.OWN, write=True),
        # The HR track's activities are projects of the Legal office (ADR
        # 0033): Legal reads them all, an HR PoC those of the categories
        # assigned to them. The office narrows both (ADR 0032).
        Role.LEGAL: Grant(Scope.ALL),
        Role.HR_USER: Grant(Scope.SCOPED, write=True),
    },
    "approval": {
        Role.DPO: Grant(Scope.ALL),
        Role.DCO: Grant(Scope.SCOPED),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.SCOPED),
        Role.RCO: Grant(Scope.SCOPED),
        Role.RND_USER: Grant(Scope.OWN, write=True),  # upload proof
    },
    "site": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.DCO: Grant(Scope.SCOPED, write=True),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.SCOPED, write=True),
        Role.RCO: Grant(Scope.SCOPED, write=True),
        Role.RND_USER: Grant(Scope.OWN),
        # An activity's one implicit site, which the HR PoC runs.
        Role.LEGAL: Grant(Scope.ALL),
        Role.HR_USER: Grant(Scope.SCOPED),
    },
    "notice": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.DCO: Grant(Scope.SCOPED),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.SCOPED),
        Role.RCO: Grant(Scope.SCOPED),
        # Write, on their own projects - but a narrower write than it looks.
        #
        # The R&D User *brings* the notice, because they are the one who knows
        # what the study collects: they upload the filled-in document, re-upload
        # a corrected one, or start from a notice the Privacy Office has already
        # approved. Those are the three routes this grant is for.
        #
        # Composing one is not among them. The wording, the purposes attached to
        # it and the text of each rendition are the office's, and those routes
        # take `RequireDPO` rather than this resource. The division is by act
        # rather than by resource, so this row cannot express it on its own; see
        # `api/routers/v1/notices.py` and the test that pins which is which.
        Role.RND_USER: Grant(Scope.OWN, write=True),
        # An activity's notice, composed from its template version (ADR 0033).
        Role.LEGAL: Grant(Scope.ALL),
        Role.HR_USER: Grant(Scope.SCOPED),
    },
    "link": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.DCO: Grant(Scope.SCOPED, write=True),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.SCOPED, write=True),
        Role.RCO: Grant(Scope.SCOPED, write=True),
        # An activity's one open link: re-minted or revoked by its HR PoC.
        Role.LEGAL: Grant(Scope.ALL),
        Role.HR_USER: Grant(Scope.SCOPED, write=True),
    },
    "consent": {
        Role.DPO: Grant(Scope.ALL),
        Role.DCO: Grant(Scope.SCOPED),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.SCOPED),
        Role.RCO: Grant(Scope.SCOPED),
        Role.RND_USER: Grant(Scope.OWN),  # summary counts only, enforced per-route
        # An activity's register, by name: Legal's all, the HR PoC's theirs.
        Role.LEGAL: Grant(Scope.ALL),
        Role.HR_USER: Grant(Scope.SCOPED),
    },
    "export": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.DCO: Grant(Scope.SCOPED, write=True),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.SCOPED, write=True),
        Role.RCO: Grant(Scope.SCOPED, write=True),
        # The consented list of an activity, for the HRMS and the vendors.
        Role.LEGAL: Grant(Scope.ALL, write=True),
        Role.HR_USER: Grant(Scope.SCOPED, write=True),
    },
    "import": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.DCO: Grant(Scope.SCOPED, write=True),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.SCOPED, write=True),
        Role.RCO: Grant(Scope.SCOPED, write=True),
        # Imports are the collection roles' work; a researcher sees their
        # project's and runs none.
        Role.RND_USER: Grant(Scope.OWN),
    },
    "collection": {
        Role.DPO: Grant(Scope.ALL),
        Role.DCO: Grant(Scope.SCOPED),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.SCOPED),
        Role.RCO: Grant(Scope.SCOPED),
        Role.RND_USER: Grant(Scope.OWN),
    },
    "asset": {
        Role.DPO: Grant(Scope.ALL),
        Role.DCO: Grant(Scope.SCOPED),
        # Same powers as a DCO. The DCO Admin's reach is wider and the
        # RCO's is in-house; the *kind* of authority is identical, so a
        # row that differed here would be a rule nobody could explain.
        Role.DCO_ADMIN: Grant(Scope.SCOPED),
        Role.RCO: Grant(Scope.SCOPED),
        Role.RND_USER: Grant(Scope.OWN),
    },
    # Read-only for the two roles that supervise the platform. No role has write:
    # the route is not registered, the grant is revoked, and a trigger refuses it.
    "audit": {
        Role.DPO: Grant(Scope.ALL),
        Role.ADMIN: Grant(Scope.ALL),
        # The Legal office's trail: its own rows and the office-less ones.
        Role.LEGAL: Grant(Scope.ALL),
    },
    # The words of every message the platform sends. The two supervising
    # roles may replace them; everyone else receives them. The Legal PoC may
    # read them all and replace those with legal weight (2026-11-20) - which
    # ones is the catalogue's (`Junction.editors`), checked by the service.
    "message_template": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.ADMIN: Grant(Scope.ALL, write=True),
        Role.LEGAL: Grant(Scope.ALL, write=True),
    },
    # The data principal's own record. The profile and contact routes under
    # `/me` are the exception to this row: they admit every full session, since
    # a member of staff is the same person on the console as on the portal and
    # their contacts are theirs to confirm from either (see `routers/v1/me.py`).
    "me": {
        Role.DATA_SUBJECT: Grant(Scope.OWN, write=True),
    },
    # A data principal's request under ss.11-14, and everything the DPO does
    # with it. The administrator's row is scoped to the one case the DPO must
    # not decide: a grievance about the DPO's own handling, where the
    # administrator stands in as the independent reviewer. The principal
    # reaches her own requests through `me`, never through this resource.
    "rights_request": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.ADMIN: Grant(Scope.SCOPED, write=True),
        # The Legal office's queue, as the DPO keeps the DPO office's: its own
        # requests and the shared intake (ADR 0032, 0055).
        Role.LEGAL: Grant(Scope.ALL, write=True),
    },
    # What stops an erasure until it is released (S2-03). The DPO's alone: a
    # hold is a legal judgement about evidence, and whoever may place one may
    # stop the platform honouring a data principal's request.
    "legal_hold": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.LEGAL: Grant(Scope.ALL, write=True),
    },
    # The breach register and its duties (S3-01). The DPO's alone, and hidden
    # from everyone else: the routes answer 404 to any other role, since that a
    # breach is being handled is itself something to withhold (see
    # `RequireResource(hidden=True)`).
    "breach": {
        Role.DPO: Grant(Scope.ALL, write=True),
        # The Legal office's register: every power the DPO has on its own.
        Role.LEGAL: Grant(Scope.ALL, write=True),
    },
    # How the office hears of a breach (0058): who is told of a report from
    # the public link, and where the organisation's board is mailed. The
    # administrator keeps it with the two officers, and sees no breach by it.
    "breach_settings": {
        Role.ADMIN: Grant(Scope.ALL, write=True),
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.LEGAL: Grant(Scope.ALL, write=True),
    },
    # Where DataVault is reached, and its key (0070). The administrator's alone:
    # it is configuration, and whoever sets it decides where the platform sends
    # a person's identifier. The officers use the connection; they do not keep it.
    "datavault_connection": {
        Role.ADMIN: Grant(Scope.ALL, write=True),
    },
    # Retention reviews (0076, ADR 0047): the office's officer keeps the
    # register of their own office - a review is an office's, as its project
    # is. Their settings are the officers' and the administrator's.
    "retention": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.LEGAL: Grant(Scope.ALL, write=True),
    },
    "retention_setting": {
        Role.ADMIN: Grant(Scope.ALL, write=True),
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.LEGAL: Grant(Scope.ALL, write=True),
    },
    # A retention action is answered by the one it was asked of, whatever
    # their role: a DCO Admin, an HR PoC, any member of staff a processor
    # names as its respondent. Their own, and nothing else. Not management,
    # which reads aggregates and is never asked to act on a record.
    "retention_action": {
        Role.DPO: Grant(Scope.OWN, write=True),
        Role.LEGAL: Grant(Scope.OWN, write=True),
        Role.DCO: Grant(Scope.OWN, write=True),
        Role.DCO_ADMIN: Grant(Scope.OWN, write=True),
        Role.RCO: Grant(Scope.OWN, write=True),
        Role.RND_USER: Grant(Scope.OWN, write=True),
        Role.HR_USER: Grant(Scope.OWN, write=True),
        Role.ADMIN: Grant(Scope.OWN, write=True),
    },
    # Where VerifyEmail is reached, its key, and the organisation's email
    # domains (0075, ADR 0046). Configuration, and it decides who may sign in
    # to the console: the administrator's alone.
    "employee_check": {
        Role.ADMIN: Grant(Scope.ALL, write=True),
    },
    # Signing in to Grafana, the technical monitoring (2026-12-02): the
    # administrator's alone, by the product owner's decision. Nothing in it is
    # a record; it shows how the platform runs.
    "monitoring": {
        Role.ADMIN: Grant(Scope.ALL, write=True),
    },
    # The address every link to the portal starts with (0072). Configuration,
    # like the one above: the administrator's alone. Everybody signed in is
    # told the address in use (`/auth/me`); only the administrator sets it.
    "portal_address": {
        Role.ADMIN: Grant(Scope.ALL, write=True),
    },
    # The Government's s.16 restricted-country list (S2-04). The DPO keeps it,
    # because it decides what may leave the country; the administrator reads it,
    # because a refused export lands on their desk as often as anyone's.
    "restricted_country": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.ADMIN: Grant(Scope.ALL),
    },
    # A notice template (0044): the DPO office's, copied into a project's
    # notice, and the Legal office's, which belongs to a category and is
    # versioned (ADR 0033). The office on the session decides which.
    "notice_template": {
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.LEGAL: Grant(Scope.ALL, write=True),
    },
    # The Legal office's categories of HR activity (ADR 0033). An HR PoC reads
    # the categories assigned to them; the administrator reads all, to assign
    # them.
    "hr_category": {
        Role.LEGAL: Grant(Scope.ALL, write=True),
        Role.HR_USER: Grant(Scope.SCOPED),
        Role.ADMIN: Grant(Scope.ALL),
    },
    # A ticket on a rights request, addressed to a member of staff because the
    # holder is one of our own teams. Every staff role: which team holds the
    # data is not a function of role. OWN: the tickets addressed to *you*, and
    # nothing about the request beyond what the instruction says.
    "ticket": {
        Role.DPO: Grant(Scope.OWN, write=True),
        Role.ADMIN: Grant(Scope.OWN, write=True),
        Role.DCO: Grant(Scope.OWN, write=True),
        Role.DCO_ADMIN: Grant(Scope.OWN, write=True),
        Role.RCO: Grant(Scope.OWN, write=True),
        Role.RND_USER: Grant(Scope.OWN, write=True),
        Role.LEGAL: Grant(Scope.OWN, write=True),
        Role.HR_USER: Grant(Scope.OWN, write=True),
        # BD-19: so the shared Tickets page needs no role check. Since 0049 a
        # temporary holder may hold a rights ticket too: `reach.place` gives an
        # internal holder with no console login a temporary one for it.
        Role.BREACH_HOLDER: Grant(Scope.OWN, write=True),
        # Any member of staff may be asked; management answers what it is
        # asked and nothing else (ADR 0045).
        Role.MANAGEMENT: Grant(Scope.OWN, write=True),
    },
    # A breach ticket addressed to me (S3-08): the same rows as `ticket`. OWN
    # is "the holder is this account", in the WHERE clause; anything else is
    # 404. Managing tickets - assigning, closing - is `breach`, the DPO's.
    "breach_ticket": {
        Role.DPO: Grant(Scope.OWN, write=True),
        Role.ADMIN: Grant(Scope.OWN, write=True),
        Role.DCO: Grant(Scope.OWN, write=True),
        Role.DCO_ADMIN: Grant(Scope.OWN, write=True),
        Role.RCO: Grant(Scope.OWN, write=True),
        Role.RND_USER: Grant(Scope.OWN, write=True),
        Role.LEGAL: Grant(Scope.OWN, write=True),
        Role.HR_USER: Grant(Scope.OWN, write=True),
        # The temporary role's whole reason to exist (S3-09).
        Role.BREACH_HOLDER: Grant(Scope.OWN, write=True),
        Role.MANAGEMENT: Grant(Scope.OWN, write=True),
    },
    # Analytics (2026-11-23, ADR 0045): figures, never records. Management
    # reads both offices, combined or one at a time; an officer reads their
    # own office's (the session's office, as everywhere); the roles that do
    # the work read what they do - their own projects (OWN), the ones they
    # collect for or the categories they run (SCOPED). The administrator
    # reads none of it: theirs are the audit and health reports.
    "analytics": {
        Role.MANAGEMENT: Grant(Scope.ALL),
        Role.DPO: Grant(Scope.ALL),
        Role.LEGAL: Grant(Scope.ALL),
        Role.RND_USER: Grant(Scope.OWN),
        Role.DCO: Grant(Scope.SCOPED),
        Role.DCO_ADMIN: Grant(Scope.SCOPED),
        Role.RCO: Grant(Scope.SCOPED),
        Role.HR_USER: Grant(Scope.SCOPED),
    },
    # Ready-made reports over the audit trail: the administrator's, and each
    # officer's for their own office's rows.
    "audit_report": {
        Role.ADMIN: Grant(Scope.ALL),
        Role.DPO: Grant(Scope.ALL),
        Role.LEGAL: Grant(Scope.ALL),
    },
    # The platform's health: the administrator's alone.
    "health_report": {
        Role.ADMIN: Grant(Scope.ALL),
    },
    # Targets and the small-number threshold: the administrator sets them;
    # those who read the scorecard read them.
    "analytics_setting": {
        Role.ADMIN: Grant(Scope.ALL, write=True),
        Role.MANAGEMENT: Grant(Scope.ALL),
        Role.DPO: Grant(Scope.ALL),
        Role.LEGAL: Grant(Scope.ALL),
    },
    # Generated reports and their schedules. Which kinds a role may make,
    # read, download and delete is the report catalogue's (`cmp.core.metrics`),
    # checked by the service; this row only admits the roles that have any.
    "report": {
        Role.MANAGEMENT: Grant(Scope.ALL, write=True),
        Role.ADMIN: Grant(Scope.ALL, write=True),
        Role.DPO: Grant(Scope.ALL, write=True),
        Role.LEGAL: Grant(Scope.ALL, write=True),
        Role.RND_USER: Grant(Scope.OWN, write=True),
        Role.DCO: Grant(Scope.SCOPED, write=True),
        Role.DCO_ADMIN: Grant(Scope.SCOPED, write=True),
        Role.RCO: Grant(Scope.SCOPED, write=True),
        Role.HR_USER: Grant(Scope.SCOPED, write=True),
    },
}


def grant_for(resource: str, role: Role | str) -> Grant:
    try:
        r = Role(role)
    except ValueError:
        return _DENY
    return MATRIX.get(resource, {}).get(r, _DENY)


def can_read(resource: str, role: Role | str) -> bool:
    return grant_for(resource, role).readable


def can_write(resource: str, role: Role | str) -> bool:
    return grant_for(resource, role).write


def scope_of(resource: str, role: Role | str) -> Scope:
    return grant_for(resource, role).scope


# Navigation the SPA renders on first paint — returned by GET /auth/me so the
# frontend never has to guess, and never has to hold a second copy of the matrix.

#: The sections about the signed-in person rather than about the work: their
#: notifications and their own account. Every role has both pages, and for a
#: while only the data subject's nav said so - so the console's "You" section
#: was invisible to every member of staff, and `/account` was reachable only by
#: typing the URL. Spelled once and spliced into every row, so a role added
#: later cannot lose them the same way.
#: Tickets addressed to the signed-in member of staff, then the personal pages.
#: Every staff role has tickets: a holder that is one of our own teams is
#: answered by whoever that team names, whatever their role here.
#: Training - each role's own modules, step by step - is for every member of
#: staff and only once signed in; it holds no records, so it grants nothing.
PERSONAL: tuple[str, ...] = ("tickets", "training", "notifications", "profile")
#: Retention actions (ADR 0047) are every member of staff's who may be asked
#: one - not the breach-only login's - in their own list, apart from tickets.
_RETENTION_ACTIONS: tuple[str, ...] = ("retention-actions",)

NAV_BY_ROLE: dict[Role, tuple[str, ...]] = {
    # Management reads the analytics and its own account, nothing else
    # (ADR 0045). It lands on Analytics, which is first.
    Role.MANAGEMENT: ("analytics", *PERSONAL),
    Role.DPO: (
        "dashboard",
        # Figures and reports (ADR 0045).
        "analytics",
        "projects",
        # Read rights on approvals, sites and collections existed without a
        # way to reach them except through a project. Oversight reaches all.
        "approvals",
        "notices",
        "purposes",
        "sites",
        "collections",
        "processors",
        "sources",
        "consents",
        "links",
        "exports",
        "imports",
        # Rights requests: the DPO owns every one, and the clock on each.
        "requests",
        # Personal data breaches: the register, and every duty's clock.
        "breaches",
        "breach-settings",
        # Retention reviews (ADR 0047): the office's register.
        "retention",
        "audit",
        "users",
        # The words of every message the platform sends.
        "messages",
        # Delegation is for the roles whose access is defined by assignment. An R&D
        # User's rows are the ones they created, and authorship is not something
        # somebody else can stand in for - so it is absent there, deliberately,
        # rather than forgotten.
        "delegate",
        *_RETENTION_ACTIONS,
        *PERSONAL,
    ),
    Role.DCO: (
        "dashboard",
        # Figures and reports (ADR 0045).
        "analytics",
        "projects",
        "sites",
        # They register the rigs they will run, so they need the registry. What
        # constrains them is which processor they may register under, not
        # whether they may.
        "sources",
        "links",
        "consents",
        "exports",
        "imports",
        "collections",
        "delegate",
        *_RETENTION_ACTIONS,
        *PERSONAL,
    ),
    # A DCO Admin does a DCO's job across every third-party project, and one
    # thing besides: routing. `sources` is what makes that possible - the queue
    # is sites with no source attached, and attaching one is the whole action.
    Role.DCO_ADMIN: (
        "dashboard",
        # Figures and reports (ADR 0045).
        "analytics",
        "projects",
        "sites",
        "sources",
        "links",
        "consents",
        "exports",
        "imports",
        "collections",
        "delegate",
        *_RETENTION_ACTIONS,
        *PERSONAL,
    ),
    # An RCO is a DCO for collection the R&D team does itself - same nav, and
    # the same registry, restricted to in-house processors rather than a third
    # party's.
    Role.RCO: (
        "dashboard",
        # Figures and reports (ADR 0045).
        "analytics",
        "projects",
        "sites",
        "sources",
        "links",
        "consents",
        "exports",
        "imports",
        "collections",
        "delegate",
        *_RETENTION_ACTIONS,
        *PERSONAL,
    ),
    # `notices` and `processors` because the R&D User brings the notice and names
    # who will collect. Both were the DPO's, and both were things the DPO had to
    # be told before they could enter them. The author reads the notice here and
    # watches its checklist; composing it is the office's.
    Role.RND_USER: (
        "dashboard",
        # Figures and reports (ADR 0045).
        "analytics",
        "projects",
        "notices",
        "processors",
        "approvals",
        "imports",
        "collections",
        *_RETENTION_ACTIONS,
        *PERSONAL,
    ),
    # An administrator does not delegate their own work - they have no assigned
    # rows - but they can see and arrange it for anybody who is unreachable.
    # `requests` for the administrator is the escalated grievances only - the
    # ones about the DPO, which the DPO must not review.
    Role.ADMIN: (
        "dashboard",
        # Figures and reports (ADR 0045).
        "analytics",
        "users",
        # The words of every message the platform sends.
        "messages",
        "processors",
        "sources",
        "requests",
        "breach-settings",
        # Where DataVault is reached (0070): the administrator's alone.
        "datavault",
        # VerifyEmail and the organisation's domains (0075, ADR 0046).
        "employee-check",
        # The address links to the portal start with (0072).
        "portal-address",
        # Grafana, the technical monitoring (2026-12-02): opened from here.
        "monitoring",
        "audit",
        "delegate",
        *_RETENTION_ACTIONS,
        *PERSONAL,
    ),
    # Her own requests and her nomination, on her own pages.
    Role.DATA_SUBJECT: ("consents", "requests", "notifications", "profile"),
    # Its tickets and its own account: nothing else (S3-09). It lands on
    # Tickets, which is first.
    Role.BREACH_HOLDER: PERSONAL,
    # The HR track's two roles (ADR 0032). Legal keeps the HR registry - its
    # categories, templates and purposes, with the processors they name - and
    # reads the user register as the DPO does; an HR PoC reads the categories
    # assigned to them. Activities, consents and requests join as their
    # increments land.
    Role.LEGAL: (
        "dashboard",
        # Figures and reports (ADR 0045).
        "analytics",
        # The Legal office's rights queue and breach register (0055).
        "requests",
        "breaches",
        "breach-settings",
        # Retention reviews (ADR 0047): the office's register.
        "retention",
        "hr-activities",
        "hr-categories",
        "templates",
        "purposes",
        "consents",
        "exports",
        "processors",
        "users",
        "audit",
        # The words of the messages with legal weight (2026-11-20).
        "messages",
        *_RETENTION_ACTIONS,
        *PERSONAL,
    ),
    Role.HR_USER: (
        "dashboard",
        # Figures and reports (ADR 0045).
        "analytics",
        "hr-activities",
        "hr-categories",
        "links",
        "consents",
        "exports",
        *_RETENTION_ACTIONS,
        *PERSONAL,
    ),
}


def writes_for(role: Role | str) -> list[str]:
    """The resources this role may write, for an interface that must decide
    which controls to offer without a second table of its own."""
    try:
        r = Role(role)
    except ValueError:
        return []
    return sorted(name for name, grants in MATRIX.items() if grants.get(r, _DENY).write)


def nav_for(role: Role | str) -> list[str]:
    try:
        return list(NAV_BY_ROLE.get(Role(role), ()))
    except ValueError:
        return []
