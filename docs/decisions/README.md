# Architecture decision records

One file per decision that shaped the platform and would be expensive to
reverse. Each record says what was decided, why, what it costs, and what
would make us revisit it. Newer records may supersede older ones; the older
one stays and points forward.

| # | Decision | Status |
|---|---|---|
| [0001](0001-no-orm-raw-sql.md) | No ORM: hand-written SQL over psycopg 3 and raw-SQL migrations | accepted; amended 2026-09-22 |
| [0002](0002-evidence-enforced-in-the-database.md) | Evidence is enforced by the database, not the application | accepted; amended 2026-09-21 |
| [0003](0003-server-side-sessions-and-first-party-proxy.md) | Server-side sessions in Redis, reached through a first-party proxy | accepted |
| [0004](0004-scope-in-the-where-clause.md) | Scope is compiled into the query; out of scope is 404, not 403 | accepted |
| [0005](0005-audit-chain-position-inside-the-lock.md) | The audit chain position is drawn inside the advisory lock | accepted; amended 2026-09-21 |
| [0006](0006-mfa-for-every-staff-role.md) | An emailed second factor for every staff role | accepted |
| [0007](0007-mobile-first-contacts.md) | Mobile required, email optional, for data principals and nominees | accepted; amended 2026-09-21 |
| [0008](0008-unknown-choices-are-422.md) | An unknown enumerated value is a 422 with the choices named | accepted |
| [0009](0009-two-portals-by-audience.md) | Two portals, split by audience, one API | accepted; amended 2026-10-08 |
| [0010](0010-rights-clock-and-defaults.md) | The rights clock starts at receipt, and the open questions have defaults | accepted; amended 2026-10-07 |
| [0011](0011-server-held-notice-serving.md) | The serving of a notice is the server's record, not the client's claim | accepted |
| [0012](0012-side-effects-after-commit.md) | Side effects wait for the commit; a durable outbox is deferred | accepted; amended 2026-09-22 |
| [0013](0013-every-account-is-a-data-principal.md) | Every account is a data principal; staff is a role the session acts with, and a code sign-in is worth exactly that | accepted; amended 2026-09-21, 2026-10-08 |
| [0014](0014-a-nominee-follows-the-request-they-raised.md) | A nominee follows the request they raised, and reading is not acting | accepted |
| [0015](0015-nothing-erasable-in-a-trail-nobody-can-erase.md) | Nothing erasable goes into a trail nobody can erase | accepted |
| [0016](0016-personal-data-sealed-by-a-separate-key-service.md) | Personal data is sealed by a separate key service, and opened only where a person reads it | accepted; amended 2026-10-08 |
| [0017](0017-lookup-by-keyed-hash-and-name-ngrams.md) | Sealed values are found by keyed hash, and names by hashed runs | accepted |
| [0018](0018-pip-and-a-virtualenv-no-containers.md) | pip and a virtualenv; nothing ships as a container | accepted |
| [0019](0019-erasure-reaches-every-store-but-the-record.md) | Erasure reaches every store that holds an item, and never the record of what happened | accepted; amended 2026-10-01, 2026-10-08, 2026-11-07 (a dismissed report from the public link, by ADR 0037) |
| [0020](0020-cross-border-transfer-checked-at-export.md) | A transfer is checked at export, and an unknown place is refused | accepted |
| [0021](0021-a-breach-is-recorded-and-its-duties-tracked-never-submitted.md) | A breach is recorded and its duties tracked; the platform never submits | accepted; amended 2026-10-05, 2026-10-07, 2026-11-06 |
| [0022](0022-an-incident-first-and-a-breach-on-a-yes.md) | An incident is logged first, and a breach is recorded on a yes; the organisation's board is told within 30 minutes | accepted; amended 2026-10-06, 2026-10-08; its board clause superseded 2026-11-06 |
| [0023](0023-breach-tickets-and-breach-only-logins.md) | Breach tickets reach internal staff only, through breach-only temporary logins that end with the breach | accepted; amended 2026-10-06, 2026-11-06; extended 2026-10-08 |
| [0024](0024-a-rights-tickets-holder-is-reached-three-ways.md) | A rights ticket's holder is reached three ways, and an outside holder answers by a link and a code, never an account | accepted |
| [0025](0025-a-holders-answer-counts-once-accepted-and-the-server-owns-the-moves.md) | A holder's answer counts only once the Privacy Office accepts it, and the server owns a ticket's moves | accepted |
| [0026](0026-a-rights-request-is-access-erasure-or-a-grievance-about-everything.md) | A rights request is access, erasure or a grievance, about everything a person has | accepted; amended 2026-11-07 (everything held includes a dismissed report from the public link, by ADR 0037) |
| [0027](0027-a-breach-can-reach-people-with-no-account.md) | A breach can reach people with no account: contacts from a list sent to the office | accepted |
| [0028](0028-a-notice-template-is-copied-never-served.md) | A notice template is a separate record, copied into a project's draft, never approved or served | accepted |
| [0029](0029-copies-and-files-never-on-a-code-a-link-or-her-own-record.md) | The office copies emails and attaches files, never on a code, a link or a person's own record | accepted; extended 2026-10-08; amended 2026-11-06 |
| [0030](0030-a-collection-owner-collects-for-named-processors.md) | A collection owner collects for named processors, and sees their data sources only | accepted |
| [0031](0031-a-consent-record-is-issued-as-a-pdf-naming-the-person.md) | A consent record is issued as a PDF for audit, naming the person and masking one contact | accepted |
| [0032](0032-offices-are-logical-tenants-in-one-database.md) | Offices are logical tenants in one database, enforced by row-level security | proposed 2026-10-26 |
| [0033](0033-hr-consent-is-governed-by-an-approved-template-version.md) | HR consent is governed by a template version Legal approves once; an activity inherits it and needs no approval of its own | proposed 2026-10-27 |
| [0034](0034-an-employee-link-signs-in-through-the-organisations-sso.md) | An employee consent link signs in through the organisation's SSO, and the account is matched on the employee ID | proposed 2026-10-27 |
| [0035](0035-a-public-request-reaches-the-inside-only-when-the-inside-collects-it.md) | A public request reaches the inside only when the inside collects it from a queue, sealed | proposed 2026-10-23 |
| [0037](0037-a-public-report-waits-apart-and-the-platform-mails-the-organisations-board.md) | A public report waits apart, the organisation's board is told on a yes by the platform's mail, and a regulator's duty completes only with proof | accepted; amended 2026-11-07 (a CERT-In mark set aside, and the review), and again 2026-11-07 (the product owner's six answers: who a report goes to, CERT-In at any time, what a yes finds done, a dismissed reporter's rights, a report to CERT-In held for a yes); corrected 2026-11-08 (the review of that build, its second review: an email counts once a code to it came back, and its third: a nomination stamps only an account it makes, a report's mail says why the *yes* withheld it) |
| [0038](0038-datavault-is-asked-by-the-platform-at-an-address-the-administrator-sets.md) | DataVault is asked by the platform, at an address the administrator sets | accepted |
| [0039](0039-datavault-is-told-to-erase-by-the-office-and-of-consent-changes-by-the-worker.md) | DataVault is told to erase by the office, and of consent changes by the worker | accepted |
| [0040](0040-asking-for-a-sign-in-code-says-when-there-is-no-account.md) | Asking for a sign-in code says when there is no account | accepted |
| [0041](0041-the-portals-address-is-kept-by-the-administrator.md) | The portal's address is kept by the administrator | accepted |
| [0042](0042-an-unclaimed-report-is-escalated-a-breach-may-change-office-and-the-reporter-is-only-acknowledged.md) | An unclaimed report is escalated, a breach may change office, and the reporter is only acknowledged | accepted |
| [0043](0043-texts-go-through-amazon-sns-from-the-workers.md) | Texts go through Amazon SNS from the workers, with the standard AWS credentials | proposed 2026-11-17 |
| [0044](0044-an-employee-link-takes-the-code-route-until-the-sign-in-is-connected.md) | An employee link takes the code route until the organisation's sign-in is connected | accepted |
| [0045](0045-analytics-are-figures-counted-from-the-record.md) | Analytics are figures counted from the record, for the roles that answer for them | accepted |
| [0046](0046-an-employee-is-checked-with-verifyemail-at-sign-in.md) | An employee is checked with VerifyEmail at sign-in | accepted |
| [0047](0047-a-retention-review-asks-the-ones-responsible-and-proves-the-answer.md) | A retention review asks the ones responsible, and proves the answer | accepted |
| [0048](0048-technical-monitoring-with-prometheus-loki-and-grafana.md) | Technical monitoring with Prometheus, Loki and Grafana; the administrator opens Grafana from the console | accepted |
| [0049](0049-the-platform-is-called-sparc-and-its-typeface-is-configurable.md) | The platform is called SPARC; its typeface (Samsung's, at deployment) is configurable | accepted |
| [0050](0050-sign-up-takes-an-over-18-confirmation-not-a-date-of-birth.md) | Sign-up takes "I confirm I am over 18 years", not a date of birth; passwords are 8 or more characters | accepted |
| [0051](0051-web-traffic-is-counted-without-keeping-anybody.md) | Web traffic is counted on our servers without keeping anybody: client families, salted daily visitor counts, page-load lines; 13 months of figures, security lines a year | accepted |
| [0052](0052-text-people-read-keeps-its-formatting.md) | Notices, purposes and project descriptions keep their Word formatting: a fixed subset the API writes itself, covered by the hash; plain text stays as it was | accepted |

## Writing one

Copy the shape of any record here: **Context**, **Decision**,
**Consequences**, **Revisit when**. Number it next in sequence, add a row
above, and link it from the page whose behaviour it explains. A decision that
is reversed gets a new record marking the old one superseded; do not edit
history. A decision that still stands but is narrowed by a later one keeps its
text and gains a dated **Amended** section at the end, saying what changed and
pointing to the record or commit that changed it, with a pointer on its
Status line.
