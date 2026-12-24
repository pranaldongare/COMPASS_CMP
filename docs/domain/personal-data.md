# Personal data: where it is, and which API touches it

Every place this platform holds something about a person, and every endpoint
that accepts or returns it. Written for the questions that have to be answered
quickly and exactly: what do we hold, where does it go, who can see it, and
which call would expose it.

The counts here are measured, not remembered. **282 of the API's 394
operations** carry personal data; **34 of those need no session**. They come
from joining three artefacts the repository already keeps current, and the
last section says how to redo the join after a change.

## What counts as personal data here

The DPDP Act's terms, plus two categories the Act does not name but that this
document must cover because the system holds them.

| Kind | What it means here |
|---|---|
| **Data principal's personal data** | Anything about the individual the data is about: her name, contacts, date of birth, the consents she gave, the rights requests she made, the assets collected from her |
| **Staff personal data** | Members of staff are people too. Their names, work contacts, roles, sessions, delegations and every action attributed to them in the audit trail |
| **Credentials** | Passwords, one-time codes, session tokens, link tokens. Not personal data in the Act's sense, but they are the keys to it, so they are inventoried with it |
| **Free text** | Fields nobody can constrain: a request in the principal's own words, a ticket reply, a reason for a refusal. They must be treated as though they contain personal data, because sooner or later they do |
| **Files** | Approval proofs, response documents, evidence, export CSVs, imported manifests. The same reasoning as free text, with the addition that a file leaves the system as a file |

Two things are *not* personal data here, and are called out because their
column names suggest otherwise. A **purpose**, a **project**, a **notice** and a
**data source** have a `name`, and none of them is a person. A **processor** has
a `legal_name`, and it is an organisation — but `processor_respondent.name`
and `.contact` are a named human being at that organisation, and those are.

## The shape of it

```
                        auth_user  ──  the person
                            │
        ┌───────────────────┼───────────────────┬──────────────────┐
        │                   │                   │                  │
  consent_artefact     rights_request      nomination         delegation
   (+ grants, the         (+ holders,      (her nominee)     (staff cover)
    ip, the notice         tickets, items,
    hash she saw)          files, the text
        │                  she wrote)
        │
   export_line ── who was disclosed to whom
        │
   asset_consent ── her appearances in collected assets
```

Everything else in the schema — purposes, processors, sites, sources, notices —
describes *processing*, and touches a person only through the tables above and
through the `created_by` / `approved_by` / `owner_user_id` columns that name the
member of staff who acted.

## Where it lives: the database

79 objects - 77 application tables, `alembic_version` and the view
`v_current_consent` - of which **42 tables and the view carry personal data**
and 36 tables do not ([the generated list](pii-fields-and-endpoints.md)).
Each table below lists only its personal-data columns; the full column list, with types,
defaults, constraints and triggers, is in
[docs/reference/database/table_reference.md](../reference/database/table_reference.md).

### The person

**`auth_user`** — one row per human being, whatever role they hold. A member of
staff and a data principal are the same kind of row; the `role` column is the
only difference, and deactivating a member of staff converts the row rather
than deleting it.

| Column | Type | What it is |
|---|---|---|
| `uuid` | uuid | The identifier every API uses. Pseudonymous, and stable for the life of the person |
| `username` | text, sealed | Optional login name |
| `full_name` | text, sealed | **Required.** The only mandatory personal datum on the row |
| `email` | text, sealed | Primary address. Signs in, receives codes and messages |
| `secondary_email` | text, sealed | A second address the person added themselves |
| `mobile` | text, sealed | Signs in, receives SMS codes |
| `organization_id` | text, sealed | Employee or student number, where the fiduciary uses one |
| `dob` | text, sealed | **Date of birth.** Sealed like the rest; the section 9 test reads `minor_until` |
| `minor_until` | date | The day she turns eighteen, in the clear, because SQL compares it. It says that date and nothing else |
| `adult_confirmed_at` | timestamptz | When she confirmed "I confirm I am over 18 years" (0078): at sign-up, through a consent link, or on the portal when asked. Not a date of birth; `cmp_person_is_minor` reads a date of birth first, then this |
| `email_hash`, `secondary_email_hash`, `mobile_hash`, `username_hash`, `organization_id_hash`, `full_name_ngrams` | text, text[] | Keyed hashes of the sealed values beside them, which is how a row is found by a contact or by part of a name. Opaque without the key |
| `person_type` | person_type | Employee, student, ex-employee, external — an employment/affiliation fact |
| `role` | user_role | Staff role, or `data_subject` |
| `status` | user_status | pending / active / suspended / deactivated |
| `password_hash` | varchar(255) | Argon2. Staff only; a data principal has none and never gets one |
| `email_verified_at`, `mobile_verified_at`, `secondary_email_verified_at` | timestamptz | When a code sent to that contact came back, in a flow that stamps it ([what a code proves](../security/authentication.md#what-a-code-proves)); the public rights form's code stamps nothing. A second email with none signs nobody in; the email and the mobile are found by a sign-in proved or not, and a sign-in that succeeds stamps the one typed. A rights request finds a dismissed report by an email only once it is stamped |
| `registered_via_link_id` | integer | The consent link the account was created from, where it was |

**`person_type_history`** — `auth_user_id`, `from_type`, `to_type`, `reason`
(free text), `changed_by`. Why somebody stopped being an employee is an
opinion about a person, written by another person.

**`delegation`** — `delegator_user_id`, `delegate_user_id`, `reason` (free
text). Who covered for whom, for how long, and why.

### Consent

**`consent_artefact`** — the evidence that a named person agreed to something.

| Column | Type | What it is |
|---|---|---|
| `auth_user_id` | integer | Whose consent this is |
| `ip_address` | text, sealed | **The address she consented from.** The only device datum the platform keeps about a data principal |
| `served_at`, `affirmative_action_at` | timestamptz | When the notice was shown to her, and when she acted. The first is the server's own record, never the client's claim |
| `notice_content_hash` | text | The exact text she was shown, frozen |
| `action_type` | action_type | What she did |
| `is_withdrawal` | boolean | Whether this artefact withdraws an earlier one |

**`consent_purpose_grant`** — `consent_id`, `purpose_id`, `granted`. Purpose by
purpose, what she allowed and what she refused. Refusal is recorded, not
merely absent.

**`consent_link`** — not personal data itself, but `token` (a keyed digest) and
`token_sealed` (encrypted under a key derived from the application secret) are
what let a holder open the consent form as a site, and the link signs an
existing data principal in.

**`v_current_consent`** — a view over `consent_artefact`; the same columns,
the same exposure.

### Rights

**`rights_request`** — 48 columns, of which these are personal:

| Column | What it is |
|---|---|
| `subject_user_id` | The data principal, where she has an account |
| `submitted_name`, `submitted_contact` | What a public requester typed. `submitted_contact` is **required** — a request with no way back is not a request |
| `submitted_contact_hash`, `submitted_name_ngrams` | Keyed hashes of the two sealed values above, so a request is found by its contact or by part of the name. Opaque without the key |
| `request_text` | **Her own words.** Unbounded free text |
| `reference` | The public reference she quotes |
| `verification_note` | Why identity was or was not accepted |
| `refusal_reason`, `remedy_text`, `response_text` | The office's words about her case |
| `response_file_ref`, `response_file_hash`, `download_expires_at` | The response document and the window it can be fetched in |
| `trigger_evidence_ref`, `trigger_evidence_hash` | Evidence of a death or incapacity that invoked a nomination |
| `about_dpo`, `reviewer_user_id`, `grievance_upheld` | A grievance about the DPO, and the administrator reviewing it |
| `consent_id` | The consent a request made before 2026-10-07 was confined to. Empty on a new request: the API refuses `consent_uuid`. A re-run a grievance orders carries the original's |

**`rights_request_holder`** — the team asked to answer, and the person there who
did: `responder_name`, `responder_contact`, `responder_user_id`, `instruction`,
`brief`, `contact_log` (jsonb, every contact attempt), `return_summary`,
`return_evidence_ref/hash/name`, `sent_back_reason`, `office_read_at`,
`holder_read_at`, and `accepted_by` (0048), who at the office accepted the
answer. And a credential (0049): `link_token`, the keyed fingerprint of an
outside holder's link, and `link_token_sealed`, the token sealed so a
reminder carries the same link.

**`rights_ticket_message`** — `author_user_id`, `body` (free text, both
directions), `evidence_ref`, `evidence_hash`, `evidence_name`.

**`rights_request_item`** — `asset_consent_id`, `other_subjects` (how many other
people appear in the same asset), `decision`, `basis`, `retain_until`.

**`rights_item_execution`** (0031) — no personal data by design: one row per
attempt at erasing a scope item from each store that holds it, with a status
and a reason in the platform's words (a holder's uuid, a hold's uuid, an error
class), never a value about her. `rights_request_item.executed_at` is when every
store was done.

**`legal_hold`** (0031) — `asset_id` or `subject_user_id`, and `reason`
(sealed): what stops an erasure, and why.

**`rights_response_file`** — `file_ref`, `file_hash`, `file_name`,
`content_type`, `size_bytes`, `uploaded_by`.

**`rights_request_attachment`** (0043) — `file_name` (sealed), `storage_ref`,
`sha256`, `size_bytes`, `content_type`, `added_by`; the document itself in
storage under `requests/`. What a person sends with her request - a proof of
who she is, a letter, a screenshot - and it may name anyone. Traced to her
through the request for a database breach.

**`nomination`** — `principal_user_id`, `nominee_name`, `nominee_email`,
`nominee_mobile`, `nominee_user_id`, `accept_token_hash`, and `rights` (which
rights the nominee may exercise), with `nominee_email_hash`,
`nominee_mobile_hash` and `nominee_name_ngrams` - keyed hashes of the sealed
contact and name, for finding the nomination. A nominee is a second living person on the
row.

**DataVault checks (0070).** `datavault_check` and `datavault_check_asset`
hold no name or contact, but each row belongs to a rights request and so to a
person: DataVault's asset identifier, the consent and project it named, its
`mid` and its `datapath`. They go when the request does. `datavault_connection`
holds the addresses and the encrypted key, and nothing about anybody.

**DataVault erasures and consent changes (0071).** `datavault_erasure` and
`datavault_erasure_asset` hold no name or contact either, and each row belongs
to an erasure request and so to a person: the instruction's uuid, who sent it,
each asset's identifier with the consent DataVault gave for it, and what
DataVault last said of it - its status, when it was erased, and its `reason`
for one it did not erase, which the contract asks to carry no personal data.
They go when the request does. `datavault_consent_change` is a person's
consent decision as DataVault is told it: the consent, the purpose codes
granted and taken away, and when; `datavault_consent_noted` marks which of her
consents have been read for it. Both belong to her consents and are kept as the
consent record is. None of these four tables is written to the audit trail
beyond counts, codes and purpose codes.

### Collection and disclosure

**`export_line`** — `auth_user_id`, `consent_id`, and since 0032
`destination_processor_id` and `destination_country`. **This is the disclosure
record**: one row per person per export, saying to whom and where. It is what
answers "who was my data shared with", and what derives the holders of her data
when she makes a rights request.

**`restricted_country`** (0032) — no personal data beyond who listed and lifted
it: the Government's s.16 list, kept as data.

**`export_log`** — `exported_by`, `file_ref`, `file_hash`, `row_count`. The CSV
itself contains names, emails, mobiles, organisation ids and granted purposes —
see *Files*, below.

**`asset_consent`** — `consent_id`, `subject_role` (whether she is the subject
of the asset or a bystander in it), `disposition`. Her appearances in collected
material.

**`data_asset`** — `storage_ref`, `source_asset_ref`, `has_unmapped_subjects`.
The asset is the personal data; this row points at it.

**`collection`** — `agent_ref`, the field agent who collected.

**`import_batch`** — `file_name`, `file_hash`, `error_report` (jsonb; rejected
lines, which can quote what was in them), `imported_by`.

### Staff acting, and the record of it

**`audit_log`** — `actor_user_id`, `subject_user_id`, `entity_type`,
`entity_id`, `detail_json`. Append-only and hash-chained: **nothing here can be
edited or deleted by anyone**, which is deliberate and is also why
`detail_json` must never be given a free-text field somebody could paste a
principal's data into.

**`processor_respondent`** — `name`, `contact`, `user_id`. A named person at a
third party who answers tickets.

**`project_approval`** — `reference_no`, `proof_file_ref`, `proof_file_hash`,
`uploaded_by`. The proof document is an institutional approval, and often names
investigators.

**`project_processor`** — `decision_reason`, `added_by`, `decided_by`.
**`project_status_history`** — `reason`, `actor_user_id`.
**`project`** — `created_by`, `dco_user_id`.
**`project_site`** — `dco_override_user_id`, `dco_override_by`.
**`data_source`** — `owner_user_id`.
**`notice`** — `approved_by`, `dpo_contact` (a role mailbox, published in the
notice), `note` (an instruction to the collector, **never served to a data
principal**), `recipients_text`.
**`notice_language`** — `created_by`, `approved_by`.
**`notice_template`** (0044) — `created_by`, `dpo_contact` (a role mailbox,
copied into the notice made from it), `note` (an instruction to the
collector, copied likewise). **`notice_template_language`** — `updated_by`.
**`notice_purpose`** — `overridden_by`.
**`purpose`** — `created_by`.
**`message_template`** — `updated_by`, `subject`, `body`. The templates carry
placeholders, not data; rendering one puts a person's name and contact into a
message.
**`consent_link`** — `created_by`, `revoked_by`.

### Personal data breaches

The register the Privacy Office keeps under s.8(6) and Rule 7 (S3-01;
[breaches.md](breaches.md)). It is about incidents, not people - but every
word the office writes about an incident may name one: whose laptop, which
account, who caused it. So **every narrative column is sealed**, and the
register is the officers' alone, hidden from every other role (404).

**`breach`** — `title`, `location_detail` (sealed), `recorded_by`; and, as logged (0047), `origin`, `discovery`, `affected_systems`, `incident_details`, `impact_scale`, `countries_involved`, `data_nature`, `subject_types`, `entities_involved`, `third_parties` (sealed) - any may name a person or a company.
**`breach_recording`** — `recorded_by`: who made the *yes* that recorded it as a breach (S3-06).
**`breach_ticket`** — `holder_user_id` (a member of staff or a temporary ticket holder, who is a data principal too), `assigned_by`, `instruction` (sealed); `parent_ticket_id` says who added whom (S3-09).
**`breach_attachment`** — `file_name`, `note` (sealed), `added_by`; the file itself in storage under `breach/`, by hash (2026-10-06). An email or a chat kept as evidence may name anyone.

**`breach_contact`** (0045) — `full_name`, `email`, `mobile` (sealed), `email_hash`, `mobile_hash` (blind indexes): somebody affected who has no account, named in a list sent to the Privacy Office, and told by email and SMS. **`breach_upload`** — the list's `file_name` (sealed) and hash; the file itself is not kept (2026-10-07).

**`incident_report`** (0058) — `reporter_name`, `reporter_email` (sealed): whoever reported an incident through the public link, with the address they proved by a code; `reporter_email_hash` (blind index, `index_of('email')`, the same as `auth_user.email_hash`, 0065), by which a rights request finds it; `title`, the ten answers of *what is known*, `dismissal_reason` (sealed); `claimed_by`, `dismissed_by`; and, once a dismissed report's reporter is erased under a rights request, `reporter_erased_at`, `reporter_erased_by` and `reporter_erased_request_id`, with the name, the email and the index then NULL (0065). Somebody who is not on the platform at all may be named here, and may name anybody. **`breach_board_recipient`** (0058) — `full_name`, `email` (sealed), `email_hash` (blind index), `added_by`, `removed_by`: who is on the organisation's board's list; since 0064 also an address a sender added for one report alone (`one_off`), sealed in the same columns and never on the list, and `mandatory`, which is about the entry, not the person. **`breach_board_recipient_event`** (0064) — `recorded_by`: who made an entry mandatory or optional again. **`breach_report_section`** (0059) — `body` (sealed): a report's words, which are the office's and may name anybody. **`breach_report`** — `created_by`, `finalised_by`, `filed_by`. **`breach_report_addressee`** (0064) — `recipient_id`: who a finalised version was sent to. **`breach_report_delivery`** — `recipient_id`; `detail` holds an error's class, never the address.

**`message_copy`** (0046) — `address` (sealed), `address_hash`: a mailbox the office copies an email to. Usually a team's; sealed because it may be a person's.
**`breach_temporary_access`** — `user_id`, `granted_by`, `ended_by`: whose temporary login, for a breach ticket or, since 0049, a rights ticket (`holder_id`), and who gave and ended it, with the role the account held before (S3-09). No name and no address: a person without an account is made one in `auth_user`, sealed like every other.
**`breach_ticket_event`** — `summary`, `reason` (sealed), `actor_user_id`; `date_before` and `date_after` are a ticket's dates, not about a person (0061).
**`breach_ticket_message`** — `body`, `evidence_name` (sealed), `author_user_id` (S3-08).
**`breach_status_history`** — `reason` (sealed), `changed_by`.
**`breach_determination`** — `reasoning` (sealed), `determined_by`.
**`breach_assessment`** — nine sealed facts: `nature_extent`,
`likely_impact`, `consequences`, `circumstances`, `mitigation`,
`protective_steps`, **`caused_by_findings`** (Rule 7(2)(b)(iv) - it may name
an employee), `remedial_measures`, `contact_point`; and `revised_by`.
`categories` is jsonb of category labels and two flags each - never a value
about a person.
**`breach_obligation`** — `created_by`.
**`breach_obligation_event`** — `note` (sealed), `reported_to` (sealed: whom the organisation's board was told through, S3-07), `recorded_by`; `reference` is
what a regulator returned, not about a person.
**`breach_affected_revision`** — `note` (sealed), `confirmed_by`; `scopes` names
projects, processors and sources - and tables on revisions from before they
stopped being a way to look - never a person.
**`breach_affected`** — `auth_user_id`: **the people affected**, one row per
person per breach (S3-02). `evidence` names projects, exports and assets.
**`breach_notice`** — the five words of Rule 7(1), sealed; `created_by`,
`approved_by`. Written to be sent to everyone listed, and naming nobody - sealed
because it repeats the assessment and a draft may not yet be right.
**`breach_notice_delivery`** — `auth_user_id`, or `contact_id`, a
`breach_contact` (0045), exactly one of the two; the channel, the attempt and
the outcome: **that she was told, and how** (Rule 7(2)(b)(vi)). `detail` holds an
error's class and a count, never her address.

All of it is append-only but for `breach.status`, so an erasure request cannot
reach it - and should not need to: the rows name staff by id and hold the
office's account of an incident, which is the accountability record. That a
breach affected her (`breach_affected`) is the record of a duty owed to her,
and stays for the same reason the consent she gave does. **A report from the
public link that was claimed** keeps its reporter's name and address with the
incident for the same reason: it is the incident's record of what the office was
told. Neither an access nor an erasure request reaches it, a documented exception
(2026-11-07, open for Legal and the product owner in
[breaches.md](breaches.md#open-questions)): it may sit in the other office's
register, and surfacing it on a request would cross the wall between them.

**A report an officer dismissed has no incident behind it** (`breach_id` NULL), so
no duty or accountability record stands on it, and the product owner's answer of
2026-11-07 is that the person who sent it may reach it (0065,
[ADR 0037](../decisions/0037-a-public-report-waits-apart-and-the-platform-mails-the-organisations-board.md#a-dismissed-report-and-the-rights-of-the-person-who-sent-it)):

- **Found by the blind index of the address**, once identity is verified, on an
  access or erasure request that is not confined to one consent: the account's
  primary email once a code sent to it came back (`email_verified_at`), its second
  email once a code to that one came back, or for a request with no account the
  email it gave. Nothing else counts (2026-11-08): an account with neither stamp is
  no longer read as one from before the stamps, and a nominee's account carries the
  address the principal typed, which may be somebody else's. Which flows stamp
  what is in [authentication.md](../security/authentication.md#what-a-code-proves); the public
  rights form's code, an officer's Confirm and a nomination accepted on an account
  already there stamp nothing, since they prove only that whoever answered holds
  the address. Nothing was backfilled, so an account whose
  email no such flow has reached finds nothing by it until one does, and the card
  says no email address proved to be the requester's is held. Only the
  two officers are shown what was found, on the request's **Holders** tab; the
  administrator on a request about the office is shown nothing there and cannot
  erase (404). A response the administrator releases on such a request still
  carries the requester's own reports in its package, which the administrator can
  download: whether it should is open ([breaches.md](breaches.md#open-questions)).
- **Access** gives a requester with an account their own name, email and words, in
  the response package, with when the report was received and dismissed, and that
  it was not taken up. A request with no account has no package: it is answered by
  mail with each report's number, dates and title only. Neither carries the office's
  reason or who dismissed it, as the office's other notes on a request are not shown.
- **Erasure** is an officer's act on an erasure request that has started
  (`POST /requests/{uuid}/public-reports/erase`). It blanks the name, the email and
  the index, and keeps the `INC-` number, the words, the reason and who dismissed
  it; the response says what is kept. A legal hold on the person stops it - on a
  request with no account, a hold on any account the contact it gave is on, as an
  email, proved or not, or the mobile, whatever its role - and **Complete** waits
  for it. The trigger that writes a report's outcome once allows
  this one change, once, and CHECKs tie a blank name to an erasure.
- **No retention period is set**: a dismissed report is kept until a rights request
  erases its reporter. Setting one is Legal's.

The trail
records that a breach was recorded, determined, assessed, and each duty's
movement, with the reference and never the words.

### Tables with no personal data at all

`alembic_version`, `processor` (an organisation), and the reference and join
rows that carry only foreign keys and configuration: `purpose` and
`notice_purpose` apart from the two columns named above. Everything else in the
schema appears in the lists above.

## Where it lives: everywhere that is not the database

A data map that stops at the schema is wrong. Five other places hold personal
data, and two of them leave the building by design: the files somebody
downloads, and the messages the platform sends.

### Redis

Namespaced keys, every one with a TTL. Nothing here is a record of what
happened; it is state that must disappear on its own.

| Key | Holds | Lifetime |
|---|---|---|
| `sess:<fingerprint>` | A session: `user_id`, `user_uuid`, `role`, `account_role`, **`ip_address`**, **`user_agent`** (truncated to 300 chars), `created_at`, `last_seen_at`, `mfa_verified`, `csrf_token` | 8 hours absolute (`SESSION_TTL_S`), 30 minutes idle (`SESSION_IDLE_TIMEOUT_S`); a session still owing its second factor lives `MFA_TTL_S` |
| `usess:<user_id>` | The set of a person's live sessions, so signing out everywhere works | With the sessions |
| `otp:<scope>:<identity>` | A **keyed digest** of a one-time code, never the code. The identity is the email or mobile it was sent to | 10 minutes (`OTP_TTL_S`), 5 attempts; a staff invitation lasts `STAFF_INVITE_TTL_H` hours, 48 by default |
| `otpa:<scope>:<identity>` | Attempts against that code | With the code |
| `mfa:*`, `lfail:*`, `lock:*` | Second-factor state, failed sign-ins, lockouts — keyed by the account's uuid, or the keyed hash of a login that names no account | The staff second factor is 5 minutes (`MFA_TTL_S`) and 5 attempts; 5 failed sign-ins in 30 minutes lock the account for 30 |
| `rate:*` | Rate-limit counters, keyed by contact or address | The window |
| `mutex:breach_report:<report>:<blind index>`, `mutex:breach_notice:<notice>:<recipient>:<channel>` | That a task is sending this to this address (2026-11-07): the keyed hash of the address or the id of the person, never the address | Eleven minutes (`CLAIM_TTL_S`), or an hour where a report went and its outcome is not yet on the record; dropped if nothing was sent |
| `hts:<fingerprint>` | An outside holder's hour on one ticket after the code (0049): the cookie's fingerprint, naming the holder and the link it came through | One hour (`HOLDER_TICKET_SESSION_S`) |
| `nsrv:*` | That the server showed a particular notice, in a particular rendition, to a particular person through a particular link — the fact a consent is checked against | Six hours (`NOTICE_SERVING_TTL`); past it, a consent is refused as `notice_stale` |

The session token in the cookie is never stored: Redis holds a fingerprint of
it. A dump of Redis yields sessions you cannot resume and codes you cannot use.

### Files on disk

Under `UPLOAD_ROOT` (`backend/api/var/uploads` in development), six
directories, all of which contain personal data:

| Directory | What is in it | Who put it there |
|---|---|---|
| `exports/` | **The export CSV**: one line per person — name, email, mobile, organisation id, person type, consent status, granted purposes, the consent link URL and the notice version they agreed to | A collection owner or the DPO |
| `responses/` | The response package answering a rights request, and the files released with it | The office |
| `requests/` | The documents a principal sends with her request (0043): a proof of who she is, a letter, a screenshot | The principal |
| `rights/` | Ticket evidence, return evidence, trigger evidence (a death certificate, for instance) | The office, the holders and a nominee |
| `approvals/` | Institutional approval proofs for a project | The R&D User |
| `breach/` | Files on breach tickets' threads (S3-08), and files kept with an incident - the email that reported it, proofs, chats (2026-10-06) | The DPO and ticket holders |

A cell that begins with a formula character is written as text, so an export
opened in a spreadsheet cannot execute what a name field contained.

### Logs

| Log | What it may contain | Control |
|---|---|---|
| Access log | Method, path, status, request id, duration | Consent and nomination tokens are scrubbed from the path by the application; a reverse proxy in front, if any, must do the same in its own log |
| Application log | Structured events; identifiers, not contents | A domain error on a capability path logs no token |
| Celery task events | The name of a task and **the number of its arguments** | The arguments themselves are withheld: they are one-time codes and contacts, and anything that renders task events would print them |
| `var/outbox.log` | **Development only.** Every email and SMS the platform would have sent, in full — addresses, names and codes | It exists because there is no real transport locally. It is a plain file; treat it as a live mailbox |

### The messages themselves

Every email and SMS the platform sends carries personal data out of it by
design: a name, a reference, a link, a one-time code. The catalogue of what is
sent, to whom, and on what event is
[domain/messages.md](messages.md). One message to staff carries a third party's
address by design: when the organisation's board list changes,
`breach_board_list_changed` tells both officers the name and address concerned,
because that mail is the check on who the board's reports go to (0064).

### The browsers

Both portals keep one thing in the browser: `cmp-theme`, light or dark. The staff
console keeps a second, `cmp-tint`, when somebody chooses a colour theme other
than the console's own on their account card: the name of that theme.
No personal data is stored client-side; the session is an `HttpOnly` cookie the
JavaScript cannot read.

## The API, endpoint by endpoint

294 of 406 operations accept or return personal data. Each table gives the
fields by name, so "which call would expose a mobile number" is a search rather
than a reading.

**How to read the columns.** *Who may call it* is the permission matrix's own
answer, not a summary of it: `every row` is `ALL`, `rows in scope` is `SCOPED`,
`own rows` is `OWN`. A role absent from the cell cannot call the endpoint at
all. *Personal data in* includes path and query parameters as well as the body.
*Personal data out* is the union of the 2xx response schemas, resolved through
every `$ref`, so a field nested three models deep still appears.

**Two things the columns do not show.** Out of scope answers **404, never 403** —
a row the caller may not see does not exist as far as the response is
concerned, so listing endpoints leak no row counts. And the *fields* listed are
what the schema permits; a response only carries what the caller's scope
selected.

### Authentication — `/auth/*`

12 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| POST | `/auth/login` | **public** — the request carries its own credential (password, link token, one-time code) | `login`, `password` | `mfa_required`, `user_uuid` |
| GET | `/auth/me` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Principal own rows, Temporary holder own rows | — | `account_role`, `dob`, `email`, `email_verified_at`, `full_name`, `is_minor`, `mfa_verified`, `mobile`, `mobile_verified_at`, `person_type`, `role`, `secondary_email`, `secondary_email_verified_at`, `session_expires_at` |
| POST | `/auth/mfa/verify` | DPO conditional, Admin conditional, DCO conditional, DCO Admin conditional, RCO conditional, R&D conditional, Principal conditional, Temporary holder conditional | `code` | — |
| POST | `/auth/otp/request` | **public** — no session | `contact` | — |
| POST | `/auth/otp/verify` | **public** — the request carries its own credential (password, link token, one-time code) | `code`, `contact` | — |
| POST | `/auth/password/change` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Principal own rows, Temporary holder own rows | `current_password`, `new_password` | — |
| POST | `/auth/password/reset/confirm` | **public** — the request carries its own credential (password, link token, one-time code) | `code`, `email`, `new_password` | — |
| POST | `/auth/password/reset/request` | **public** — no session | `email` | — |
| POST | `/auth/register` | **public** — no session | `dob`, `email`, `full_name`, `mobile` | — |
| POST | `/auth/register/verify` | **public** — the request carries its own credential (password, link token, one-time code) | `email_code`, `mobile`, `mobile_code` | — |
| GET | `/auth/sessions` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Principal own rows, Temporary holder own rows | — | `ip_address`, `last_seen_at`, `mfa_verified`, `user_agent` |
| GET | `/auth/sso/callback` | **public** — the request carries its own credential (password, link token, one-time code) | `code` | — |

### The data principal's own records — `/me/*`

25 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/me` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Principal own rows, Temporary holder own rows | — | `dob`, `email`, `email_verified_at`, `full_name`, `is_minor`, `mobile`, `mobile_verified_at`, `organization_id`, `person_type`, `secondary_email`, `secondary_email_verified_at` |
| PATCH | `/me` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Principal own rows, Temporary holder own rows | `dob`, `full_name`, `mobile`, `secondary_email` | `dob`, `email`, `email_verified_at`, `full_name`, `is_minor`, `mobile`, `mobile_verified_at`, `organization_id`, `person_type`, `secondary_email`, `secondary_email_verified_at` |
| GET | `/me/breach-notices` | Principal own rows | — | `consequences`, `contact`, `protective_steps` |
| GET | `/me/consents` | Principal own rows | — | `affirmative_action_at`, `consent_uuid`, `granted_count`, `is_withdrawal` |
| GET | `/me/consents/{consent_uuid}` | Principal own rows | `consent_uuid` | — |
| GET | `/me/consents/{consent_uuid}/grants` | Principal own rows | `consent_uuid` | — |
| GET | `/me/consents/{consent_uuid}/history` | Principal own rows | `consent_uuid` | — |
| GET | `/me/consents/{consent_uuid}/notice` | Principal own rows | `consent_uuid` | — |
| GET | `/me/consents/{consent_uuid}/record` | Principal own rows | `consent_uuid` | — |
| GET | `/me/consents/{consent_uuid}/trail` | Principal own rows | `consent_uuid` | — |
| POST | `/me/consents/{consent_uuid}/withdraw` | Principal own rows | `consent_uuid` | — |
| POST | `/me/contact/verify` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Principal own rows, Temporary holder own rows | `code`, `contact` | — |
| POST | `/me/contacts/code` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Principal own rows, Temporary holder own rows | `contact` | — |
| GET | `/me/nominations` | Principal own rows | — | `nominee_email`, `nominee_mobile`, `nominee_name` |
| POST | `/me/nominations` | Principal own rows | `nominee_email`, `nominee_mobile`, `nominee_name` | `nominee_email`, `nominee_mobile`, `nominee_name` |
| DELETE | `/me/nominations/{nomination_uuid}` | Principal own rows | — | `nominee_email`, `nominee_mobile`, `nominee_name` |
| GET | `/me/nominee-of` | Principal own rows | — | `contact`, `principal_name` |
| POST | `/me/person-type` | DPO own rows, Admin own rows, Principal own rows | `person_type`, `reason` | — |
| GET | `/me/requests` | Principal own rows | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `content_type`, `download_available`, `download_expires_at`, `file_name`, `file_uuid`, `refusal_reason`, `remedy_text`, `request_text`, `response_files`, `response_text`, `size_bytes` |
| POST | `/me/requests` | Principal own rows | `request_text` | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `content_type`, `download_available`, `download_expires_at`, `file_name`, `file_uuid`, `refusal_reason`, `remedy_text`, `request_text`, `response_files`, `response_text`, `size_bytes` |
| GET | `/me/requests/offices` | Principal own rows | — | `code` |
| GET | `/me/requests/{request_uuid}` | Principal own rows | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `content_type`, `download_available`, `download_expires_at`, `file_name`, `file_uuid`, `refusal_reason`, `remedy_text`, `request_text`, `response_files`, `response_text`, `size_bytes` |
| POST | `/me/requests/{request_uuid}/attachments` | Principal own rows | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `content_type`, `download_available`, `download_expires_at`, `file_name`, `file_uuid`, `refusal_reason`, `remedy_text`, `request_text`, `response_files`, `response_text`, `size_bytes` |
| POST | `/me/requests/{request_uuid}/dispute` | Principal own rows | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `content_type`, `download_available`, `download_expires_at`, `file_name`, `file_uuid`, `refusal_reason`, `remedy_text`, `request_text`, `response_files`, `response_text`, `size_bytes` |
| GET | `/me/requests/{request_uuid}/files/{file_uuid}` | Principal own rows | `file_uuid` | — |

### The consent link — `/c/{token}/*`

9 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/c/{token}` | **public** — the request carries its own credential (password, link token, one-time code) | `token` | — |
| POST | `/c/{token}/consent` | Principal own rows | `action_type`, `grants`, `served_at`, `token` | — |
| GET | `/c/{token}/notice` | **public** — the request carries its own credential (password, link token, one-time code) | `token` | — |
| POST | `/c/{token}/otp` | **public** — the request carries its own credential (password, link token, one-time code) | `contact`, `token` | — |
| POST | `/c/{token}/otp/verify` | **public** — the request carries its own credential (password, link token, one-time code) | `code`, `contact`, `token` | — |
| POST | `/c/{token}/register` | **public** — the request carries its own credential (password, link token, one-time code) | `dob`, `email`, `full_name`, `mobile`, `organization_id`, `person_type`, `token` | — |
| POST | `/c/{token}/sso/mobile` | **public** — the request carries its own credential (password, link token, one-time code) | `mobile`, `token` | — |
| POST | `/c/{token}/sso/mobile/verify` | **public** — the request carries its own credential (password, link token, one-time code) | `code`, `mobile`, `token` | — |
| GET | `/c/{token}/sso/start` | **public** — the request carries its own credential (password, link token, one-time code) | `token` | — |

### The public rights surface — `/rights/*`

8 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/rights/nominations/{token}` | **public** — the request carries its own credential (password, link token, one-time code) | `token` | `nominee_name`, `principal_name` |
| POST | `/rights/nominations/{token}/accept` | **public** — the request carries its own credential (password, link token, one-time code) | `code`, `token` | — |
| POST | `/rights/nominations/{token}/code` | **public** — the request carries its own credential (password, link token, one-time code) | `token` | — |
| POST | `/rights/nominations/{token}/decline` | **public** — the request carries its own credential (password, link token, one-time code) | `code`, `token` | — |
| POST | `/rights/nominee/requests` | **public** — the request carries its own credential (password, link token, one-time code) | `code`, `evidence`, `request_text` | — |
| POST | `/rights/nominee/start` | **public** — the request carries its own credential (password, link token, one-time code) | `contact` | — |
| POST | `/rights/requests` | **public** — the request carries its own credential (password, link token, one-time code) | `contact`, `request_text` | — |
| POST | `/rights/requests/verify` | **public** — the request carries its own credential (password, link token, one-time code) | `code` | — |

### Rights requests, the office's side — `/requests/*`

44 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/requests` | DPO every row, Admin rows in scope, Legal PoC every row | — | `consent_project`, `consent_uuid`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name` |
| POST | `/requests` | DPO yes, Admin yes, Legal PoC yes | `contact`, `request_text`, `subject_uuid` | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| GET | `/requests/{request_uuid}` | DPO every row, Admin rows in scope, Legal PoC every row | — | `accepted_by_name`, `brief`, `confirmed_by_name`, `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `contact_log`, `content_type`, `decided_by_name`, `disposition`, `download_expires_at`, `evidence`, `file_name`, `file_uuid`, `instruction`, `nominee_contact`, `nominee_name`, `other_subjects`, `refusal_reason`, `remedy_text`, `reporter_email`, `reporter_erased_at`, `reporter_name`, `request_text`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `response_file_hash`, `response_files`, `response_text`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `reviewer_name`, `reviewer_uuid`, `seen_at`, `sent_back_reason`, `size_bytes`, `subject_email`, `subject_mobile`, `subject_name`, `subject_role`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/acknowledge` | DPO every row, Admin rows in scope, Legal PoC every row | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/claim` | DPO every row, Admin rows in scope, Legal PoC every row | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/classify` | DPO every row, Admin rows in scope, Legal PoC every row | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/decide` | DPO conditional, Admin conditional, Legal PoC conditional | `remedy_text`, `response_text` | — |
| POST | `/requests/{request_uuid}/escalate` | DPO every row, Admin rows in scope, Legal PoC every row | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/event` | DPO every row, Admin rows in scope, Legal PoC every row | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| GET | `/requests/{request_uuid}/files/{file_uuid}` | DPO every row, Admin rows in scope, Legal PoC every row | `file_uuid` | — |
| POST | `/requests/{request_uuid}/holders` | DPO every row, Admin rows in scope, Legal PoC every row | `responder_contact`, `responder_name` | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/derive` | DPO every row, Admin rows in scope, Legal PoC every row | — | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/accept` | DPO every row, Admin rows in scope, Legal PoC every row | — | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/answer-by` | DPO every row, Admin rows in scope, Legal PoC every row | `reason` | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/confirm` | DPO every row, Admin rows in scope, Legal PoC every row | `responder_contact`, `responder_name`, `responder_user_uuid` | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/contact` | DPO every row, Admin rows in scope, Legal PoC every row | — | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/correct-contact` | DPO every row, Admin rows in scope, Legal PoC every row | `responder_contact`, `responder_name` | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/escalate` | DPO every row, Admin rows in scope, Legal PoC every row | — | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| PUT | `/requests/{request_uuid}/holders/{holder_uuid}/instruction` | DPO every row, Admin rows in scope, Legal PoC every row | `instruction` | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/reassign` | DPO every row, Admin rows in scope, Legal PoC every row | `responder_contact`, `responder_name` | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/remind` | DPO every row, Admin rows in scope, Legal PoC every row | — | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/reopen` | DPO every row, Admin rows in scope, Legal PoC every row | — | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/return` | DPO every row, Admin rows in scope, Legal PoC every row | `evidence` | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/send-back` | DPO every row, Admin rows in scope, Legal PoC every row | `reason` | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| GET | `/requests/{request_uuid}/holders/{holder_uuid}/thread` | DPO every row, Admin rows in scope, Legal PoC every row | — | `accepted_by_name`, `author_name`, `body`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `evidence_hash`, `evidence_name`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/thread` | DPO every row, Admin rows in scope, Legal PoC every row | `body`, `evidence` | `accepted_by_name`, `author_name`, `body`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `evidence_hash`, `evidence_name`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/holders/{holder_uuid}/withdraw` | DPO every row, Admin rows in scope, Legal PoC every row | `reason` | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/intent` | DPO every row, Admin rows in scope, Legal PoC every row | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/public-reports/erase` | DPO every row, Legal PoC every row | — | `reporter_email`, `reporter_erased_at`, `reporter_name` |
| POST | `/requests/{request_uuid}/refuse` | DPO every row, Admin rows in scope, Legal PoC every row | `files`, `reason` | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/respond` | DPO every row, Admin rows in scope, Legal PoC every row | `files`, `response_text` | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/reviewer` | Admin rows in scope | `reviewer_uuid` | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/scope/derive` | DPO every row, Admin rows in scope, Legal PoC every row | — | `decided_by_name`, `disposition`, `other_subjects`, `subject_role` |
| PUT | `/requests/{request_uuid}/scope/{item_uuid}` | DPO every row, Admin rows in scope, Legal PoC every row | — | `decided_by_name`, `disposition`, `other_subjects`, `subject_role` |
| POST | `/requests/{request_uuid}/scope/{item_uuid}/apply` | DPO every row, Admin rows in scope, Legal PoC every row | — | `decided_by_name`, `disposition`, `other_subjects`, `subject_role` |
| POST | `/requests/{request_uuid}/scope/{item_uuid}/execute` | DPO every row, Admin rows in scope, Legal PoC every row | — | `decided_by_name`, `disposition`, `other_subjects`, `subject_role` |
| POST | `/requests/{request_uuid}/tickets` | DPO every row, Admin rows in scope, Legal PoC every row | `instruction` | `accepted_by_name`, `brief`, `confirmed_by_name`, `contact_log`, `evidence`, `instruction`, `responder_contact`, `responder_name`, `responder_user_name`, `responder_user_uuid`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `seen_at`, `sent_back_reason` |
| POST | `/requests/{request_uuid}/transfer` | DPO every row, Admin rows in scope, Legal PoC every row | `reason` | — |
| POST | `/requests/{request_uuid}/transition` | DPO every row, Admin rows in scope, Legal PoC every row | `reason` | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/verification/code` | DPO every row, Admin rows in scope, Legal PoC every row | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/verification/confirm` | DPO every row, Admin rows in scope, Legal PoC every row | `code` | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/verification/fail` | DPO every row, Admin rows in scope, Legal PoC every row | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/verification/manual` | DPO every row, Admin rows in scope, Legal PoC every row | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |
| POST | `/requests/{request_uuid}/withdrawal` | DPO every row, Admin rows in scope, Legal PoC every row | — | `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_project_uuid`, `consent_purposes`, `consent_uuid`, `consent_withdrawn`, `download_expires_at`, `nominee_contact`, `nominee_name`, `refusal_reason`, `remedy_text`, `request_text`, `response_file_hash`, `response_text`, `reviewer_name`, `reviewer_uuid`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid`, `submitted_contact`, `submitted_name`, `trigger_evidence_hash`, `verification_note`, `verified_by_name` |

### Legal holds — `/legal-holds/*`

3 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/legal-holds` | DPO every row, Legal PoC every row | — | `placed_by_name`, `reason`, `released_by_name`, `subject_name`, `subject_uuid` |
| POST | `/legal-holds` | DPO every row, Legal PoC every row | `reason`, `subject_uuid` | `placed_by_name`, `reason`, `released_by_name`, `subject_name`, `subject_uuid` |
| POST | `/legal-holds/{hold_uuid}/release` | DPO every row, Legal PoC every row | — | `placed_by_name`, `reason`, `released_by_name`, `subject_name`, `subject_uuid` |

### Personal data breaches — `/breaches/*`

48 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/breaches` | DPO every row, Legal PoC every row | — | `recorded_by_name`, `reported_to` |
| POST | `/breaches` | DPO every row, Legal PoC every row | `affected_systems`, `countries_involved`, `data_nature`, `discovery`, `entities_involved`, `impact_scale`, `incident_details`, `location_detail`, `origin`, `subject_types`, `third_parties` | `added_by_name`, `affected_systems`, `breach_recorded_by_name`, `caused_by_findings`, `changed_by_name`, `circumstances`, `consequences`, `contact_point`, `content_type`, `countries_involved`, `data_nature`, `determined_by_name`, `discovery`, `entities_involved`, `file_name`, `impact_scale`, `incident_details`, `likely_impact`, `mitigation`, `nature_extent`, `origin`, `protective_steps`, `reason`, `reasoning`, `recorded_by_name`, `remedial_measures`, `reported_to`, `reporter_email`, `reporter_name`, `revised_by_name`, `size_bytes`, `subject_types`, `third_parties` |
| GET | `/breaches/intake` | DPO every row, Legal PoC every row | — | `reporter_email`, `reporter_name` |
| GET | `/breaches/intake/dismissed` | DPO every row, Legal PoC every row | — | `dismissal_reason`, `dismissed_by_name`, `reporter_email`, `reporter_erased_at`, `reporter_name` |
| GET | `/breaches/intake/{report_uuid}` | DPO every row, Legal PoC every row | — | `affected_systems`, `countries_involved`, `data_nature`, `discovery`, `entities_involved`, `impact_scale`, `incident_details`, `origin`, `reporter_email`, `reporter_name`, `subject_types`, `third_parties` |
| POST | `/breaches/intake/{report_uuid}/claim` | DPO every row, Legal PoC every row | — | `added_by_name`, `affected_systems`, `breach_recorded_by_name`, `caused_by_findings`, `changed_by_name`, `circumstances`, `consequences`, `contact_point`, `content_type`, `countries_involved`, `data_nature`, `determined_by_name`, `discovery`, `entities_involved`, `file_name`, `impact_scale`, `incident_details`, `likely_impact`, `mitigation`, `nature_extent`, `origin`, `protective_steps`, `reason`, `reasoning`, `recorded_by_name`, `remedial_measures`, `reported_to`, `reporter_email`, `reporter_name`, `revised_by_name`, `size_bytes`, `subject_types`, `third_parties` |
| POST | `/breaches/intake/{report_uuid}/dismiss` | DPO every row, Legal PoC every row | `reason` | — |
| GET | `/breaches/{breach_uuid}` | DPO every row, Legal PoC every row | — | `added_by_name`, `affected_systems`, `breach_recorded_by_name`, `caused_by_findings`, `changed_by_name`, `circumstances`, `consequences`, `contact_point`, `content_type`, `countries_involved`, `data_nature`, `determined_by_name`, `discovery`, `entities_involved`, `file_name`, `impact_scale`, `incident_details`, `likely_impact`, `mitigation`, `nature_extent`, `origin`, `protective_steps`, `reason`, `reasoning`, `recorded_by_name`, `remedial_measures`, `reported_to`, `reporter_email`, `reporter_name`, `revised_by_name`, `size_bytes`, `subject_types`, `third_parties` |
| GET | `/breaches/{breach_uuid}/affected` | DPO every row, Legal PoC every row | — | `confirmed_by_name`, `evidence`, `full_name`, `has_email`, `has_mobile`, `person_uuid`, `role` |
| POST | `/breaches/{breach_uuid}/affected` | DPO every row, Legal PoC every row | — | `confirmed_by_name`, `evidence`, `full_name`, `has_email`, `has_mobile`, `person_uuid`, `role` |
| GET | `/breaches/{breach_uuid}/affected/contacts` | DPO every row, Legal PoC every row | — | `added_by_name`, `contact_uuid`, `email`, `file_name`, `full_name`, `mobile` |
| POST | `/breaches/{breach_uuid}/affected/preview` | DPO every row, Legal PoC every row | — | `evidence`, `full_name`, `has_email`, `has_mobile`, `person_uuid`, `role` |
| POST | `/breaches/{breach_uuid}/affected/typed` | DPO every row, Legal PoC every row | `mail_ids`, `mobiles` | — |
| POST | `/breaches/{breach_uuid}/affected/typed/check` | DPO every row, Legal PoC every row | `mail_ids`, `mobiles` | — |
| GET | `/breaches/{breach_uuid}/assessments` | DPO every row, Legal PoC every row | — | `caused_by_findings`, `circumstances`, `consequences`, `contact_point`, `likely_impact`, `mitigation`, `nature_extent`, `protective_steps`, `remedial_measures`, `revised_by_name` |
| POST | `/breaches/{breach_uuid}/assessments` | DPO every row, Legal PoC every row | `caused_by_findings`, `circumstances`, `consequences`, `contact_point`, `likely_impact`, `mitigation`, `nature_extent`, `protective_steps`, `remedial_measures` | `added_by_name`, `affected_systems`, `breach_recorded_by_name`, `caused_by_findings`, `changed_by_name`, `circumstances`, `consequences`, `contact_point`, `content_type`, `countries_involved`, `data_nature`, `determined_by_name`, `discovery`, `entities_involved`, `file_name`, `impact_scale`, `incident_details`, `likely_impact`, `mitigation`, `nature_extent`, `origin`, `protective_steps`, `reason`, `reasoning`, `recorded_by_name`, `remedial_measures`, `reported_to`, `reporter_email`, `reporter_name`, `revised_by_name`, `size_bytes`, `subject_types`, `third_parties` |
| POST | `/breaches/{breach_uuid}/attachments` | DPO every row, Legal PoC every row | — | `added_by_name`, `affected_systems`, `breach_recorded_by_name`, `caused_by_findings`, `changed_by_name`, `circumstances`, `consequences`, `contact_point`, `content_type`, `countries_involved`, `data_nature`, `determined_by_name`, `discovery`, `entities_involved`, `file_name`, `impact_scale`, `incident_details`, `likely_impact`, `mitigation`, `nature_extent`, `origin`, `protective_steps`, `reason`, `reasoning`, `recorded_by_name`, `remedial_measures`, `reported_to`, `reporter_email`, `reporter_name`, `revised_by_name`, `size_bytes`, `subject_types`, `third_parties` |
| GET | `/breaches/{breach_uuid}/board/intimation` | DPO every row, Legal PoC every row | — | `document`, `likely_impact`, `nature_extent`, `recorded_by_name`, `reported_to` |
| GET | `/breaches/{breach_uuid}/board/report` | DPO every row, Legal PoC every row | — | `caused_by_findings`, `circumstances`, `consequences`, `contact_point`, `determined_by_name`, `document`, `likely_impact`, `mitigation`, `nature_extent`, `protective_steps`, `reasoning`, `recorded_by_name`, `remedial_measures`, `reported_to`, `revised_by_name` |
| POST | `/breaches/{breach_uuid}/cert-in` | DPO every row, Legal PoC every row | — | `added_by_name`, `affected_systems`, `breach_recorded_by_name`, `caused_by_findings`, `changed_by_name`, `circumstances`, `consequences`, `contact_point`, `content_type`, `countries_involved`, `data_nature`, `determined_by_name`, `discovery`, `entities_involved`, `file_name`, `impact_scale`, `incident_details`, `likely_impact`, `mitigation`, `nature_extent`, `origin`, `protective_steps`, `reason`, `reasoning`, `recorded_by_name`, `remedial_measures`, `reported_to`, `reporter_email`, `reporter_name`, `revised_by_name`, `size_bytes`, `subject_types`, `third_parties` |
| POST | `/breaches/{breach_uuid}/cert-in/not-applicable` | DPO every row, Legal PoC every row | `reason` | `added_by_name`, `affected_systems`, `breach_recorded_by_name`, `caused_by_findings`, `changed_by_name`, `circumstances`, `consequences`, `contact_point`, `content_type`, `countries_involved`, `data_nature`, `determined_by_name`, `discovery`, `entities_involved`, `file_name`, `impact_scale`, `incident_details`, `likely_impact`, `mitigation`, `nature_extent`, `origin`, `protective_steps`, `reason`, `reasoning`, `recorded_by_name`, `remedial_measures`, `reported_to`, `reporter_email`, `reporter_name`, `revised_by_name`, `size_bytes`, `subject_types`, `third_parties` |
| POST | `/breaches/{breach_uuid}/determinations` | DPO every row, Legal PoC every row | `reasoning` | `added_by_name`, `affected_systems`, `breach_recorded_by_name`, `caused_by_findings`, `changed_by_name`, `circumstances`, `consequences`, `contact_point`, `content_type`, `countries_involved`, `data_nature`, `determined_by_name`, `discovery`, `entities_involved`, `file_name`, `impact_scale`, `incident_details`, `likely_impact`, `mitigation`, `nature_extent`, `origin`, `protective_steps`, `reason`, `reasoning`, `recorded_by_name`, `remedial_measures`, `reported_to`, `reporter_email`, `reporter_name`, `revised_by_name`, `size_bytes`, `subject_types`, `third_parties` |
| GET | `/breaches/{breach_uuid}/notices` | DPO every row, Legal PoC every row | — | `approved_by_name`, `consequences`, `contact`, `contact_uuid`, `created_by_name`, `full_name`, `person_uuid`, `protective_steps` |
| POST | `/breaches/{breach_uuid}/notices` | DPO every row, Legal PoC every row | `consequences`, `contact`, `protective_steps` | `approved_by_name`, `consequences`, `contact`, `contact_uuid`, `created_by_name`, `full_name`, `person_uuid`, `protective_steps` |
| POST | `/breaches/{breach_uuid}/notices/send` | DPO every row, Legal PoC every row | — | `approved_by_name`, `consequences`, `contact`, `contact_uuid`, `created_by_name`, `full_name`, `person_uuid`, `protective_steps` |
| PUT | `/breaches/{breach_uuid}/notices/{notice_uuid}` | DPO every row, Legal PoC every row | `consequences`, `contact`, `protective_steps` | `approved_by_name`, `consequences`, `contact`, `contact_uuid`, `created_by_name`, `full_name`, `person_uuid`, `protective_steps` |
| POST | `/breaches/{breach_uuid}/notices/{notice_uuid}/approve` | DPO every row, Legal PoC every row | — | `approved_by_name`, `consequences`, `contact`, `contact_uuid`, `created_by_name`, `full_name`, `person_uuid`, `protective_steps` |
| POST | `/breaches/{breach_uuid}/obligations/board_report/extension` | DPO every row, Legal PoC every row | — | `added_by_name`, `affected_systems`, `breach_recorded_by_name`, `caused_by_findings`, `changed_by_name`, `circumstances`, `consequences`, `contact_point`, `content_type`, `countries_involved`, `data_nature`, `determined_by_name`, `discovery`, `entities_involved`, `file_name`, `impact_scale`, `incident_details`, `likely_impact`, `mitigation`, `nature_extent`, `origin`, `protective_steps`, `reason`, `reasoning`, `recorded_by_name`, `remedial_measures`, `reported_to`, `reporter_email`, `reporter_name`, `revised_by_name`, `size_bytes`, `subject_types`, `third_parties` |
| GET | `/breaches/{breach_uuid}/org-board/brief` | DPO every row, Legal PoC every row | — | `document` |
| GET | `/breaches/{breach_uuid}/reports` | DPO every row, Legal PoC every row | — | `created_by_name`, `evidence`, `filed_by_name`, `finalised_by_name` |
| POST | `/breaches/{breach_uuid}/reports` | DPO every row, Legal PoC every row | — | `created_by_name`, `evidence`, `filed_by_name`, `finalised_by_name` |
| GET | `/breaches/{breach_uuid}/reports/recipients` | DPO every row, Legal PoC every row | — | `email`, `full_name` |
| PUT | `/breaches/{breach_uuid}/reports/{report_uuid}` | DPO every row, Legal PoC every row | — | `created_by_name`, `evidence`, `filed_by_name`, `finalised_by_name` |
| GET | `/breaches/{breach_uuid}/reports/{report_uuid}/email` | DPO every row, Legal PoC every row | — | `body` |
| POST | `/breaches/{breach_uuid}/reports/{report_uuid}/evidence` | DPO every row, Legal PoC every row | — | `created_by_name`, `evidence`, `filed_by_name`, `finalised_by_name` |
| POST | `/breaches/{breach_uuid}/reports/{report_uuid}/file` | DPO every row, Legal PoC every row | — | `created_by_name`, `evidence`, `filed_by_name`, `finalised_by_name` |
| POST | `/breaches/{breach_uuid}/reports/{report_uuid}/finalise` | DPO every row, Legal PoC every row | `email`, `full_name` | `created_by_name`, `evidence`, `filed_by_name`, `finalised_by_name` |
| POST | `/breaches/{breach_uuid}/reports/{report_uuid}/resend` | DPO every row, Legal PoC every row | — | `created_by_name`, `evidence`, `filed_by_name`, `finalised_by_name` |
| GET | `/breaches/{breach_uuid}/tickets` | DPO every row, Legal PoC every row | — | `actor_name`, `added_by_name`, `assigned_by_name`, `holder_name`, `reason` |
| POST | `/breaches/{breach_uuid}/tickets` | DPO every row, Legal PoC every row | `email`, `full_name`, `instruction`, `mobile`, `user_uuid` | `actor_name`, `added_by_name`, `assigned_by_name`, `author_name`, `body`, `evidence_hash`, `evidence_name`, `holder_name`, `instruction`, `reason` |
| GET | `/breaches/{breach_uuid}/tickets/{ticket_uuid}` | DPO every row, Legal PoC every row | — | `actor_name`, `added_by_name`, `assigned_by_name`, `author_name`, `body`, `evidence_hash`, `evidence_name`, `holder_name`, `instruction`, `reason` |
| POST | `/breaches/{breach_uuid}/tickets/{ticket_uuid}/close` | DPO every row, Legal PoC every row | — | `actor_name`, `added_by_name`, `assigned_by_name`, `author_name`, `body`, `evidence_hash`, `evidence_name`, `holder_name`, `instruction`, `reason` |
| POST | `/breaches/{breach_uuid}/tickets/{ticket_uuid}/messages` | DPO every row, Legal PoC every row | `body`, `evidence` | `actor_name`, `added_by_name`, `assigned_by_name`, `author_name`, `body`, `evidence_hash`, `evidence_name`, `holder_name`, `instruction`, `reason` |
| POST | `/breaches/{breach_uuid}/tickets/{ticket_uuid}/reopen` | DPO every row, Legal PoC every row | `reason` | `actor_name`, `added_by_name`, `assigned_by_name`, `author_name`, `body`, `evidence_hash`, `evidence_name`, `holder_name`, `instruction`, `reason` |
| POST | `/breaches/{breach_uuid}/tickets/{ticket_uuid}/resolve-by` | DPO every row, Legal PoC every row | `reason` | `actor_name`, `added_by_name`, `assigned_by_name`, `author_name`, `body`, `evidence_hash`, `evidence_name`, `holder_name`, `instruction`, `reason` |
| POST | `/breaches/{breach_uuid}/tickets/{ticket_uuid}/send-back` | DPO every row, Legal PoC every row | `reason` | `actor_name`, `added_by_name`, `assigned_by_name`, `author_name`, `body`, `evidence_hash`, `evidence_name`, `holder_name`, `instruction`, `reason` |
| POST | `/breaches/{breach_uuid}/tickets/{ticket_uuid}/withdraw` | DPO every row, Legal PoC every row | `reason` | `actor_name`, `added_by_name`, `assigned_by_name`, `author_name`, `body`, `evidence_hash`, `evidence_name`, `holder_name`, `instruction`, `reason` |
| POST | `/breaches/{breach_uuid}/transition` | DPO every row, Legal PoC every row | `reason` | `added_by_name`, `affected_systems`, `breach_recorded_by_name`, `caused_by_findings`, `changed_by_name`, `circumstances`, `consequences`, `contact_point`, `content_type`, `countries_involved`, `data_nature`, `determined_by_name`, `discovery`, `entities_involved`, `file_name`, `impact_scale`, `incident_details`, `likely_impact`, `mitigation`, `nature_extent`, `origin`, `protective_steps`, `reason`, `reasoning`, `recorded_by_name`, `remedial_measures`, `reported_to`, `reporter_email`, `reporter_name`, `revised_by_name`, `size_bytes`, `subject_types`, `third_parties` |

### Breach tickets a holder answers — `/breach-tickets/*`

5 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/breach-tickets` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Temporary holder own rows, Legal PoC own rows, HR PoC own rows | — | `instruction` |
| GET | `/breach-tickets/{ticket_uuid}` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Temporary holder own rows, Legal PoC own rows, HR PoC own rows | — | `author_name`, `body`, `evidence_hash`, `evidence_name`, `instruction` |
| POST | `/breach-tickets/{ticket_uuid}/messages` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Temporary holder own rows, Legal PoC own rows, HR PoC own rows | `body`, `evidence` | `author_name`, `body`, `evidence_hash`, `evidence_name`, `instruction` |
| POST | `/breach-tickets/{ticket_uuid}/resolve-by` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Temporary holder own rows, Legal PoC own rows, HR PoC own rows | `reason` | `author_name`, `body`, `evidence_hash`, `evidence_name`, `instruction` |
| POST | `/breach-tickets/{ticket_uuid}/return` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Temporary holder own rows, Legal PoC own rows, HR PoC own rows | `evidence` | `author_name`, `body`, `evidence_hash`, `evidence_name`, `instruction` |

### How the office hears of a breach — `/breach-settings/*`

5 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/breach-settings` | DPO every row, Admin every row, Legal PoC every row | — | `added_by_name`, `email`, `full_name`, `mandatory_changed_by_name`, `role` |
| POST | `/breach-settings/board-recipients` | DPO every row, Admin every row, Legal PoC every row | `email`, `full_name` | `added_by_name`, `email`, `full_name`, `mandatory_changed_by_name`, `role` |
| DELETE | `/breach-settings/board-recipients/{recipient_uuid}` | DPO every row, Admin every row, Legal PoC every row | — | `added_by_name`, `email`, `full_name`, `mandatory_changed_by_name`, `role` |
| PUT | `/breach-settings/board-recipients/{recipient_uuid}/mandatory` | DPO every row, Admin every row, Legal PoC every row | — | `added_by_name`, `email`, `full_name`, `mandatory_changed_by_name`, `role` |
| PUT | `/breach-settings/intake-roles` | DPO every row, Admin every row, Legal PoC every row | — | `added_by_name`, `email`, `full_name`, `mandatory_changed_by_name`, `role` |

### Reporting an incident with no account — `/incident-reports/*`

2 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| POST | `/incident-reports` | **public** — the request carries its own credential (password, link token, one-time code) | `affected_systems`, `code`, `countries_involved`, `data_nature`, `discovery`, `email`, `entities_involved`, `impact_scale`, `incident_details`, `origin`, `subject_types`, `third_parties` | — |
| POST | `/incident-reports/code` | **public** — the request carries its own credential (password, link token, one-time code) | `email` | — |

### Cross-border transfers — `/restricted-countries/*`

3 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/restricted-countries` | DPO every row, Admin every row | — | `lifted_by_name`, `listed_by_name` |
| POST | `/restricted-countries` | DPO every row | — | `lifted_by_name`, `listed_by_name` |
| POST | `/restricted-countries/{country_uuid}/lift` | DPO every row | — | `lifted_by_name`, `listed_by_name` |

### Tickets a holder answers — `/tickets/*`

5 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/tickets` | any signed-in session, own record | — | `brief`, `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `instruction`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `sent_back_reason`, `subject_name` |
| GET | `/tickets/{holder_uuid}` | any signed-in session, own record | — | `author_name`, `body`, `brief`, `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `evidence_hash`, `evidence_name`, `instruction`, `other_subjects`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `sent_back_reason`, `subject_name` |
| POST | `/tickets/{holder_uuid}/answer-by` | any signed-in session, own record | `reason` | `brief`, `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `instruction`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `sent_back_reason`, `subject_name` |
| POST | `/tickets/{holder_uuid}/messages` | any signed-in session, own record | `body`, `evidence` | `author_name`, `body`, `brief`, `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `evidence_hash`, `evidence_name`, `instruction`, `other_subjects`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `sent_back_reason`, `subject_name` |
| POST | `/tickets/{holder_uuid}/return` | any signed-in session, own record | `evidence` | `brief`, `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `instruction`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `sent_back_reason`, `subject_name` |

### Consents and links, the office's side

10 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/consents` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `action_type`, `affirmative_action_at`, `consent_no`, `consent_status`, `consent_uuid`, `granted_count`, `is_withdrawal`, `person_no`, `refused_count`, `served_at`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid` |
| GET | `/consents/{consent_uuid}` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | `consent_uuid` | `action_type`, `affirmative_action_at`, `consent_no`, `consent_uuid`, `is_withdrawal`, `person_no`, `served_at`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid` |
| GET | `/consents/{consent_uuid}/assets` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | `consent_uuid` | `disposition`, `has_unmapped_subjects`, `storage_ref`, `subject_role` |
| GET | `/consents/{consent_uuid}/grants` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | `consent_uuid` | `granted` |
| GET | `/consents/{consent_uuid}/record` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, Legal PoC every row, HR PoC rows in scope | `consent_uuid` | — |
| GET | `/links` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, Legal PoC every row, HR PoC rows in scope | — | `registrations`, `url_path` |
| GET | `/links/{link_uuid}` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, Legal PoC every row, HR PoC rows in scope | — | `url_path` |
| GET | `/links/{link_uuid}/stats` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, Legal PoC every row, HR PoC rows in scope | — | `consents`, `registrations`, `withdrawals` |
| GET | `/projects/{project_uuid}/consents` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `action_type`, `affirmative_action_at`, `consent_no`, `consent_status`, `consent_uuid`, `granted_count`, `is_withdrawal`, `person_no`, `refused_count`, `served_at`, `subject_email`, `subject_mobile`, `subject_name`, `subject_uuid` |
| GET | `/projects/{project_uuid}/links` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, Legal PoC every row, HR PoC rows in scope | — | `url_path` |

### Exports, imports, collections and assets

11 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/collections` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows | — | `mapped_asset_count` |
| GET | `/collections/{collection_uuid}` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows | — | `mapped_asset_count` |
| GET | `/collections/{collection_uuid}/assets` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows | — | `bystander_count`, `has_unmapped_subjects`, `storage_ref`, `subject_count` |
| GET | `/exports` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, Legal PoC every row, HR PoC rows in scope | — | `exported_by_name` |
| GET | `/exports/{export_uuid}` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, Legal PoC every row, HR PoC rows in scope | — | `exported_by_name` |
| POST | `/imports` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope | `manifest` | — |
| POST | `/imports/validate` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope | `manifest` | — |
| GET | `/imports/{batch_uuid}` | any signed-in session, conditionally | — | `file_name`, `imported_by_name`, `imported_by_uuid` |
| GET | `/projects/{project_uuid}/exports` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, Legal PoC every row, HR PoC rows in scope | — | `exported_by_name` |
| POST | `/projects/{project_uuid}/exports` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, Legal PoC every row, HR PoC rows in scope | — | `exported_by_name` |
| POST | `/projects/{project_uuid}/exports/dct-consented-list` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, Legal PoC every row, HR PoC rows in scope | — | `exported_by_name` |

### The staff register — `/users/*`

16 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/users` | DPO every row, Admin every row, Legal PoC every row | `person_type`, `role` | `email`, `full_name`, `mobile`, `organization_id`, `person_no`, `person_type`, `role`, `username` |
| POST | `/users` | Admin every row | `email`, `full_name`, `mobile`, `organization_id`, `person_type`, `role`, `username` | `email`, `full_name`, `mobile`, `organization_id`, `person_no`, `person_type`, `role`, `username` |
| GET | `/users/collection-owners` | DPO every row, Admin every row, DCO every row, DCO Admin every row, RCO every row, R&D every row | — | `email`, `full_name`, `role` |
| GET | `/users/hr-pocs` | Admin every row, Legal PoC every row | — | `email`, `full_name` |
| GET | `/users/staff` | DPO every row, Admin every row, Legal PoC every row | `role` | `email`, `full_name`, `role` |
| GET | `/users/{user_uuid}` | DPO every row, Admin every row, Legal PoC every row | `user_uuid` | `email`, `full_name`, `mobile`, `organization_id`, `person_no`, `person_type`, `role`, `username` |
| PATCH | `/users/{user_uuid}` | Admin every row | `full_name`, `mobile`, `organization_id`, `user_uuid` | `email`, `full_name`, `mobile`, `organization_id`, `person_no`, `person_type`, `role`, `username` |
| PUT | `/users/{user_uuid}/categories` | Admin every row | `user_uuid` | — |
| POST | `/users/{user_uuid}/deactivate` | Admin every row | `user_uuid` | — |
| POST | `/users/{user_uuid}/invite` | Admin every row | `user_uuid` | — |
| POST | `/users/{user_uuid}/mfa/reset` | Admin every row | `user_uuid` | — |
| GET | `/users/{user_uuid}/person-type-history` | DPO every row, Admin every row, Legal PoC every row | `user_uuid` | `changed_by_name`, `changed_by_uuid`, `from_type`, `reason`, `to_type` |
| PUT | `/users/{user_uuid}/processors` | Admin every row | `user_uuid` | — |
| POST | `/users/{user_uuid}/reactivate` | Admin every row | `user_uuid` | — |
| POST | `/users/{user_uuid}/role` | Admin every row | `reason`, `role`, `user_uuid` | — |
| DELETE | `/users/{user_uuid}/sessions` | Admin every row | `user_uuid` | — |

### Delegation — `/delegations/*`

5 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/delegations` | DPO every row, Admin every row | — | `delegate_email`, `delegate_name`, `delegate_role`, `delegate_uuid`, `delegator_email`, `delegator_name`, `delegator_role`, `delegator_uuid`, `reason` |
| POST | `/delegations` | DPO conditional, Admin conditional, DCO conditional | `delegate_user_uuid`, `delegator_user_uuid`, `reason` | — |
| GET | `/delegations/candidates` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows | — | `email`, `full_name` |
| GET | `/delegations/held` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Principal own rows, Temporary holder own rows | — | `delegate_email`, `delegate_name`, `delegate_role`, `delegate_uuid`, `delegator_email`, `delegator_name`, `delegator_role`, `delegator_uuid`, `reason` |
| GET | `/delegations/mine` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Principal own rows, Temporary holder own rows | — | `delegate_email`, `delegate_name`, `delegate_role`, `delegate_uuid`, `delegator_email`, `delegator_name`, `delegator_role`, `delegator_uuid`, `reason` |

### Projects, approvals and sites

10 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/approvals` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `proof_file_hash`, `uploaded_by_name`, `uploaded_by_uuid` |
| GET | `/projects` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `created_by_name`, `dco_name` |
| POST | `/projects` | R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `created_by_name`, `dco_name` |
| GET | `/projects/{project_uuid}` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `created_by_name`, `dco_name` |
| PUT | `/projects/{project_uuid}` | R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `created_by_name`, `dco_name` |
| POST | `/projects/{project_uuid}/approvals` | R&D own rows, Legal PoC every row, HR PoC rows in scope | `proof` | — |
| POST | `/projects/{project_uuid}/close` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, Legal PoC every row, HR PoC rows in scope | `reason` | — |
| POST | `/projects/{project_uuid}/processors/{processor_uuid}/decision` | DPO every row, Legal PoC every row, HR PoC rows in scope | `reason` | — |
| POST | `/projects/{project_uuid}/transition` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | `reason` | — |
| PUT | `/sites/{site_uuid}/owner` | DPO every row, DCO Admin rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | `owner_user_uuid` | — |

### Notices

30 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/notice-templates` | DPO every row, Legal PoC every row | — | `created_by_name`, `dpo_contact` |
| POST | `/notice-templates` | DPO every row, Legal PoC every row | `dpo_contact` | `created_by_name`, `dpo_contact`, `updated_by_name` |
| GET | `/notice-templates/by-code/{template_code}` | DPO every row, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `created_by_name`, `dpo_contact`, `updated_by_name` |
| GET | `/notice-templates/{template_uuid}` | DPO every row, Legal PoC every row | — | `created_by_name`, `dpo_contact`, `updated_by_name` |
| PUT | `/notice-templates/{template_uuid}` | DPO every row, Legal PoC every row | `dpo_contact` | `created_by_name`, `dpo_contact`, `updated_by_name` |
| DELETE | `/notice-templates/{template_uuid}/languages/{code}` | DPO every row, Legal PoC every row | — | `created_by_name`, `dpo_contact`, `updated_by_name` |
| PUT | `/notice-templates/{template_uuid}/languages/{code}` | DPO every row, Legal PoC every row | — | `created_by_name`, `dpo_contact`, `updated_by_name` |
| POST | `/notice-templates/{template_uuid}/purposes` | DPO every row, Legal PoC every row | — | `created_by_name`, `dpo_contact`, `updated_by_name` |
| DELETE | `/notice-templates/{template_uuid}/purposes/{purpose_uuid}` | DPO every row, Legal PoC every row | — | `created_by_name`, `dpo_contact`, `updated_by_name` |
| POST | `/notice-templates/{template_uuid}/status` | DPO every row, Legal PoC every row | — | `created_by_name`, `dpo_contact`, `updated_by_name` |
| GET | `/notice-templates/{template_uuid}/versions` | DPO every row, Legal PoC every row | — | `approved_by_name`, `created_by_name`, `dpo_contact` |
| POST | `/notice-templates/{template_uuid}/versions` | DPO every row, Legal PoC every row | — | `approved_by_name`, `created_by_name`, `dpo_contact`, `updated_by_name` |
| GET | `/notice-templates/{template_uuid}/versions/{number}` | DPO every row, Legal PoC every row | — | `approved_by_name`, `created_by_name`, `dpo_contact`, `updated_by_name` |
| PATCH | `/notice-templates/{template_uuid}/versions/{number}` | DPO every row, Legal PoC every row | `dpo_contact` | `approved_by_name`, `created_by_name`, `dpo_contact`, `updated_by_name` |
| POST | `/notice-templates/{template_uuid}/versions/{number}/approve` | DPO every row, Legal PoC every row | — | `approved_by_name`, `created_by_name`, `dpo_contact`, `updated_by_name` |
| DELETE | `/notice-templates/{template_uuid}/versions/{number}/languages/{code}` | DPO every row, Legal PoC every row | — | `approved_by_name`, `created_by_name`, `dpo_contact`, `updated_by_name` |
| PUT | `/notice-templates/{template_uuid}/versions/{number}/languages/{code}` | DPO every row, Legal PoC every row | — | `approved_by_name`, `created_by_name`, `dpo_contact`, `updated_by_name` |
| PUT | `/notice-templates/{template_uuid}/versions/{number}/purposes` | DPO every row, Legal PoC every row | — | `approved_by_name`, `created_by_name`, `dpo_contact`, `updated_by_name` |
| POST | `/notice-templates/{template_uuid}/versions/{number}/status` | DPO every row, Legal PoC every row | — | `approved_by_name`, `created_by_name`, `dpo_contact`, `updated_by_name` |
| GET | `/notices/{notice_uuid}` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `dpo_contact` |
| PUT | `/notices/{notice_uuid}` | DPO every row | `dpo_contact` | `dpo_contact` |
| POST | `/notices/{notice_uuid}/publish` | DPO every row, Legal PoC every row, HR PoC rows in scope | — | `dpo_contact` |
| GET | `/notices/{notice_uuid}/purposes` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `overridden_by_name` |
| GET | `/notices/{notice_uuid}/versions` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `dpo_contact` |
| GET | `/projects/{project_uuid}/notices` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `dpo_contact` |
| POST | `/projects/{project_uuid}/notices` | DPO every row | `dpo_contact` | `dpo_contact` |
| POST | `/projects/{project_uuid}/notices/copy` | DPO every row, R&D own rows | — | `dpo_contact` |
| POST | `/projects/{project_uuid}/notices/from-template` | DPO every row, R&D own rows | — | `dpo_contact` |
| POST | `/projects/{project_uuid}/notices/import` | DPO every row, R&D own rows | `document` | `dpo_contact` |
| POST | `/projects/{project_uuid}/notices/import/validate` | DPO every row, R&D own rows | `document` | — |

### Purposes, processors and sources

9 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/processors/import/template` | Admin every row | `sample` | — |
| GET | `/processors/{processor_uuid}/respondents` | DPO every row, Admin every row, DCO every row, DCO Admin every row, RCO every row, R&D every row | — | `contact`, `user_role`, `user_uuid` |
| POST | `/processors/{processor_uuid}/respondents` | DPO every row, Admin every row | `contact`, `user_uuid` | `contact`, `user_role`, `user_uuid` |
| GET | `/sources` | DPO every row, Admin every row, DCO rows in scope, DCO Admin every row, RCO rows in scope, R&D every row | — | `owner_name`, `owner_role`, `owner_user_uuid` |
| POST | `/sources` | DPO every row, Admin every row, DCO rows in scope, DCO Admin every row, RCO rows in scope | — | `owner_name`, `owner_role`, `owner_user_uuid` |
| GET | `/sources/import/template` | Admin every row | `sample` | — |
| GET | `/sources/{source_uuid}` | DPO every row, Admin every row, DCO rows in scope, DCO Admin every row, RCO rows in scope, R&D every row | — | `owner_name`, `owner_role`, `owner_user_uuid` |
| PUT | `/sources/{source_uuid}` | DPO every row, Admin every row, DCO rows in scope, DCO Admin every row, RCO rows in scope | — | `owner_name`, `owner_role`, `owner_user_uuid` |
| PUT | `/sources/{source_uuid}/owner` | DPO every row, Admin every row, DCO rows in scope, DCO Admin every row, RCO rows in scope | `owner_user_uuid` | — |

### The Legal office's categories — `/hr/categories/*`

7 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/hr/activities` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `created_by_name` |
| POST | `/hr/activities` | HR PoC rows in scope | — | `url_path` |
| GET | `/hr/activities/{activity_uuid}` | DPO every row, DCO rows in scope, DCO Admin rows in scope, RCO rows in scope, R&D own rows, Legal PoC every row, HR PoC rows in scope | — | `created_by_name`, `url_path` |
| POST | `/hr/activities/{activity_uuid}/close` | Legal PoC every row, HR PoC rows in scope | `reason` | — |
| GET | `/hr/categories/{category_uuid}` | Admin every row, Legal PoC every row, HR PoC rows in scope | — | `email`, `full_name`, `respondent_email`, `respondent_name` |
| GET | `/hr/categories/{category_uuid}/processors` | Admin every row, Legal PoC every row, HR PoC rows in scope | — | `respondent_email`, `respondent_name` |
| PUT | `/hr/categories/{category_uuid}/processors` | Legal PoC every row | — | `respondent_email`, `respondent_name` |

### Message templates — `/messages/*`

6 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/messages` | DPO every row, Admin every row | — | `body`, `email`, `sample`, `updated_by_name` |
| GET | `/messages/{key}` | DPO every row, Admin every row | — | `body`, `email`, `sample`, `updated_by_name` |
| PUT | `/messages/{key}/copies` | DPO every row, Admin every row | `addresses` | `body`, `email`, `sample`, `updated_by_name` |
| DELETE | `/messages/{key}/{channel}` | DPO every row, Admin every row | — | `body`, `email`, `sample`, `updated_by_name` |
| PUT | `/messages/{key}/{channel}` | DPO every row, Admin every row | `body` | `body`, `email`, `sample`, `updated_by_name` |
| POST | `/messages/{key}/{channel}/preview` | DPO every row, Admin every row | `body` | `body` |

### The audit trail — `/audit/*`

5 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/audit` | DPO every row, Admin every row, Legal PoC every row | `actor_role` | `actor_name`, `actor_role`, `actor_uuid`, `reason`, `subject_name`, `subject_uuid` |
| GET | `/audit/export.csv` | DPO every row, Admin every row, Legal PoC every row | `actor_role` | — |
| GET | `/audit/lookup` | DPO every row, Admin every row, Legal PoC every row | — | `hint` |
| GET | `/audit/summary` | DPO every row, Admin every row, Legal PoC every row | `actor_role` | — |
| GET | `/audit/{log_uuid}` | DPO every row, Admin every row, Legal PoC every row | — | `actor_name`, `actor_role`, `actor_uuid`, `reason`, `subject_name`, `subject_uuid` |

### Dashboard

1 operation carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/dashboard` | DPO conditional, Admin conditional, DCO conditional, DCO Admin conditional, RCO conditional, R&D conditional, Principal conditional, Temporary holder conditional | — | `reported_to`, `role` |

### Breach_tickets

1 operation carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| POST | `/breach-tickets/{ticket_uuid}/colleagues` | DPO own rows, Admin own rows, DCO own rows, DCO Admin own rows, RCO own rows, R&D own rows, Temporary holder own rows, Legal PoC own rows, HR PoC own rows | `email`, `full_name`, `mobile` | `author_name`, `body`, `evidence_hash`, `evidence_name`, `instruction` |

### DataVault: the connection, and what it holds of a request's person

7 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/datavault-connection` | Admin every row | — | `updated_by_name` |
| PUT | `/datavault-connection` | Admin every row | — | `updated_by_name` |
| GET | `/requests/{request_uuid}/datavault` | DPO every row, Admin rows in scope, Legal PoC every row | — | `asked_by_name`, `consent_no`, `consent_uuid` |
| POST | `/requests/{request_uuid}/datavault/check` | DPO every row, Admin rows in scope, Legal PoC every row | — | `asked_by_name`, `consent_no`, `consent_uuid` |
| POST | `/requests/{request_uuid}/datavault/erase` | DPO every row, Admin rows in scope, Legal PoC every row | — | `asked_by_name`, `consent_no`, `consent_uuid` |
| POST | `/requests/{request_uuid}/datavault/erase/status` | DPO every row, Admin rows in scope, Legal PoC every row | — | `asked_by_name`, `consent_no`, `consent_uuid` |
| GET | `/tickets/{holder_uuid}/datavault` | any signed-in session, own record | — | `consent_no`, `consent_uuid` |

### Portal address: the address links to the portal start with

2 operations carry personal data: the name of the administrator who last set it.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/portal-address` | Admin every row | — | `updated_by_name` |
| PUT | `/portal-address` | Admin every row | — | `updated_by_name` |

### Public_information

9 operations carry personal data.

| Method | Endpoint | Who may call it | Personal data in | Personal data out |
|---|---|---|---|---|
| GET | `/holder-tickets/{token}` | **public** — the request carries its own credential (password, link token, one-time code) | `token` | — |
| POST | `/holder-tickets/{token}/answer` | **public** — the request carries its own credential (password, link token, one-time code) | `evidence`, `token` | `author_name`, `body`, `brief`, `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `evidence_hash`, `evidence_name`, `instruction`, `other_subjects`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `sent_back_reason`, `subject_name` |
| POST | `/holder-tickets/{token}/answer-by` | **public** — the request carries its own credential (password, link token, one-time code) | `reason`, `token` | `author_name`, `body`, `brief`, `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `evidence_hash`, `evidence_name`, `instruction`, `other_subjects`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `sent_back_reason`, `subject_name` |
| POST | `/holder-tickets/{token}/code` | **public** — the request carries its own credential (password, link token, one-time code) | `token` | — |
| POST | `/holder-tickets/{token}/messages` | **public** — the request carries its own credential (password, link token, one-time code) | `body`, `evidence`, `token` | `author_name`, `body`, `brief`, `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `evidence_hash`, `evidence_name`, `instruction`, `other_subjects`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `sent_back_reason`, `subject_name` |
| GET | `/holder-tickets/{token}/messages/{message_uuid}/evidence` | **public** — the request carries its own credential (password, link token, one-time code) | `token` | — |
| POST | `/holder-tickets/{token}/sign-out` | **public** — the request carries its own credential (password, link token, one-time code) | `token` | — |
| GET | `/holder-tickets/{token}/ticket` | **public** — the request carries its own credential (password, link token, one-time code) | `token` | `author_name`, `body`, `brief`, `consent_at`, `consent_notice_code`, `consent_notice_version`, `consent_project`, `consent_purposes`, `consent_uuid`, `evidence_hash`, `evidence_name`, `instruction`, `other_subjects`, `return_evidence_hash`, `return_evidence_name`, `return_summary`, `sent_back_reason`, `subject_name` |
| POST | `/holder-tickets/{token}/verify` | **public** — the request carries its own credential (password, link token, one-time code) | `code`, `token` | — |

<!-- 296 of 408 operations carry personal data; 35 of them need no session. -->

## The public surface

35 of the operations that carry personal data answer without a session. They
are the ones worth re-reading after any change, because everything else is
behind an authenticated role. The rows below group sibling endpoints that take
the same token and are protected the same way.

| Endpoint | Anonymous? | What it takes | What stops it being an oracle |
|---|---|---|---|
| `POST /auth/register` | Yes | `full_name`, `email`, `mobile`, `adult_confirmed` | Rate-limited per contact, five an hour; the account is `pending` until a code to every contact given comes back. A sign-up without the over-18 confirmation is refused before the contact is looked up, the same 422 `adult_confirmation_required` whoever holds the contact, with nothing sent or written (7bdb710, 0078). A data principal's sign-up never finished answers 202, as a new contact does, and its codes are sent again, to the contacts it was first given; **a contact already on any other account is refused with 409 `contact_taken`, naming the field**, a product decision that trades this oracle for a form a person can correct ([03-security.md](../backend/03-security.md#data-principal-sign-in)); since 7bdb710 that includes a member of staff's or a breach holder's account still `pending` its first password, which is sent nothing. The route still tells an unfinished sign-up from a new mobile: the email is looked up only when the mobile matches nobody, so with an email already on another account an unfinished sign-up's mobile answers 202 where a new mobile answers 409 on `email`; and since a resumed sign-up's codes go to the contacts it was first given, an email typed now gets a code when the mobile is new and none when it is an unfinished sign-up begun without that email, which also means an email added on resuming a sign-up begun with a mobile alone is neither stored nor sent a code (open, [breaches.md](breaches.md#open-questions)) |
| `POST /auth/register/verify` | Carries codes | `mobile`, `email_code`, `mobile_code` | Five attempts, ten minutes; every code waiting is checked without being spent, and all are discarded once all have passed, so it is not one atomic check-and-consume: two finishes at once with the right pair can both open a session, on the same account; every refusal is the unknown mobile's 400 `otp_invalid`, on `mobile_code` (bd6cef1): a wrong code, one of the wrong length and a spent budget, for either contact, a code left out for a contact still waiting, and an account with nothing left to answer, where until 2026-11-08 the mobile alone opened a session on it. Only the limit of 30 failures in fifteen minutes per address answers 429 |
| `POST /auth/login` | Carries the password | `login`, `password` | Five failures locks the account for 30 minutes; the reply does not distinguish a wrong password from an unknown login |
| `POST /auth/otp/request` | Yes | `contact` | A contact no account carries is answered `404 account_not_found` (2026-11-16, ADR 0040), so the portal can send the person to register; the limit per contact is counted first. Until then the reply was the same sentence either way |
| `POST /auth/otp/verify` | Carries the code | `contact`, `code` | Ten minutes, five attempts, one atomic check-and-consume; the code answers only to the contact it was sent to, and another contact of the same account, a code of the wrong length and a spent budget are refused as a wrong code and an unknown contact are, 400 `otp_invalid` (2026-11-08); only the limit of 30 failures in fifteen minutes per address answers 429; a verified code mints a `data_subject` session **whatever role the account holds** |
| `POST /auth/password/reset/request` | Yes | `email` | Neutral reply, rate-limited |
| `POST /auth/password/reset/confirm` | Carries the code | `email`, `code`, `new_password` | Single-use code; a wrong code, one of the wrong length and a spent budget answer as an unknown email does, 400 `otp_invalid` (2026-11-08), and only the limit of 30 failures in fifteen minutes per address answers 429 |
| `GET /c/{token}` | Link token | the token | Returns the project, the site and the languages available, and **no personal data**; an invalid link renders no notice content. The response sets `Referrer-Policy: no-referrer`, so the token cannot leak through a referer header, and it is rate-limited per address |
| `GET /c/{token}/notice` | Link token | the token | Returns the notice text; `note` is projected out, because it is an instruction to the collector |
| `POST /c/{token}/otp` | Link token | `contact` | The token is presented, never stored in the clear; the reply is neutral |
| `POST /c/{token}/otp/verify` | Link token + code | `contact`, `code` | Signs in an **existing** data principal; it does not create one. A wrong code, one of the wrong length and a spent budget are one 400 `otp_invalid`, never 429 (2026-11-08) |
| `POST /c/{token}/register` | Link token | `full_name`, `email`, `mobile`, `adult_confirmed`, `organization_id`, `person_type` | Creates the account the link will then authenticate; without the over-18 confirmation it creates nothing and spends no use of the link (0078) |
| `POST /c/{token}/consent` | Link token, and a session it minted | `grants`, `action_type`, `served_at` | `served_at` in the body is **ignored**: the moment comes from the server's own record of showing her the notice |
| `POST /rights/requests` | Carries a verification code | `contact`, `request_text` | Rate-limited; verification happens before anything is answered |
| `POST /rights/requests/verify` | Carries the code | `code` | Five attempts, ten minutes; every failure of a well-formed body is the same 400 `otp_invalid`, and a malformed one the same 422 for everybody (2026-11-08); only the limit of 30 an hour per address answers 429 |
| `POST /incident-reports/code` | Yes | `email` | Rate-limited per contact and address; the reply is the same sentence for any address; nothing is stored |
| `POST /incident-reports` | Carries the code | `name`, `email`, `code`, `title`, what happened | Rate-limited per address; a wrong code takes nothing; the reply is a number and a sentence, and nothing that is in a report can be read back through it. It starts no clock and no duty |
| `GET /rights/nominations/{token}` | Nomination token | — | Returns `principal_name` and `nominee_name` — **the one anonymous read that returns two people's names**, and the token is single-purpose, expiring and hashed at rest |
| `POST /rights/nominations/{token}/accept`, `/decline`, `/code` | Nomination token | `code` | As above. One code is live per nomination, under the contact it went to (2026-11-08) |
| `POST /rights/nominee/start`, `/requests` | Carries a code or a token | `contact`, `request_text`, `evidence` | The nominee proves the trigger event before acting; on `/requests` a wrong code, one of the wrong length and a spent budget answer as a nomination not in effect does, 400 `otp_invalid` (2026-11-08), and only the limit of ten an hour per address answers 429; the code is checked before the request and spent only once the request is accepted, so a request refused for its right, its event or its kind leaves it for the next try (7bdb710) |
| `/holder-tickets/{token}` and its eight siblings (`/code`, `/verify`, `/ticket`, `/messages`, the evidence, `/answer`, `/answer-by`, `/sign-out`) | Link token, then a code | `code`, `body`, `evidence`, `reason` | An outside holder's ticket (0049). The token alone shows the reference, the holder's name and where a code will go. The code goes only to the address on the ticket, rate-limited per ticket, and opens that one ticket for an hour: an HttpOnly cookie whose fingerprint in Redis names the ticket and the link, and both must agree. A ticket sent to somebody else gets a new link, which shuts the old one |

## What protects it

The controls that are already in the code, so that a review does not have to
rediscover them.

| Control | Where |
|---|---|
| 97 personal columns - people's names and contacts, date of birth, free text, file names, the consent IP - are ciphertext at rest, and the API serves them that way | [docs/dkms/](../dkms/README.md), [encryption at rest](../security/encryption-at-rest.md) |
| A password is Argon2, and `password_hash` appears in **no** response schema | `auth_user`, and the absence is the point |
| A one-time code is never stored — Redis holds a keyed digest, and the check, the consumption and the attempt count are one atomic script | `cmp/auth/authentication/otp.py` |
| A session token is never stored; Redis is keyed by its fingerprint | `cmp/auth/sessions/service.py` |
| A consent link's token is a keyed digest, plus a sealed copy encrypted under a key derived from the application secret, so the URL can be shown again without being readable at rest | `consent_link.token`, `.token_sealed` |
| A nomination's acceptance token is hashed | `nomination.accept_token_hash` |
| A code sign-in acts as `data_subject` whatever the account's role, so a code to a staff mailbox cannot produce a staff session | [ADR 0013](../decisions/0013-every-account-is-a-data-principal.md) |
| Out of scope is 404, not 403; every real 403 is audited | [ADR 0004](../decisions/0004-scope-in-the-where-clause.md) |
| Scope is compiled into the `WHERE` clause, so an out-of-scope row is never selected in the first place | `cmp/db/repositories/*` |
| An officer's connection reads only its own office's rows - the DPO office's or the Legal office's - enforced by PostgreSQL's row-level security behind the query's scope | [ADR 0032](../decisions/0032-offices-are-logical-tenants-in-one-database.md), [offices-and-tenancy.md](../architecture/offices-and-tenancy.md) |
| Tokens are scrubbed from access logs by the application | `cmp/api/middleware/access_log.py` |
| Celery task events carry the argument *count*, not the arguments | `cmp/tasks/dispatch.py` |
| Export CSV cells beginning with a formula character are written as text | `cmp/domain/exchange/service.py` |
| A notice's collector `note` is projected out of every public payload, and a test asserts it | `tests/integration/test_reported_fixes.py` |
| The audit trail is append-only and hash-chained; a trigger refuses an `UPDATE` | [domain/audit-trail.md](audit-trail.md) |
| Consent is recorded only against a serving the **server** witnessed | [ADR 0011](../decisions/0011-server-held-notice-serving.md) |

## Encrypting it: the DKMS layer

Ninety-seven columns, in 33 tables - the people's names and contacts, the
date of birth, the free text and file names about them, every narrative on
the breach register, and the consent IP - are encrypted by a separate key
service before they reach the database, and the API serves them as
ciphertext, `SE::…`. The portals open them in their own server at the moment a person reads them; the
backend opens a value itself only where it has to act on it - a message,
an export, a response package, the nomination link. Twelve of the
columns carry a keyed hash, `*_hash`, so the platform can still find a row
by a whole contact, and three names carry hashed runs, `*_ngrams`, so staff
can find a person by part of a name.

All of that is in [docs/dkms/](../dkms/README.md): the columns one by one
and the type each is sealed as ([PII tables and fields](../dkms/pii-tables-and-fields.md)),
where the backend seals and opens ([the backend](../dkms/backend-api.md)),
how the portals open a response ([the frontend layer](../dkms/frontend-layer.md)),
and what changes when a column joins the list
([adding a personal field](../dkms/adding-a-personal-field.md)). Why it is a
separate service is [ADR 0016](../decisions/0016-personal-data-sealed-by-a-separate-key-service.md);
why lookups go through hashes is [ADR 0017](../decisions/0017-lookup-by-keyed-hash-and-name-ngrams.md).

## What a scan of the values finds that the column names do not

Run on 21 September 2026 over every text, varchar and jsonb column in the
development database, by pattern - email, phone, IPv4/6, MAC, IMEI and card
numbers with a Luhn check, Aadhaar, PAN, PIN code, birthday-shaped dates - and
then checked by hand, because pattern scans lie: every Luhn-valid "card number"
was a hex request id or the digits of a hash, every "Aadhaar" in `mobile` was
`+91` and ten digits, and every "PIN code" in `project_name` was a test
fixture's suffix.

**Not present anywhere, by column or by value:** postal address, IMEI, MAC
address, card or bank account number, serial number, Aadhaar, PAN. The platform
holds none of these, and the inventory above is complete for what it does hold.

**Present where the schema does not label it, and what was done about each:**

| Where | What | State |
|---|---|---|
| `audit_log.detail_json` → `ip` | the client address | Written as its keyed hash since [ADR 0015](../decisions/0015-nothing-erasable-in-a-trail-nobody-can-erase.md); rows before that stand as written - the trail is hash-chained over `detail_json` and cannot be rewritten |
| `audit_log.detail_json` → `email` | the invited address, on `user.invited` and `user.created` | No longer written; the row's `user_id` names the person |
| `rights_request_holder.brief` (jsonb) | the subject's name, email and phone, copied in when the ticket opens | Copied sealed, as the account row holds them; opened only for the prose of the mail (`opened_brief`) |
| `rights_request_holder.contact_log` (jsonb) | the responder's address, per contact attempt | Stored sealed, as the holder row holds it (`_sealed_address`); the console opens it like any other value |
| `rights_ticket_message.body`, rows before sealing | contacts people typed into replies | Resealed by `scripts/reseal.py`; `--check` reports zero plaintext rows |

**Rows written before sealing were resealed.** `seal()` runs on write, so a
column was ciphertext only from the day it was switched on; `scripts/reseal.py`
then sealed every plaintext row of every sealed column, in batches, setting the
append-only triggers aside for the duration of its transaction. It is
idempotent and `--check` says whether anything is left - the HTTP suite asks
the same question of every sealed column after its own writes
(`tests/http/test_zz_coverage.py`). The read path still tolerates both forms,
so a value that arrives plaintext from an old backup is not a crash.

## Answering a data principal

Which endpoint satisfies which section, when she asks.

| She asks | The platform answers with |
|---|---|
| What do you hold about me? | `GET /me`, `GET /me/consents`, `GET /me/disclosures`, `GET /me/requests`; and, through an access request, the reports they sent through the public link that an office dismissed (0065) |
| Who did you share it with? | `GET /me/disclosures` — built from `export_line`, which is written in the same transaction as the export |
| Show me what I agreed to | `GET /me/consents/{uuid}/notice` — the frozen text, by content hash, not today's wording |
| I withdraw | `POST /me/consents/{uuid}/withdraw` |
| Correct this | `PATCH /me` - her name and her contacts from her profile. Since 2026-10-07 a correction is not a rights request, and correcting anything else the office holds is not built yet (S3-05) |
| Erase it | `POST /me/requests` with `request_type=erasure`; the scope is derived into `rights_request_item`, one row per appearance. A dismissed report from the public link is not an item: an officer erases its reporter's name and email on the request (`POST /requests/{uuid}/public-reports/erase`) |
| Act on my behalf | `POST /me/nominations`, then the nominee's own token flow |
| I am not satisfied | `POST /me/requests/{uuid}/dispute`, which raises a grievance; one about the DPO is escalated to an administrator |

## Keeping this document true

It is produced by joining three artefacts the repository already regenerates:

| Source | What it contributes |
|---|---|
| `backend/api/openapi.json` | Every operation, and every field of every request and response schema |
| `docs/reference/access-control/endpoint_permissions.json` | The gate on each route, and the matrix's answer per role |
| `docs/reference/database/schema_inventory.json` | Every table, column, type and comment |

To redo the join after a change, regenerate those three
([CONTRIBUTING.md](../../CONTRIBUTING.md) says how), then re-run the classifier
in `docs/tools/personal-data-scan.py`, which prints the per-module tables
above and flags any field name it has not been taught to classify. A new field
that looks personal and is not in its lists is the one thing this document
cannot catch on its own, so the script fails loudly rather than quietly
omitting it.

**What the join cannot see: a route with no response model.** The classifier
reads field names from the OpenAPI schemas, so an answer typed only as a list of
objects carries no field it can name. `GET /requests/{request_uuid}/trail` is
one: it serves the request's trail with the sealed names of who acted, and is in
none of the tables above. So are the other two routes that answer through the same
`_trail` in `api/routers/v1/rights.py`, `GET /requests/{request_uuid}/linked/trail`
and the principal's `GET /me/requests/{request_uuid}/trail`. Found on 2026-11-08,
when the HTTP suite's coverage test failed on a call to the first, which answered
with sealed names no table lists; it predates that day's work, and is listed in
[known gaps](../backend/06-known-gaps.md#documents-that-disagree-with-the-code)
until the routes declare what they answer.
