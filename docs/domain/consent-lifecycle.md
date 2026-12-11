# The consent lifecycle

From a notice a lawyer drafted to a record that can be produced years later.
Every step below exists to make the last one possible.

## 1. The notice

A notice belongs to a project and says what the data principal needs to know
before deciding: who is collecting, why (the purposes, each with its data
categories, retention and rights), and how to withdraw or complain. It is
written in the console by the Privacy Office, or brought by the R&D User as
the filled-in legal template, a `.docx` whose
cells the parser reads: the language of the notice, the purposes and their
categories, the retention period, the erasure trigger. A document with a
placeholder still in it is refused, as is a language the platform does not
store, by name.

The Privacy Office can also start from a **PDF or a text file** (2026-12-11).
Such a file carries the wording but none of the template's tables, so only the
wording is read (`POST /projects/{uuid}/notices/import/text`, which writes
nothing). It becomes the English text in the New notice form, and the links,
contact and purposes are filled in there. A scan with no text layer is refused
(422 `no_text_layer`) rather than read as empty.

A notice has **versions** and, per version, one **rendition per language**.
Each rendition is approved by someone with legal standing before it may be
served. A checklist says what a version still lacks before it can be
published: renditions approved, purposes activated by the DPO, the rights
route present.

On the HR track an activity's notice is composed from an approved template
version - its locked text, the purposes the HR PoC chose, the one
description - and published as the activity is created
([ADR 0033](../decisions/0033-hr-consent-is-governed-by-an-approved-template-version.md));
the rest of this lifecycle is identical.

**Publication freezes the notice.** The trigger `cmp_notice_freeze()` refuses
any change to a published notice or its renditions. A correction is a new
version; the old one survives, because consents recorded against it must be
able to say exactly what was shown.

**A new version, and deleting a draft** (2026-12-11). On the project's notice
list, and on the notice's own page:
- **New version** on a published notice starts the next version as a draft:
  the same code, the next number, its purposes, renditions and links, and none
  of its approvals. It is edited, approved and published like any draft, and
  publishing it supersedes the version in force and moves its live links. One
  draft per code at a time (409 `draft_exists`).
- **Delete** removes a draft that reached nobody. A draft qualifies if it was
  never published, has no consent link or consent against it, and is not the
  project's current notice. Anything else is refused (409 `notice_not_draft` or
  `notice_in_use`). It is audited as `notice.deleted`.
- **Edit** on a draft changes its links, contact and audience from the
  project's list too.

**One notice is in force on a project.** A project may hold several notices -
drafts, earlier versions, one brought in with "Use an existing notice" - but
only one is published at a time. Publishing a notice supersedes whichever other
is published on the project, whatever its code, and the database refuses a
second (`uq_notice_one_published_per_project`, migration 0033). The superseded
notice's live consent links move to the new notice, so a link already handed out
keeps working and shows the text in force; consents already recorded through it
keep the notice they were given under. When approving a project publishes its
notice and there are several drafts, the most recently created one is published.
A notice code belongs to one project: another project's code is refused.

**Notice templates** (0044, 2026-10-07). The Privacy Office writes notices
before the projects that will use them exist: a template is a notice with no
project - a name, the Rule 3 links and DPO contact, the audience, purposes and
the text of each language - under an ID the database mints (`TPL-0007`). The
DPO writes as many as they like on the Notices screen, edits them in place
(nothing is approved or served on a template) and retires one that should no
longer be used; none is ever deleted. The DPO gives the ID to the study's R&D
User, who on their project chooses **Use a notice template**, looks the ID up
and attaches it. That makes the project's own draft notice - a copy, with the
project's own code, its purposes and every language, nothing approved - which
then goes the way every notice goes: each language approved, each purpose
active, published. The notice remembers its template (`notice.template_id`);
changing the template afterwards reaches no notice already made from it. Two
projects that use one template have two notices, so "which text did she agree
to, for which project" keeps one answer. The decision: [ADR 0028](../decisions/0028-a-notice-template-is-copied-never-served.md).

## 2. The link and the site

A data principal never types an address. She opens a **consent link** minted
for a collection site by its owner, on the data-principal portal, at
`/c/{token}`. The link resolves to the site, its project and the notice in
force - the one it was minted for, or the one that replaced it; an invalid,
expired, exhausted or revoked link says only that it is not valid, and never
why. A link the page could not check - no answer, a 5xx, a 429 - is not called
invalid: the page says the service did not answer and offers to try again,
since sending somebody away for a new link because the API blinked loses the
consent for good (review UX-3).

## 3. Who is signing

**The link authenticates; it does not enrol.** She gives one contact, her
mobile by default or her email instead, and confirms it with a six-digit code.
The code step offers another code and a way back to choose a different
contact, both without leaving the link. Once the code is accepted it is spent,
so if her profile or the notice then fails to load she is told her contact is
confirmed and offered "Try again" - never the code box again.
The artefact is then bound to an account that already exists, which is what
lets her find it, read it and withdraw it afterwards. A set of details typed
once at a collection site could not do any of that.

Somebody with no account is offered one: the screen links to sign-up carrying
the link's own address, so she returns to the same consent link once the
account is hers, rather than having to find it again at a counter.

A code is sent only to a contact the register knows — a member of staff's
included, since every account may act as a data principal; the session the code
earns carries a data principal's powers and no others. A contact no account
carries is told so (`404 account_not_found`, 2026-11-16, ADR 0040) and the page
takes the person to sign-up, with the contact filled in, and back to the link
afterwards. Until then the reply was the same sentence either way. The offer to
create an account is still shown to everyone.

Self-registration on the portal is where the details are given: name,
**mobile** (required), email (optional) and her confirmation **"I confirm I am
over 18 years"**, without which no account is created (0078, 2026-12-03; until
then a date of birth was asked). A code goes to
each contact she gave, and each must answer before the account is hers. A
contact already registered is recognised rather than duplicated; a staff
account arriving through a consent link is refused.

Her age matters because of s.9: whether she is a **minor** is derived in the
database (`cmp_person_is_minor`): a date of birth on record decides first
(`minor_until`), else her confirmation of being over 18
(`auth_user.adult_confirmed_at`), else it is unknown. Section 9(1)
asks for a parent's or guardian's verifiable consent before *any* processing of
a child's data, and the guardian route does not exist yet, so the platform has
one lawful answer to a child: no. Sign-up and the link's own registration
(`POST /c/{token}/register`, which asks for the confirmation too) create no
account without the confirmation, and `capture` records no consent from a child - whatever the purpose's
`permitted_for_minors` says, because that flag is s.9(3) and never stood in for
the guardian. The refusal names no guardian route, since there is none to offer.

**An unknown age is not an adult.** Many accounts were created through a link
that never asked, and `cmp_person_is_minor` answers NULL for them. `capture`
refuses them too (`age_required`, nothing written) until she confirms she is
over 18, and the portal asks for it at the next sign-in, before any page but the two that
must always open - withdrawing a consent and making a request are not consents.
On this page the question comes between confirming the code and serving the
notice. The rule lives in `cmp.domain.users.age`. See
[ADR 0007](../decisions/0007-mobile-first-contacts.md) for why the mobile
comes first.

**An employee link signs in through the organisation.** A link minted
`audience_mode = sso` - an HR activity's for its employees, or an R&D site's
- offers one way in: the organisation's identity provider. The person is
matched on the employee ID it asserts, or created as an employee once a
mobile is confirmed; the session is a data principal's, as a code's is, and
the date-of-birth question and everything after it are the same
([ADR 0034](../decisions/0034-an-employee-link-signs-in-through-the-organisations-sso.md),
[authentication.md](../security/authentication.md#employees-on-a-consent-link)).
On an `otp` link a person who signs up through it is given the person type
its category names - a candidate, a visitor - else external.

## 4. Serving the notice

`GET /c/{token}/notice?language_code=` renders the rendition she chose and
stamps `served_at` **on the server**. The server also keeps its own record of
that serving, bound to her account, the link and the rendition, for six
hours. Her consent is recorded against that record and nothing else: a
client cannot supply the moment, and a consent for which no serving exists is
refused with `notice_not_served`
([ADR 0011](../decisions/0011-server-held-notice-serving.md)). Changing
language serves again and records again, because she is now reading a
different text.

## 5. The decision

The consent form shows every purpose with accept and decline of equal
prominence, nothing pre-ticked, and every purpose must be answered. Recording
consent writes one **consent artefact** and one **grant row per purpose**,
with:

- the notice version and language served, and the SHA-256 of the exact text
  (INV-4, enforced by `cmp_consent_coherent()`);
- `served_at` from step 4 and the moment of the action, with the database
  refusing an action before the serving (s.5(1));
- how the action was taken: a checkbox, a button, a signature, a verbal
  recording.

**A mandatory purpose** is one the project cannot run without. It cannot be
refused on its own - accepting the rest while refusing it is not a choice the
notice offers, and the form disables its No. **The whole notice can always be
refused**: **Decline everything** answers every purpose No, and that is
recorded as a declined artefact like any other. Until 1 October 2026 the
server read that all-No answer as refusing the mandatory purpose and turned it
away, so a person could not decline a notice with a mandatory purpose at all -
the very action the form recommended ([review UX-1](../reviews/2026-10-01-frontend-architecture-review.md)).

Consent is **per purpose, never in aggregate**. The artefact has no status
column: `consented`, `partial`, `declined` and `withdrawn` are derived from
its grants on every read. **Withdrawn means a withdrawal left nothing
granted.** An artefact written by withdrawing one purpose of several is marked
`is_withdrawal` - that records the act - but reads `partial`, is exported with
the purposes still granted, and its remaining purposes can be withdrawn in
turn from the portal.

## 6. Withdrawal

Withdrawing writes a **new artefact** that supersedes the earlier one
(`supersedes_consent_id`), for all purposes or some. The earlier record is
never edited - the table refuses `UPDATE` at the trigger level and the
application role's grant is revoked - so the chain of artefacts is the
history, and `v_current_consent` resolves it to the one in force for each
(person, notice) pair. She withdraws from her portal page, with the frozen
notice text beside the decision she is changing.

On the HR track the activity's respondents are told: its HR PoC and the
respondent of each live category processor, one email each
(`hr_withdrawal_notice`), queued with the withdrawal and sent after it
commits, naming her by employee ID or principal ID and never by name
([ADR 0033](../decisions/0033-hr-consent-is-governed-by-an-approved-template-version.md)).

**DataVault is told** (2026-11-13,
[ADR 0039](../decisions/0039-datavault-is-told-to-erase-by-the-office-and-of-consent-changes-by-the-worker.md)),
once the administrator has switched consent changes on: a withdrawal in full
or in part, a second consent that declines or grants purposes again, and a
granted purpose whose validity has run out (the retention sweep's own test, a
nightly run at 02:15). Nothing in the withdrawal depends on it. The worker
reads the consents it has not read, one chain at a time, works out where the
chain now stands against what DataVault was last told, and sends one message
to `POST {erasure address}/consent-changes`: `restrict` with every purpose
still granted, or `lift_restriction` for a consent given again - never a
deletion, which only an erasure request can bring. A withdrawal never gives
back a purpose whose validity has run out. A first consent is not a change.
Every consent counts, an HR activity's included. Each message is queued
before it is sent and tried until DataVault answers; it is on the trail when
queued and when delivered (`datavault.consent_change_queued`,
`datavault.consent_change_delivered`), on the consent, against her, and read
with the project's trail. Nothing on record when the switch was first ticked
is sent.

## 7. What follows a consent

- **Exports** include only people whose current consent covers the purpose;
  each export writes a disclosure record naming them, which she sees as "who
  was my data shared with". The file is kept as generated, so a later
  download is the bytes the processor was given.
- **Assets** collected at the site are reconciled to consents through
  `asset_consent`; a person in frame with no consent is kept visible as a
  bystander.
- **Retention** lapses on the purpose's schedule: the 02:00 maintenance task
  applies the lapse behaviour the purpose declared, matching only rows still
  active so it is safe to rerun.
- **Rights requests** derive who holds her data from the exports and assets
  above. A request is about all of it (2026-10-07); one confined to a single
  consent's chain can no longer be made, and those made before keep it.

## 8. The record as a PDF, for audit

Every consent artefact, including every withdrawal, can be issued as a PDF
that an auditor files and a downstream system keeps (2026-10-15,
[ADR 0031](../decisions/0031-a-consent-record-is-issued-as-a-pdf-naming-the-person.md)).
It holds:

- the status, and whether the record is still in force or was superseded,
  and by what;
- the person's name, one masked contact and her principal ID, and nothing
  else about her;
- the project, site and notice;
- the decision per purpose, with data categories, retention and lawful basis;
- the history of every decision on that notice;
- the notice's withdrawal and rights links;
- the notice text as shown, in the language shown, with the hash recorded at
  capture beside the hash of the stored text.

A JSON copy is embedded in the PDF.

| Who | Route |
|---|---|
| DPO, DCO, DCO Admin, RCO, each in scope | `GET /consents/{consent_uuid}/record`: the console's **Download PDF** on a consent |
| The same, many at once | `GET /consent-records?project=&site=&from=&to=`: a ZIP of every artefact in range, with `manifest.csv` (SHA-256 and identifiers, no names), at most 200; the console's **Download PDFs (ZIP)** on Consents, with its filters |
| The same, by a list of consent IDs | `POST /consent-records` `{"consent_uuids": [...]}`: up to 200, all or none (an ID not found or out of scope refuses the list and is named, `consent_records_not_found`); the console's **By consent IDs** on Consents, pasted or uploaded as `.csv`/`.txt` |
| The person, her own | `GET /me/consents/{consent_uuid}/record`: **Download PDF** on My consents |

Every copy is audited as `consent.record_downloaded`. The response carries
`X-Content-SHA256`, so the receiving store can check what arrived. If the key
service cannot open the name, nothing is produced (503). A PDF with
ciphertext where a name should be is never issued.

## What she can see

On the portal, signed in with a code to her mobile or email: every consent
with its status, the words she actually saw for each, the supersession
history, the disclosures, and the withdrawal control. On the console, staff
see the consent register within their scope - counts and artefacts, never a
way to alter one.

## Invariants, and where they live

| Invariant | Held by |
|---|---|
| A published notice and its renditions never change | `cmp_notice_freeze()` |
| One published notice per project | partial unique index (migration 0033); `publish` supersedes the rest first |
| An artefact carries the hash of the text served | `cmp_consent_coherent()` |
| The notice was served before the action | `CHECK served_before_action` |
| An artefact is superseded at most once | partial unique index |
| One root artefact per person and notice | partial unique index (migration 0023) and a per-pair advisory lock in `capture` |
| The serving moment is the server's | the serving record in Redis, required by `capture` |
| Consent evidence is append-only | statement trigger and revoked grant (migrations 0002, 0003) |
| Status is derived, never stored | `v_current_consent` |
| No consent from a child, or from an unknown age | `cmp.domain.users.age`, from `cmp_is_minor(minor_until)`, before `capture` writes anything |

`tests/integration/enforcement/` bypasses the service layer on purpose and
writes SQL directly, because a guarantee that only holds through Python is
not a guarantee.
