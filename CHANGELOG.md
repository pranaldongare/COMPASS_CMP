# Changelog

Notable changes to the platform, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Dates are the dates
the work landed on `refactor/frontend-architecture`; nothing has been tagged
as a release yet.

## [Unreleased]

### Changed (2026-12-26): new design for the console and the portal
- Both apps take the SPARC redesign: layout, navigation, record cards in place
  of tables, dashboards and analytics boards, forms, sign-in, and phone
  screens. The typeface is Figtree, served by the apps. Staff can choose a
  colour theme on their account card, kept in the browser as `cmp-tint`.
- No change to the API, the database, sign-in or who may do what.
- Formatted text (ADR 0052) works in the new forms and pages, and the warnings
  about what an action does (CERT-In duties, date changes, thresholds,
  retiring a purpose) are kept in full.
- Analytics boards show a withheld small count as "< 5" (or the threshold set),
  never as 0, and a figure can be found by its words or by being off target.

### Fixed (2026-12-26)
- "Clear filters" is no longer put away behind "More filters".
- The dashboard's "Versions in draft" opens the notice templates (was a 404).

### Added (2026-12-24): formatting is kept, as in Word (ADR 0052)
- Pasting from Word (or Google Docs, or a web page) into a notice template, a
  notice text, a locked text or a project description keeps bold, italic,
  underline, strikethrough, highlight, headings, alignment, indents, lists,
  links and tables. The boxes have a toolbar for the same.
- A purpose's description and what it allows, its narrowing on a notice, and an
  HR activity's description keep bold, italic, underline and lists.
- An uploaded `.docx` notice keeps the same formatting. The portal shows the
  notice with it, and so does the consent record PDF.
- The hash covers formatting, so a formatting change clears a language's
  approval. Notices already saved keep their text and hash. Migration 0080
  raises the limit on a stored activity description.

### Fixed (2026-12-17): platform-wide review
A read of every area of the platform found 64 defects; all are fixed, each
with a regression test.
- **Notices and consent.** A consent given under an earlier notice version can
  be withdrawn after a new version is published (was a 500; migration 0079). A
  renewed expired link serves the notice in force. A published notice's
  language approvals are frozen. A re-import clears the other renditions'
  approval. The consent record lists what the notice said (Rule 3(b)
  overrides), and New version and copy keep the narrowing. New version refuses
  a superseded source and is serialised. The Legal PoC can no longer revoke or
  replace a link. An unknown language or action type is a 422. A PDF
  restricted only for editing is read, and a broken PDF is a 422.
- **Projects, sites and exports.** An export, a collection and an asset are
  reachable only within the sites a collection owner runs. A manifest import
  checks the source's reach and project, the row's site, and that the consent
  was in force. Nothing collects under a suspended processor (409
  `processor_suspended`). The DCT list and the project export take each
  person's latest decision, refusals included. `GET /sites` keeps to the
  caller's sites. Editing a purpose keeps what was not sent, and the console's
  form starts from the purpose's own retention and validity. A source can be
  deployed again after its site closed. Closing through the generic transition
  revokes links. Editing a site takes the add-site roles.
- **Rights and retention.** A retained item is not recorded as erased until a
  holder answers after its floor. A request does not move on, or close, with a
  holder unsent or an answer unreviewed. A started request cannot be
  reclassified. The response no longer carries ciphertext. No erasure ticket
  goes out under a legal hold. Internal notes are not copied into the
  person's trail. Retention honours holds on assets, ends a withdrawn purpose
  where it stopped being granted, and quarantines assets under earlier
  artefacts of a lapsed chain.
- **Sign-in and accounts.** Cover arrangements end when either side's role
  changes or access ends. Changing a password keeps the session that did it.
  Second-factor guesses count against the account. The client address is the
  proxy-resolved peer, not the first X-Forwarded-For entry. SSO activates only
  a data principal's account, and its callback is bound to the browser that
  started it. Unknown user filters and naive cover times are 422s.
- **Breaches and messages.** A link in a text is never cut (a text too long is
  refused instead). A notice is not sent twice when recording it fails. Adding
  a colleague answers the same way whoever the address is. Template and alert
  caches follow the transaction. The board brief counts contacts with no
  account. A reinstated duty drops its old extension. The SMS preview cuts as a
  real text does.
- **Analytics, audit and tasks.** A both-offices report is not mailed to
  office staff. A report whose query fails is marked failed. The audit role
  filter takes "system". Mail deferrals log no address. Custom periods are
  bounded. Audit and dashboard days are India's. The nightly chain walk is not
  held to a request's timeout. Report audit rows carry their office.
- **Portals.** `/dkms/decrypt` opens values only for a session the API
  recognises (new `GET /holder-tickets/session` for a ticket holder). The
  portal clears its cache when a session ends. A cut-short consent link says
  it is not valid. The content security policy allows an absolute API URL.
  Downloads keep their object URL long enough for Safari.
- **Console.** Pickers load every row, not the newest 100 or 200. A list whose
  page fails keeps a way back to the first page and shows the API's error
  (the likely face of "Next does nothing"). The Projects list uses the shared
  pager. Evidence downloads use the API client's base.

### Fixed (2026-12-11): issues the testing team reported
- **Collectors can be changed until submission.** On a draft project, the R&D
  User can now remove a collector on **Who is collecting**, or swap one by
  adding the other and then removing it. The API's draft-only `PUT
  /projects/{uuid}/processors` now keeps the last collector, and keeps one that
  a site of the project collects through (409 `processor_in_use`, naming the
  site). It also refuses a suspended processor as a new collector.
- **Reinstate a suspension.** `POST /processors/{uuid}/reinstate` and `POST
  /sources/{uuid}/reinstate` undo a suspension, for whoever may suspend. They
  are offered on the record's page and in the register's row menu, and audited
  as `processor.reinstated` and `source.reinstated`. Processors and sources are
  still never deleted.
- **Collection sites: edit and deactivate from the project.**
  - The site row now has **Edit site** (name and location) and **Deactivate**
    (asks first, and says how many links stop).
  - Deactivate is now open to the collection owners (DCO, DCO Admin, RCO)
    within the site scope. It was DPO only.
  - **Deactivating a site revokes only that site's links.** It revoked every
    live link on the project, so closing one campus stopped collection at the
    others.
  - A deactivated site is not edited or deactivated again (409
    `site_not_active`).
- **Notices: delete a draft, start a new version.**
  - `DELETE /notices/{uuid}` removes a draft that was never published, has no
    link or consent against it, and is not the project's current notice
    (409 `notice_not_draft` or `notice_in_use`). Audited as `notice.deleted`.
  - `POST /notices/{uuid}/new-version` starts the next version of a published
    notice: the same code, its purposes, renditions and links, but no
    approvals. One draft per code at a time (409 `draft_exists`).
  - The project's notice list has Edit, Delete and New version, and the
    notice's page has Delete and New version.
- **A notice from a PDF or a text file.**
  - The upload dialog takes `.pdf` and `.txt` as well as the `.docx` template.
  - Only the wording is read (`POST /projects/{uuid}/notices/import/text`, which
    writes nothing). The DPO gets it in the New notice form and adds the links,
    contact and purposes there.
  - A scanned PDF is refused (422 `no_text_layer`).
  - pypdf 6.21.4 is added to `requirements.txt`.

### Changed (2026-12-03, migration 0078): sign-up asks "over 18", passwords are 8+ (ADR 0050)
- **"I confirm I am over 18 years" replaces the date of birth** on portal sign-up,
  on sign-up through a consent link, and on the prompt shown at sign-in to an
  account with no age. Sign-up is refused without it (422
  `adult_confirmation_required`), and nothing is created or sent.
  - **Recorded as** `auth_user.adult_confirmed_at` and on the trail as
    `user.adult_confirmed`.
  - **The age rule:** `cmp_person_is_minor` reads a date of birth on record first,
    else the confirmation. People who confirmed count as adults everywhere,
    including the Data Collection Tool's list.
  - **The Account page** shows when it was confirmed. It no longer shows or edits
    a date of birth, and the API refuses `dob` on sign-up and `PATCH /me`. Dates
    already on record stay.
- **Passwords: at least 8 characters**, down from 12, with no composition rules,
  as before. Changed in the API, both portals, the help and the training.

### Changed (2026-12-02): the platform is SPARC (ADR 0049)
- **SPARC replaces COMPASS** in everything people see:
  - the console and portal: name, logo lockup (now in one colour), browser tabs and help;
  - emails and SMS: through the default `ORGANISATION_NAME`;
  - PDFs: metadata and the consent record's header;
  - the import template's sample row, and the API and key service's titles;
  - Grafana's dashboards and folder, and the alert emails.
- **Also renamed:** the documentation.
- **Unchanged:** internal names (the repository, code packages, the database,
  service names, install paths) and the relay's CloudFormation descriptions, which
  AWS would otherwise replace.
- **A configurable brand typeface, off until set,** so the organisation's licensed
  font (Samsung's) can be added at deployment without a code change:
  - **console and portal:** `BRAND_FONT_FAMILY` with its files in
    `public/fonts/brand/`, never committed;
  - **emails:** `BRAND_FONT_FAMILY`;
  - **PDFs:** `PDF_FONT_REGULAR` and `PDF_FONT_BOLD`.

### Added (2026-12-02): technical monitoring (ADR 0048)
- **Grafana, opened from the console.** The administrator, and only the
  administrator, has **Monitoring** in the console. **Open monitoring** signs them in
  to Grafana with a one-minute token. Grafana has no passwords of its own and keeps
  nothing personal. Each opening is on the audit trail
  (`auth.monitoring_token_issued`) and in the security events report.
- **Metrics only the monitoring reads.**
  - **API:** `/metrics` now counts every gunicorn worker (`gunicorn.conf.py`,
    `PROMETHEUS_MULTIPROC_DIR`). It answers `METRICS_ALLOWED_IPS` only, never
    through a proxy.
  - **Key service:** a new `/metrics` with call counts, latency and batch sizes,
    never a value.
  - **Relay collector:** how each message ended and how long it waited, on
    loopback (`RELAY_METRICS_PORT`).
  - **Background work:** counted by task name in Redis, and served by
    `python -m cmp.tasks.monitoring` with the queue depths and the workers
    answering.
- **The stack, in `ops/monitoring`.**
  - Prometheus, Loki, Alertmanager and Grafana configuration.
  - 42 alert rules from `docs/operations/monitoring.md`, mailed as `[PAGE]`
    or `[TICKET]`, with `promtool` tests.
  - Seven dashboards, including the portal on AWS through CloudWatch.
  - Grafana Alloy configs that mask personal data out of log lines.
  - systemd units and a setup guide.

### Added (2026-11-30, migration 0077)
- **Change a consent link's expiry, keeping its URL.** *Change expiry* on a
  live link moves the date it stops working - later or sooner - and its use
  limit, with a required reason; *Renew (same URL)* brings back a link that
  has run out. A revoked link cannot be. Each change is kept
  (`consent_link_change`, the reason sealed) and listed under *Earlier
  changes*. *Replace* may give the new link its own expiry and use limit.
  *Runs out* on *Consent links* lists live links ending within 7 or 30 days.
- **The portal says whether a work address was verified.** Signing in with an
  email on the organisation's domains, the person is told before the code is
  sent: *Verification successful*, *Verification failed* (not a current
  employee), or that the check could not be made - and carries on, signing in
  or registering, as anyone does (ADR 0046, amended).

### Added (2026-11-30)
- **Analytics drills down.** Every chart's title opens its figure; a slice,
  bar or row opens the register behind it, narrowed to that part and to the
  period counted (Rights requests, Breaches, Consents, Projects, Retention,
  Consent links, the audit trail), or else the figure broken down that way.
  The office-by-office table, *Your work*'s projects, a figure page's
  breakdown and its *Open the register* link do the same. Retention has a
  lead chart and a register link.
- **Find and filter in Analytics:** search a tab's figures and show only
  those off target; audit reports by event, role and words, with the bars
  narrowing the entries and each entry linking to its record; the record of
  processing by words and status, each row opening its record; reports by
  words, kind, status, format and how made; targets by words, group and
  changed.
- **Date filters on the registers** Analytics opens: Rights requests (date
  received, or closed) with a search box, Breaches (date noticed), Projects
  (date registered), Collections (day collected).
- **Filters where there were none:** Retention (words, kind, status, waiting
  on an answer), Retention actions (to answer, overdue, answered; kind;
  reference), My tasks (words, kind, overdue, unread - and the tiles set
  them), Collections (words, project, unaccounted assets, days),
  Notifications (words, what about, when).

### Added (2026-11-26, migration 0076, ADR 0047)
- **Retention reviews.** When consents for a purpose are about to run out, or
  their data must go - counted from the consent's end, withdrawal or expiry -
  the night makes a review per project or HR activity, purpose and month, on
  a new console page, *Retention*, for the DPO and Legal. It is its own
  register, never a rights request or a breach. A legal hold keeps a person
  out of it; consenting again takes them out.
- **The ones responsible are asked**, in *Retention actions*: the project's
  DCO Admin (an HR activity's HR PoC; the R&D User when collected in-house)
  and every processor holding the data. A validity review asks the owner at
  once, while the project is active, whether to invite the people to consent
  again - sent when the officer accepts. A retention review asks what was
  done: erased, anonymised (with a reason), kept (with a reason and a date),
  or not held. The officer accepts or sends back each answer and closes the
  review; reminders at 90, 30 and 7 days, a chase when an answer is late, and
  escalation after 14 days, all set under *Settings*.
- **A processor without a login answers by a link** on the portal
  (`/retention/{token}`), opened by a code sent to the address the link went
  to, through the relay like a holder ticket's.
- **People are told before their data is erased**, 48 hours ahead by email
  and text, where the purpose says so: *Tell each person before their data is
  erased* on the purpose form, on by default.
- **A certificate** of each closed review, PDF or CSV: the consents by number,
  every answer with its reason, who accepted it and who closed the review.
  Every download is on the trail. Analytics gains a *Retention* group.
- **Proof on an answer.** The one asked may attach a file - a deletion log, a
  screenshot, a letter - in the console or by the link. The officers download
  it from the answer, with its SHA-256; the certificate lists each proof.
- The automatic quarantine of lapsed consents stays as it was.

### Added (2026-11-25, migration 0075, ADR 0046)
- **Employee check (VerifyEmail).** The administrator sets the organisation's
  VerifyEmail address and key on a new console page, *Employee check*, with
  the organisation's email domains. Staff on those domains are checked at
  console sign-in, before the code is sent: a leaver, or no answer, is
  refused; the administrator never is; staff on other domains sign in while
  *Let staff on other domains sign in* is ticked (on, for testing). A person
  signing in to the portal is checked afterwards by the worker and never
  refused; an employee-only consent link refuses one found not active. The
  call is made from inside the network by the API and the worker - nothing
  new crosses the relay. Each answer is on the account and the trail (never
  the address); *Employee checks not answered* is on Health. A stand-in,
  `/dev/verify-email`, answers on a developer's machine with
  `DEV_VERIFY_EMAIL=true`.
- **One list of the organisation's domains**, kept on that page: it replaces
  `BREACH_TICKET_EMAIL_DOMAINS` for breach tickets and a rights holder's
  route, which now only seeds it at migration 0075.

### Added (2026-11-24)
- **Analytics, redesigned**: *Needs attention* first (the figures off target,
  worst first); tiles that open each figure's own page (its line by day,
  week or month against the target and amber band, its breakdowns, "x of y",
  what it counts, a table and a CSV, and the register it counts where the
  role has it); charts leading each group - stacked columns, a donut, a
  funnel, segmented and meter bars, the offices side by side - each with a
  Table view; *At a glance* tiles on Health; *Your projects* on Your work.
  New: `consent.partial`, a rate's numerator and denominator on each figure,
  and `grain` on `/analytics/figures`. Breakdowns moved from the toolbar to
  the figure's page and the charts.
- **Training**, under *You* in every staff member's sidebar, once signed in:
  a course per role - getting started and handling personal data for
  everyone, then the role's own work (registering a project, approving it,
  rights requests, breaches, sites and links, imports and exports, the HR
  registry and activities, staff accounts, platform settings, the scorecard
  and reports, the temporary ticket holder's part) - step by step, with a
  link to the live page where the role reaches it and a few questions at the
  end of each module. Progress is kept in the browser, per account. The
  server grants the `training` section to every staff role (`PERSONAL`).

### Fixed (2026-11-24)
- **Codes sent** (Health) was always nought and **Code success** never had a
  value: nothing wrote `auth.otp_requested`. The staff second factor, the
  portal sign-in and confirming a contact now record the code sent (its flow,
  never the code), and *Codes entered correctly* counts the same flows.
- `scripts/seed_demo.py` stopped at the rights requests: it sent a consent
  with each and asked for corrections, which the API has refused since
  2026-10. Requests are about everything held; corrections became access,
  erasure and a grievance.
- **"Forgotten your password?" after a wrong code.** A staff member whose
  second-factor code went wrong was held at the code step: its "Start over" and
  any visit to the sign-in page were sent back there by the half-finished
  sign-in, so the reset link was out of reach. The code step now offers
  "Forgotten your password?" itself, and both ways out end the half-finished
  sign-in first (`POST /auth/logout` now accepts a session still waiting for its
  code).
- `scripts/create_admin.py` wrote the administrator's email in the clear, which
  the database has refused since migration 0028; it now goes through the user
  repository (sealed and indexed) and the audit service (the hash chain).

### Added (2026-11-23, migration 0074, ADR 0045)
- **Analytics**, a section of the console apart from the Dashboard: a
  management scorecard, analytics, the record of processing, audit reports,
  platform health and data quality, each for a period - calendar or financial
  year (April-March) - compared with the one before and judged against targets.
  69 metrics in one catalogue (`cmp.core.metrics`), counted from the record when
  asked; the reference `docs/domain/analytics-metrics.md` is generated from it.
- **A management role** (`management`): reads both offices combined or one at a
  time, writes nothing but its reports and the tickets addressed to it, and
  always steps up to a second factor. The administrator reads audit and health
  only; the DPO and the Legal PoC read their own office; the R&D User, DCO, DCO
  Admin, RCO and HR PoC read the figures of their own work.
  It is in every role list of the console (labels, the staff register, the
  audit filter, Help), is provisioned with no office (the server refuses one),
  lands on Analytics, and has a dashboard of its own tickets only; the demo
  seed's `sanjay.kapoor@cmp.local` is on the sign-in page's development
  accounts.
- **Targets** and the **small-number threshold** (1 to start), set by the
  administrator under Analytics, Settings; counts of fewer people are withheld.
- **Reports** - management scorecard, board pack, analytics summary, your work,
  seven audit reports, platform health, evidence packs, record of processing,
  data quality - as PDF, Excel or CSV, made by the workers on the `reports`
  queue, kept with their hash until deleted, every download and deletion on the
  trail; **schedules** that mail them weekly, monthly or quarterly to the roles
  that may read them (*A scheduled report*).
- Routes `/analytics/*` and `/reports/*`; the nightly audit-chain check now
  records a broken chain on the trail as well.

### Changed (the product owner's and Legal's answers, 2026-11-20)
- **Texts go to Indian mobiles only.** Every form's mobile field, and a
  breach's contact list, refuse any other number ("Enter an Indian mobile
  number"); `deliver()` refuses one stored before the rule, whichever gateway
  (`NotAnIndianMobile`); `SMS_DEFAULT_COUNTRY_CODE` must be 91. Stored values
  are not changed.
- **A breach notice to somebody with no account comes by text as a link**:
  `/breach-notice/<token>` on the portal opens the notice in full only with a
  code sent to the mobile on the breach's list (*Code to open a breach
  notice*). New public routes `/breach-notices/{token}`, `/code`, `/open`,
  in the relay's allowlist; opening is on the breach's trail
  (`breach_notice.opened`). The email still carries all five.
- **The principals' duty completes when everybody has an outcome**, reached or
  not, and the notice placed in an account counts as notifying (ADR 0021
  amended); the Board's account still says "notified" only of those reached.
- **An erasure instruction's last look is the cut-off**: a hold placed after
  it is recorded after the instruction went (ADR 0039 amended).

### Fixed (review of 58aafbe, 2026-11-20)
- **The Board is no longer told a person was notified when every email and
  SMS to them failed** (DPDP-6). "Notified" now means an email or SMS was
  delivered; the report states apart how many could not be reached and how
  many await an outcome, and the duty's completion records both. Failed
  attempts stay on the record. Whether the duty completes while anybody is
  unreached, and what the notice placed in an account establishes, are open
  for Legal.
- **A text keeps the country it was written for** (SEC-5): `00…` is
  international; a national number of the wrong length is refused before SNS.
- **A credential process or metadata endpoint that blinks is retried**
  (SCALE-6), not a lost sign-in code; missing configuration stays terminal.
- **The key service refuses a retired key under the active number**, a bad
  identifier or a short key, at startup (SEC-8).
- **Response periods are bounded to 1-90 days**, and the clock's checkpoints
  must fall inside them (DPDP-7).
- **A text too long once its values are in is refused before any gateway**,
  with its own reason (SCALE-7).
- **An erasure instruction gets a last look before it goes to DataVault**
  (ARCH-8): a hold, a closure or a move since it was made ready withholds it;
  hold placement and that look share one lock.
- **SNS errors no longer carry the provider's words in worker tracebacks, and
  botocore never logs requests at DEBUG** (SEC-7).
- **The registration prefill no longer puts the contact in the URL** (SEC-6).
- **`http://host:80` stays `:80`** in both frontends' address helpers (ARCH-7).
- **A withdrawal takes the capture lock** before reading the chain's head
  (ARCH-9).
- **A file stored in a transaction that rolls back is removed** (ARCH-10).
- **The collector never replies after the deadline** (SCALE-8).
- Lint blocker and two tests that assumed a user with id 1 (TEST-1, TEST-2);
  the tenancy guide on legal holds (DOC-1).

### Added
- **Every event now reaches the people it concerns** (2026-11-20, no
  migration). A review of every audited event found 32 that told nobody; each
  now has a message (54 → 86 emails, 21 → 27 texts), listed by recipient in
  `docs/notifications/README.md`. Security notices to staff (password
  changed, sign-in step reset, sign-in paused, signed out everywhere,
  reactivated); a contact changed, to the contacts already on the account;
  the principal told her nominee acted, or declined, and the nominee told the
  nomination was withdrawn; a request in progress; collectors requested and
  decided, processors and sources suspended, sites deactivated and R&D
  withdrawals, to the project's people; breach tickets messaging both ways,
  a breach recorded or confirmed, duties changed, report and notice mail not
  delivered; retention floors and consent validity run out; and the
  oversight alarms - the audit chain broken, DataVault refusing an
  instruction, a sensitive setting or message changed. The Note from the
  Privacy Office also goes by text. An incapacity claim now tells the
  principal "your nominee has made a request for you" instead of
  acknowledging a request she did not make.
- **The Legal PoC keeps the words of the messages with legal weight**
  (2026-11-20). `Junction.editors` says who may change each message: the
  administrator and the DPO every message, the Legal PoC also those in
  `LEGAL_REVIEWED`. The API refuses anybody else (403); Message templates is
  now in the Legal PoC's navigation and shows other messages read-only,
  naming who keeps them. Every one-time-code message says not to share the
  code, in the same words, and every code text follows the DLT shape.
- **Texts through Amazon SNS** (2026-11-17, ADR 0043, no migration). A
  fourth SMS transport, `SMS_TRANSPORT=sns`, publishes each text straight to
  the phone number as Transactional. Three settings: `SMS_SNS_REGION`
  (`ap-south-1`), `SMS_SNS_SENDER_ID` (empty until registered) and
  `SMS_DEFAULT_COUNTRY_CODE` (`91`, put in front of a mobile stored without
  one on its way out). AWS credentials are the standard chain in the
  workers' environment, never a setting. Production now accepts `http` or
  `sns`. A timeout, an unreachable endpoint or proxy, a throttle and a 5xx
  are retried; a refused number, a key that may not publish and missing
  credentials (`sms.not_configured`) are not. `scripts/send_test_sms.py`
  sends one test text. The API's requirements gain botocore and jmespath at
  the relay's pins.
- **Escalation, reassignment and the reporter's acknowledgement** (2026-11-17,
  migration 0073, ADR 0042). A report from the public link that neither
  office claims or dismisses within 30 minutes is mailed, once, to the
  **Escalation to management** list on Breach settings, a list apart from the
  organisation's board. An open incident or breach can be **reassigned to the
  other office** with a reason (`POST /breaches/{uuid}/transfer`): it goes as
  it stands, no clock restarts, and the receiving officers are mailed. On an
  incident that came from the public link, **Send acknowledgement**
  (`POST /breaches/{uuid}/reporter/acknowledge`) thanks the reporter and
  tells them nothing of what the office found or did.
- **Portal address, set by the administrator** (2026-11-16, migration 0072,
  ADR 0041). A new console page, **Portal address**, holds the address every
  link to the data principal's portal starts with: consent links copied in
  the console, the public link for reporting a breach, a holder's ticket link
  and the links in mail. It was `PUBLIC_BASE_URL` and the console's
  `NEXT_PUBLIC_SUBJECT_PORTAL_URL`, fixed at start-up; it now follows a
  changing IP within a few seconds, with nothing restarted, and falls back to
  the configured address while empty. `GET`/`PUT /portal-address` are the
  administrator's alone; `GET /auth/me` tells every session the address in
  use (`portal_url`). Each change is on the audit trail.
- **The way to report an incident, shown on the portal** (2026-11-16). The
  public reporting page was reachable only by the link the Privacy Office hands
  out and one small line under sign-in. It is now a row on the sign-in card
  ("Report a personal data incident", no account needed) and an entry in the
  signed-in menu ("Report an incident"); the page links back to Home or
  sign-in. On Breach settings the link sits in a field that selects in one
  click, with **Copy link** and **Open**.
- **Erase in DataVault, and consent changes told to DataVault** (2026-11-13,
  migration 0071, ADR 0039). On an erasure request in progress, the DPO or the
  Legal PoC presses **Erase in DataVault** on the DataVault card: a pop-up
  says how many assets go, and the assets the last check listed that the
  request reaches go to DataVault's erasure address (`POST /erasures`), each
  with the consent DataVault gave for it: assets matched to the person's
  records in the request's own office, and of a request about one consent,
  that consent's; the others show as left out. A legal hold on the person
  keeps the button greyed out, with the reason, as does a request not started
  or not checked yet, and stops Check status from sending what DataVault never
  received. The table shows what DataVault said of each
  asset - erased, pending, not erased with its reason, not held - and **Check
  status** asks again with the same instruction; nothing asks by itself. The
  request can close with assets pending: the Response tab says how many first,
  and Check status still works afterwards. Separately, once the administrator
  ticks **Tell DataVault of consent changes**, every withdrawal in full or in
  part, every consent given again and every validity that runs out (a nightly
  run) goes to DataVault by itself (`POST /consent-changes`) as a restriction,
  never a deletion, and is retried until delivered; nothing on record before
  the switch is first ticked is sent. Each is on the trail of the consent, the
  person and the project. The connection page gains the erasure address, one
  switch for how IDs are sent in every call - numeric IDs (the console's
  Person, Consent and Project IDs, and the request's reference) or UUIDs,
  numeric to start - and how the consent-change queue stands.
- **The next step, on an incident or a breach** (2026-11-13). The bar a
  rights request has, above the tabs of a breach's page: the one step to take
  next, its clock, the button that takes it or the tab it is taken on, and
  what else is due beside it. Validation first on an incident; then the
  organisation's board and CERT-In, whichever runs out sooner, the first
  intimation, the people affected and the 72-hour report, each walked along
  its own path (a regulator's report is drafted, finalised, sent by the office
  and recorded as sent); then a ticket's answer to review, what is only waited
  for, and closing once nothing stands in the way. It replaces the "Not
  validated yet" prompt. Console only: the server is asked nothing new. The
  bar's look is now one shared component (`components/layout/next-step.tsx`)
  used by both pages, and closing is one shared button with its question.
- **The holders are found as a rights request starts** (2026-11-13). The
  office no longer presses "Find who holds the data" first: when the DPO or
  the Legal PoC moves a request from received to in progress, the platform
  reads the records for who holds the person's data then, for an access or
  erasure request with a person behind it. Where a project's DCO Admin is
  among them DataVault is asked as well, and the DataVault card fills in a
  moment later without a reload. The holders found are not confirmed, and
  the button stays, to read again. Where the records name nobody, the next
  step asks for a holder to be added rather than for a reading already made.
  The trail says the platform read them. `POST /requests/{uuid}/transition`
  is otherwise unchanged; a reading that cannot be made leaves the request
  started.
- **Check in DataVault** (2026-11-13, migration 0070, ADR 0038). On a rights
  request's Holders tab the DPO or the Legal PoC asks DataVault what it holds
  of the person; the card lists each asset with its consent, project, MID and
  data path. The platform asks by itself after Find holders when a project's
  DCO Admin is among the holders, and that DCO Admin sees their project's
  assets on their ticket. The administrator sets DataVault's address and key
  under **DataVault connection**; until then nothing is called and every
  screen behaves as before. What is sent: the request's reference and the
  person's Person ID. Routes: `GET`/`PUT /datavault-connection`,
  `GET /requests/{uuid}/datavault`, `POST /requests/{uuid}/datavault/check`,
  `GET /tickets/{uuid}/datavault`. The worker gains the task
  `cmp.datavault.check_request` on the `default` queue.
- **Asked first: a pop-up before anything is sent outside, or ended for good**
  (2026-11-12). Closing a breach took one click; so did sending a report to
  the organisation's board, releasing a response to a data principal and
  closing a project. Each now raises a pop-up that says who is written to and
  what cannot be taken back, with the verb on its button; Cancel does nothing
  and keeps what was typed (`useConfirm`).
  - Breach: close the breach; a validation of Yes (the reference is issued
    once, the duties start, a held CERT-In report is mailed to the board);
    finalise a report and send or re-send it to the board; claim a public
    report; approve a notice; remove an address from the board's list.
  - Rights: send a verification code; confirm or record identity as verified;
    close as not verified; handle as a withdrawal; accept or refuse a
    nominee's event; escalate to the administrators; refuse and close; send
    tickets; apply an erasure decision; release a legal hold; release a
    response; decide a grievance.
  - Projects and the rest: submit a project for approval; close a project;
    revoke or replace a consent link; upgrade an HR activity (and whether its
    participants are asked again); end staff or temporary access, deactivate
    an account; suspend a processor or a source from its list.
  - Left as they were, because they already ask: a notice sent to the people
    affected, a ticket move (each opens a panel saying what it does), a
    project approved or returned, a notice published, a purpose retired.
- **A breach's audit trail is the whole of it** (2026-11-12). Asked about a
  breach, the trail answered with the rows written against the breach and
  left out its tickets - assigned, answered, sent back, a date changed - and
  the public report it began as. Filtered to one breach, request or project
  the trail now also reads the rows of what belongs to it (`with_parts` in
  the vocabulary; the chip says "and everything on it"). Each mail of a
  report leaves a row when it goes or fails (`breach.report_delivered`,
  `breach.report_failed`: the worker's, naming the list's entry by its uuid
  and never the address). A ticket's rows carry the breach's reference. And
  every event of the breach module reads as a sentence built from its row -
  which duty, which report and version, how many addresses, what the holder
  said they did.
- **"Audit trail" from every record** (2026-11-12): a processor, a purpose, a
  data source, an account, an HR activity and category, a notice template, a
  collection and an import batch gain the button a project, a request, a
  breach, a consent and a notice had; and a breach ticket and a rights ticket
  have it inside their window (`rights_request_holder` and `notice_template`
  can be filtered by uuid).
- **Consents, searched by the data subject** (2026-11-12): a search box on the
  register finds a person's records by three or more letters of the name, or
  a whole email or mobile (`GET /consents?q=`; a shorter name is refused with
  422). The column reads **Projects/HR Activity**.
- **Consent ID, Person ID and Project ID, as numbers** (2026-11-12). The three
  numbers the Data Collection Tool needs are shown in the console and written
  to what a collection owner exports: columns on the consent register, on a
  project's consents and on the projects list, and fields on a consent, a
  project and an account. The consent CSV gains `project_id`, `consent_id` and
  `person_id` beside the uuids; the Data Collection Tool's consented list
  keeps its contract's three uuid columns and adds `project_no`, `person_no`
  and `consent_no` after them, which its validator and loader accept. They
  are the tables' own serial numbers: unique, never reused, with gaps. On the
  wire they are `consent_no`, `person_no` and `project_no`, read-only - every
  route still takes the uuid, and a test keeps them out of every request.
- **A rights ticket's date can be changed, with the reason** (2026-11-12), as
  a breach ticket's can. The office changes **Answer by** on a holder's
  ticket, and the holder on their own - in My tasks or by the ticket's link -
  while it waits on them. A reason is required; the date cannot pass the
  response's own date; no approval is asked and the other side is told. The
  old date, the new date and who changed it are on the ticket's messages, its
  contact log and the audit trail (`rights.ticket_date_changed`). The reason's
  words stay on the ticket: the trail marks that one was given and names the
  message that holds it (ADR 0015), and a member of staff reading the trail -
  the Audit page, a request's history, the audit CSV's new `reason` column -
  is shown the reason from there. A ticket past its final reminder waits
  again from the new date. Three operations:
  `POST /requests/{uuid}/holders/{uuid}/answer-by`,
  `POST /tickets/{uuid}/answer-by`, `POST /holder-tickets/{token}/answer-by`.
- **Breach tickets look and read like rights tickets** (2026-11-12).
  - **Assign a ticket** has one search box: type three letters of a name, or
    an email address, and the matching staff are listed to choose from. It
    replaces "Find them" above a "Who" drop-down. The fields read **Assign
    to**, **Instruction**, **Resolve by**, **Attachment**.
  - In the tickets table each row ends in a button: **Review the answer**
    when the holder has answered, **Open** otherwise; the holder's name opens
    the ticket too.
  - The ticket window is laid out as a rights ticket is: the date with
    **Change the date**, the holder's answer, then **Close the ticket**,
    **Send back** and **Withdraw** as buttons, then the messages. States read
    **Waiting on the holder** and **Answered - review**.
  - A holder answers on **Answer the ticket** and writes on **Messages**, with
    **Submit answer** and **Send message**, as on a rights ticket.
  - Shorter labels through the breach screens: **Reason for dismissal**,
    **Claim for this office**, **Open report**, **Retry**, **Record a Board
    extension**, **Reason it is not reportable**, **Search for a person**.
- **Rights requests: owners found, documents with a refusal, clearer ticket
  windows** (2026-11-12).
  - *Find who holds the data* no longer comes back empty for a person with
    consents on record. Where no export, asset or category processor names a
    holder for a project or activity she gave consent in, somebody is asked
    in the console: a DCO Admin for a project (chosen at **Confirm who
    answers** where the office has several), the HR PoC who runs an activity.
    A consent with nobody to ask is listed under the holders (migration 0069;
    `unowned_consents` and `holders_derived_at` on the request's detail,
    `responder_user_uuid` on a holder's confirm, `?role=` on `/users/staff`).
  - **My consents** is a list with the chosen consent beside it - its
    purposes, notice and history as tabs - in shorter words ("View notice"
    was "Show the exact notice I was given"), and withdrawing asks first.
  - A ticket holder answers on **Answer the ticket** and writes on
    **Messages**, two tabs in the console's My tasks and on the portal link:
    a message typed and sent is no longer taken for the answer. The buttons
    read **Submit answer** and **Send message**.
  - Shorter labels across both apps: **Send code** / **Resend code**,
    **Verify identity**, **Validate only**, **Use default wording**,
    **Enter code manually**, **Escalate (about me)**, **Done**.
  - A refusal can carry documents, as a response can: **Attach files** beside
    the reason. They are named in the mail and downloaded from the person's
    account (`POST /requests/{uuid}/refuse` is now a form).
  - **Send back** stands beside **Accept the answer** in a holder's ticket; a
    menu of one thing is a button.
  - Files for a response are chosen with an **Attach files** button, which
    also says at once when a file is too large or of a kind not taken.
- **Codes are given, not typed; record pages carry their actions; Knox; dates
  bounded; "Assign"** (2026-11-11). A new purpose is numbered `PUR-0001` and a
  new data source `SRC-0001` by the platform (migration 0068): the console no
  longer asks for a code, and a hand-made code cannot take that shape. A
  purpose's page now offers Edit, Activate and Retire; a data source's and a
  processor's, Suspend (asked first); an account's, Change role, Reset MFA,
  Resend invitation and End access or Reactivate - the same actions as each
  register's row menu. An approval can be of type Knox, and cannot be dated
  in the future (checked on the server, which now reads "today" as today
  anywhere, so an Indian morning is not refused). Every date and time input
  offers only what makes sense: records of what happened up to now, deadlines
  and expiries from now on. The DCO admin's site assignment says "Assign", as
  do the other screens that gave someone a thing to own.
- **A consented list for the Data Collection Tool** (2026-11-11): a project's
  **Generate an export** now offers the list the DCT loads, to its data
  contract v1 - ten fixed columns, one row per person whose latest consent on
  the project is fully in force, a child or an unknown age marked as a minor,
  times in UTC with `Z`, valid for seven days, and no email, full mobile, link
  or notice. Recorded like the project export and downloaded as made, named
  `consented_list_<project_id>_<YYYYMMDD>.csv`
  (`POST /projects/{uuid}/exports/dct-consented-list`; migration 0067).
- **Add many people at once, on the platform or not** (2026-11-11): on a
  breach's **People & notices**, *Add people* > **Add by mail ID or mobile**
  (formerly *Add one person*) takes mail IDs and mobile numbers typed in,
  separated by commas, semicolons or new lines, as Outlook copies them, and
  still finds anybody on the platform by name. Each is checked first; an
  account's mail ID or mobile lists that account, and anybody else is kept as a
  contact of the breach and told by email or SMS, as an Excel list's people are
  (`POST /breaches/{uuid}/affected/typed/check` and `.../affected/typed`, DPO
  and Legal PoC; migration 0066).
- **The mail to the organisation's board is an email** (2026-11-11): both board
  mails, a report to the board and word that a report for a regulator was
  finalised, now read as a letter - a greeting, what it is, the report, a
  request for confidence, and a signature with the name and role of whoever
  finalised the version - with the report still attached as a PDF. Each version,
  and the editor, has an **Email** button showing that mail word for word, with
  **Copy subject**, **Copy body** and **Copy all**, so an officer can send it
  from Outlook or any mailbox (`GET /breaches/{uuid}/reports/{report_uuid}/email`,
  DPO and Legal PoC; every read on the trail; nothing is sent).
- **The breach workflow of 2026-11-06** (ADR 0037): anybody may report an
  incident through one public link, `/report-incident`, with a name and an email
  proved by a code. The report takes its `INC-` number and waits in a shared
  intake, on no clock; both offices are mailed and see it until one claims it,
  which logs the incident, or dismisses it with a reason, and both officers can
  read what was dismissed. **Notify Organization Board** drafts a report and mails
  the addresses kept under **Breach settings** by the administrator, the DPO and
  the Legal PoC, and the duty is done when that mail lands, naming who was
  reached. The initial intimation, the report to CERT-In, the 72-hour report and
  an optional closure report are each drafted, finalised, which mails the
  organisation's board and never the DPDP Board, and filed with the proof of
  internal approval and the mail sent. People
  are found by project or activity, vendor, data source, an Excel list or one at
  a time. A breach ticket takes a document when it is raised, and its **Resolve
  by** date may be moved by its holder or the office, with a reason, on the
  trail. Migrations 0058 to 0063.
- **Who a report goes to** (2026-11-07, the product owner's answers, ADR 0037,
  migration 0064). The window that finalises a report, from **Notify Organization
  Board** or any kind's **Finalise**, lists every name and address on the board's
  list (`GET /breaches/{uuid}/reports/recipients`), all ticked: the sender may
  untick any that is not mandatory, or add an address for that report alone, and
  the saved list does not change. Who each version went to is frozen with it
  (`breach_report_addressee`), and every delivery names one of them by foreign
  key. An entry on the list may be made **Mandatory** under **Breach settings**
  (`PUT /breach-settings/board-recipients/{uuid}/mandatory`), by the administrator,
  the DPO or the Legal PoC: it goes with every report and cannot be taken off
  until it is made optional again (409 `recipient_mandatory`). Every addition,
  removal, mark and unmark mails every active DPO and Legal PoC account,
  `breach_board_list_changed`, naming who did it and the address and no breach; a
  change that mail cannot be queued for is refused (503).
- **A report to CERT-In finalised before a yes is held for it** (2026-11-07, ADR
  0037). Its addresses are recorded and nothing is queued; the first validation
  of *yes* sends the newest version, unchanged, to them, less any taken off the
  list since (`breach.report_released`). A *no* keeps it waiting, and an incident
  that closes on a *no* never sends it. Set aside at that *yes*, it is withheld
  (`breach.report_withheld`) and goes only when a person sends it once CERT-In is
  marked again. Try again on a held version is 409 `report_held`.
- **A dismissed reporter's rights** (2026-11-07, ADR 0037, migration 0065). An
  access or erasure request finds the reports its subject sent through the public
  link that an office dismissed, by the blind index of their proved email, once
  identity is verified: the request's detail serves them as `public_reports` to the
  DPO and the Legal PoC, and **Reports from the public link** on the Holders tab
  lists them. Access gives a requester with an account their name, email and words
  in the package, and answers a request with no account by mail with each report's
  number, dates and title only; never the office's reason or who dismissed it. On
  an erasure request that has started, an officer erases them
  (`POST /requests/{uuid}/public-reports/erase`): the name, the email and the index
  are blanked, and the number, the words, the reason and who dismissed it stay; a
  legal hold stops it, and **Complete** waits for it. A
  request with no account matching such a report's address is sent its code at
  that address. Claimed reports are not reached, a documented exception.
- **A CERT-In mark made in error can be set aside** (2026-11-07, ADR 0037,
  confirmed by the product owner). A *no* leaves CERT-In alone, and removing the
  by-hand route took away the only way out of a false alarm, which could then
  close only by mailing the board and filing proof of a mail nobody sent. **Not
  reportable to CERT-In** sets the duty aside with a sealed reason, at any time,
  whatever validation says (`POST /breaches/{uuid}/cert-in/not-applicable`). It
  tells nobody. Marking it again brings it back on the same clock; a later *yes*
  does not. A CERT-In duty's events need not cite a determination any more: a
  trigger takes 0034's CHECK's place (migration 0064).
- **Offices as tenants** (ADR 0032): every governance record names its office
  (`rnd`, `hr`); an officer's connection is set to its office and
  PostgreSQL's row-level security refuses every other office's rows; two
  roles, Legal PoC and HR PoC, with their dashboard and tickets for now. The
  administrator names each account's office (`GET /offices`, `office_uuid`
  on `POST /users` and a role change); `/auth/me` carries the session's
  office; an audit row records the office of the record it is about, and an
  officer's trail is filtered on it. The API refuses to start outside
  local/test as a database user no policy binds. Sessions from before the
  change end; everyone signs in once more. Migration 0051.
- **The Legal office's registry** (ADR 0033, part 1): the Legal PoC keeps
  categories of HR activity (`/hr/categories`) and names the processors
  that hold each one's data, what each is to it and who answers for it;
  writes HR purposes and notice templates, each template under a category;
  the administrator assigns HR PoCs to categories on their account pages,
  and an HR PoC sees only those. Each office's purposes and templates are
  its own, in the query as well as by the policies. Each role is held to
  its track's office. The notification feed and a resend keep to the
  reader's office. Migration 0052.
- **Template versions** (ADR 0033, part 2): a Legal office template is
  versioned. The Legal PoC opens version *n* as a draft (a copy of *n-1*),
  writes its locked text with the `{{purposes}}` and `{{description}}`
  slots, lists the purposes an activity may choose and the mandatory ones,
  sets the description's guidance and limit and whether a move to it needs
  re-consent, previews the composed notice with its hash, and approves it:
  every purpose active, every language with both slots, English present.
  Approval hashes each language and the database freezes the version; a
  retired version starts nothing new. The composer that will build each
  activity's notice is in place. The Word importer no longer deletes a
  purpose a template or a version lists. Migration 0053.
- **HR activities** (ADR 0033, part 3): an HR PoC creates an activity in a
  category assigned to them from an approved template version - the
  mandatory purposes always, others as chosen, one description, who signs in
  (`sso` or `otp`) and until when - and it is live in one request: the
  project, its one site under the category's HR system run by the HR PoC,
  its notice composed from the version and published by the state
  machine's new HR transition, and its open link. An activity is upgraded
  to another approved version (a new notice version; the link moves; a
  version flagged for re-consent emails or texts each participant, whose
  consent stands meanwhile) and closed by its HR PoC or Legal. The Legal PoC
  reads every activity, its consents and exports, and the office's audit
  trail; an HR PoC those of their categories. Every project, notice, link,
  consent and export read now carries the caller's office in the query.
- **SSO on employee links** (ADR 0034): a consent link minted `sso` - an HR
  activity's, or an R&D site's - signs a person in through the organisation's
  identity provider (OpenID Connect with PKCE). The account is matched on
  the employee ID it asserts; an employee the register has not met confirms
  a mobile by code and is then created as an active `employee`; an asserted
  address on another account is refused neutrally and audited. The session
  is a data principal's; the date of birth and the notice follow as on any
  link. A provider that does not answer is said to be that, never a bad
  link. A code is never sent on an `sso` link, and the open registration
  form no longer takes an employee ID. Candidates and visitors join the
  person types, and a category names the type its code links give new
  accounts. `SSO_*` settings; `/ready` checks the provider. Migration 0054.
- **Withdrawal reaches the HR holders**: withdrawing on an HR activity emails
  its HR PoC and the respondent of each processor holding the category's
  data, once each, after the withdrawal commits, naming the participant by
  employee ID or principal ID (`hr_withdrawal_notice`). A rights request
  about an HR participant derives her activity's category processors as
  holders (`activity_processor`), answered by the account the category names
  for each, or the activity's HR PoC.
- **Rights requests and breaches by office**: a request is routed on receipt
  by the person's consents - the Legal office's queue, the DPO's, or, when
  nobody can tell (the public form, a stranger, consents with both), the
  shared intake both offices see until one claims it. Signed in with
  consents in both offices, she chooses which, or both: one request to each,
  the same received date. An office transfers a request to the other with a
  reason; the dates do not move, the reason is sealed, the receiving office
  is emailed (`rights_transfer_received`). The Legal PoC holds the Legal
  office's requests, breaches and legal holds with the DPO's powers;
  alerts, the daily list and the dashboard's counts are per office. A legal
  hold names its office and stops erasure for both. Migration 0055.
- **The Legal PoC's and the HR PoC's dashboards** (increment 8): the Legal
  PoC's reads like the DPO's on the Legal office - its requests (with those
  in the shared intake to claim) and breaches - plus live activities, their
  consents and template versions waiting for approval; the Legal PoC logs
  an incident from it. An HR PoC's shows the activities of their
  categories, their consents and a link about to stop taking consent, and
  starts a new activity. The request register filters on the shared intake
  (`intake=true`). Help pages for both roles; the access-control reference
  carries both roles' columns and two HR module pages; the HR track's UAT
  run once against the seed.
- **The shared intake is an office's to see**: a connection that names no
  office no longer reads requests in the shared intake (found by the UAT
  run). Migration 0056.
- **Sign-in as "Light split"** (2026-10-11, chosen from three designs): the
  left 7/12 has SPARC at the top left, the app's name as a kicker, the
  headline on two lines, the line under it, the dotted world map, and three
  cards saying what the app keeps (config `pitch.highlights`); the right 5/12
  is a soft panel with the form on a floating white card - fields with an
  icon tile at the start, a full-width 48 px gradient button, and a quiet
  line of what is true of the app under a rule (config `pitch.trust`).
  On a phone the name heads the card. Both apps.
- **Dashboards closer to the design** (2026-10-11): each figure tile now has
  its trend line - new records per day over the last seven days, from a new
  `trends` field on `GET /dashboard`, scoped like the figures (DPO, admin,
  DCO/RCO, DCO Admin, R&D user). Recent activity is one line per event (what,
  who, when) in the compact `ActivityFeed`. The main button closes the
  banner's row at the right, and the banner's line is one sentence.
- **Role dashboards from the approved design** (2026-10-11): every staff
  dashboard (DPO, administrator, DCO, RCO, DCO Admin, R&D user) opens on a
  greeting banner with the date and the role's main button, four figure
  tiles with coloured hint chips, "Needs attention" (dot, count, Late / Due
  soon / To do tag) beside the consent ring or project stages on a 12-column
  grid, the work lists two to a row (reference, person, state pill), and the
  five latest events. New main buttons: "New consent link" (DCO, RCO) and
  "Register a data source" (DCO Admin, opens the form via ?new=1). Open
  breaches became a five-row list. A temporary ticket holder gets the same
  summary above its tickets; the portal gains a Home page in the same look
  and lands there after sign-in. Shared: `Donut`, `PanelHeader`, the tinted
  `StatTile` and a one-line `BarList`. No trend lines: there is no trend data.
- **Every detail page in the slide-A look** (2026-10-10, from the wireframes
  the user approved): rights request, consent, processor, data source,
  purpose, user account, import batch, collection, notice and notice
  template now open on the breadcrumb, then a summary card (icon, name,
  kicker and status line, actions) over four key facts, then underline tabs
  with icons and counts where the page has sections (data source, import
  and collection stay a single view). Old #anchors still land on the right
  tab. Import and collection's four stat tiles became the fact strip; the
  template's ID card became a Copy ID button in its status line.
- **Detail pages as slide A** (2026-10-10, "Summary card + underline tabs",
  the user's final pick): a project and a breach open on the breadcrumb, then
  a white summary card - gradient icon, name, status line and actions over a
  strip of four key facts with tinted tiles, each opening the records it
  counts - then underline tabs with icons and counts. A project's Overview
  tab has the next step and Project details on the left and the latest
  Activity on the right; "At a glance" no longer repeats the strip's
  figures. My profile (both apps) uses the underline tabs too. Replaces the
  side tabs.
- **Side tabs on detail pages** (2026-10-10, chosen from three detail-page
  looks): a project, a breach and My profile (both apps) show their tabs as
  a white menu down the left - an icon tile per tab, counts at the right,
  the current tab the sidebar's blue pill - with the panel beside it; on a
  phone they stay a scrolling row. Arrow up/down move between them. On the
  breadcrumb row the trail keeps one line and the actions wrap under it.
- **Outlined fields with icon tiles** (2026-10-10, chosen from three form
  styles): every input, select and text area in both apps is a crisp white
  field with a hairline, rounder corners and 40px height, a blue ring on
  focus, a red ring on error, a soft grey when disabled. Email, phone,
  date, password and name fields carry a small blue icon tile at their
  start (red when in error), drawn in CSS so no form changed shape; the
  sign-in screens keep their own icons.
- **Pages open on the trail** (2026-10-10): the icon tile and the
  description line under page titles are gone in both apps, and where a page
  has a breadcrumb its title is for screen readers only - the trail names
  the page and the page's actions share its row. The dashboard keeps its
  greeting card; a page with no trail keeps its title.
- **Pill breadcrumbs** (2026-10-10, chosen from three): every page under
  the dashboard (console) or My consents (portal) opens with a trail of
  small white pills with icons - home, the menu destination, the record -
  chevrons between, the current page a blue pill. Built from the menu, so
  no page sets it; a page's own back link sits at the row's right end.
- **Pill filters and buttons** (2026-10-10, chosen from three styles):
  every list filter is a rounded pill with a small icon disc (picked from
  its label); a filter that is set turns blue and gains an x that clears
  it; the search is a pill too. Buttons are pills: the primary a SPARC
  blue gradient with a soft glow, secondary white, ghost tinting blue on
  hover, danger a soft red that fills on hover.
- **Clean-lines tables** (2026-10-10, chosen from three table styles): every
  table in both apps sits open on the page - no card, no fills, no
  alternating rows - with small capital headings over a firm rule, roomy
  rows split by hairlines, and a blue marker on the row under the pointer.
- **No floating dev buttons** (2026-10-10): the Next.js dev indicator ("N",
  bottom-left) is off in both apps (`devIndicators: false`; errors still
  show), and the TanStack Query devtools button is opt-in through
  `NEXT_PUBLIC_QUERY_DEVTOOLS=1`. Development only - neither was ever in a
  production build.
- **Blue pill sidebar** (2026-10-10, chosen from three mock-ups): every link's
  icon sits on a small tile tinted by its section (blue, violet, teal,
  amber); the current page is a blue gradient pill with white text; a faint
  blue glow at the foot; the Settings menu is a card (the circle and
  "Settings"). "Jump to page" is no longer a box in the sidebar or the phone bar -
  Ctrl/Cmd K still opens it. The blue rails are gone.
- **One SPARC on sign-in** (2026-10-10): the map panel no longer repeats
  the product name - the logo over the form says it once, on every screen
  size. The panel opens with what the product is for (the pitch heading and
  line), then the map, then the tags.
- **Sidebar only** (2026-10-10): no top bar on a desk in either app. The
  sidebar runs full height and carries the logo (with the blue rail) at its
  head, "Jump to page" under it, and at its foot Notifications, Collapse and
  the Settings menu (profile, manual, theme, sign out), which opens upwards.
  A phone keeps a slim bar - menu button, logo, search, account circle -
  since its sidebar is a closed drawer. The top-bar breadcrumb is gone.
- **Line look** (2026-10-10, chosen from three white mock-ups): the sidebar
  and top bar white in both themes, a blue rail on the current page and
  along the top edge; a near-white page with white cards and tables; the
  dashboard banner a white card with a field of blue dots; the sign-in
  panel white with a dotted field and the world as blue dots (India deep
  blue, arcs to Samsung's sites), no rule against the form - the dots fade
  out towards it. Supersedes the Ocean look below.
- **Honeycomb world sign-in** (2026-10-10): the sign-in, MFA, reset and
  sign-up screens of both apps split 7 / 5 - a brand panel with the world
  drawn as hexagons over a faint honeycomb, arcs from Bengaluru to 26 Samsung
  sites worldwide (head office, R&D centres, regional offices; data running
  along them, rings opening from each), India in gold with Karnataka bright
  inside it; the form on the right. All of it is
  decorative and still under reduced motion. `world-hex-data.ts` and
  `world-map.tsx` are shared files.
- **Ocean look** (2026-10-10, chosen from four mock-ups): deep-blue gradient
  sidebar with a soft sky glow and a white current-page pill (same in both
  themes); the top bar in the same blue, left to right, its controls light
  on blue (.ocean-scope); cool blue-grey page; the dashboard opens on a blue
  banner (PageHeader `hero`) with white primary action; figure cards carry a
  coloured gradient icon tile each (blue, amber, teal, violet - StatTile
  `tint`); tables white with a tinted header band and faint alternating rows.
- **Professional palette** (2026-10-10): soft blue-white sidebar with the
  current page a solid COMPASS-blue pill (white text, icon and count); white
  top bar under a thin brand-gradient stripe; cool blue-grey page; white
  cards and tables with lightly tinted header bands and a blue-tinted row
  hover. New tokens --card-head, --table-head, --row-hover, all in the
  contrast test.
- **Grey page, white cards** (2026-10-10): the top bar and sidebar stay
  white (in dark mode too); the page sits straight on a grey background
  (--page-bg) with no panel, border or rounding round it; the cards, figure
  tiles and tables on it are white again, with a light grey table header
  band and no row striping. Supersedes the grey containers below.
- **White frame, grey containers** (2026-10-10): the top bar and sidebar
  are both white with a hairline (current page a grey pill); the page panel
  is white again, and the cards, figure tiles and tables on it are grey,
  with a darker grey header band and alternating rows. Inputs inside them
  stay white. Supersedes the two entries below. The current page in the
  sidebar is a pale blue pill, and the gutter round the page panel is white
  (the tinted background wash is gone), so nothing grey touches the frame.
- **White sidebar, grey page** (2026-10-10): the sidebar is white with a
  hairline and a grey pill for the current page; the top bar keeps the
  indigo. The page panel is grey with white cards and tables on it; table
  headers are a grey band and rows alternate white and grey. Table headers
  and dashboard figure labels use the sidebar's type - Inter, 13px, medium,
  sentence case - instead of small capitals. Supersedes the indigo sidebar
  below.
- **Indigo frame** (2026-10-10): the top bar and sidebar are an indigo
  gradient that deepens into SPARC blue, with a soft violet and cyan light
  and a faint dot grid on the sidebar; the current page is a white pill. The
  top bar shows only SPARC (no "Consent Management" line) and the account
  menu is just the initials circle. Same in both themes; console and portal.
  Supersedes the plain frame below.
- **Plain frame** (2026-10-10): the top bar and sidebar have no colour of
  their own - white (the theme's surface) with a hairline border, square and
  flush; the current page is a soft grey pill with bold text and a blue icon.
  Supersedes the deep-blue and navy versions below.
- **Deep-blue frame, square** (2026-10-10): the top bar and sidebar are
  SPARC deep blue (the sign-in panel's #0e3a6b) instead of navy, flush to
  the edges with no rounded corners; the current page is a white pill with
  blue text.
- **Navy top bar** (2026-10-10), console and portal: a dark rounded bar
  floating over the canvas, lined up with the sidebar; inside it the colour
  tokens are the navy's (`.navy-scope`), so logo, search, buttons and the
  user menu read as on a dark surface.
- **Navy sidebar** (2026-10-10), console and portal: the menu is a dark
  rounded panel floating on the canvas, the current page a bright COMPASS-blue
  pill; collapsed (console), it is an icon rail whose names show in a chip on
  hover or focus. Same colours in light and dark themes (`--sidebar-*`).
- **Reference look across both apps** (2026-10-10,
  [design references](docs/frontend/design-references.md)). Pages sit on one
  white rounded panel over a grey canvas, the header and menu around it; the
  current menu item is a white pill. Every destination's title has an icon
  tile; record tabs are pills in a tray. People in the Users, Consents and
  Rights requests registers have initials avatars; lists end with "Showing
  26-50 of 312" and the page number. The portal gets the same shell and the
  SPARC lockup, and My consents no longer opens on one line per nominee
  action: they are one summary line, and the strip shows three lines until
  asked for more.
- **Console redesign, first pass** (2026-10-10,
  [implementation plan](docs/frontend/implementation-plan.md)). One SPARC
  blue from sign-in to every page (no indigo gradient), the Inter font served
  from the site, solid primary buttons and 36 px fields; a white header with
  the SPARC lockup and a solid sidebar footer. Filters in one compact row
  with the label inside each control, blue once set. Registers with fewer
  columns, one line per cell and one ⋯ menu per row (Data sources, Users,
  Processors, Purposes, Consent links). Dashboards open with four figures per
  role and put *Needs attention* beside the consent and project charts.
  Branded error and loading pages; axe accessibility checks on eight key
  screens, with the findings fixed (activity rows no longer nest a link in a
  button; small links meet the 24 px target). Shared parts reach the portal
  too.
- **Sign-in screens restyled** (2026-10-10), console and portal alike: a
  deep-blue brand panel with the product name (SPARC, or
  `NEXT_PUBLIC_PRODUCT_NAME`), a picture of records flowing into the SPARC
  rose and out through a locked shield, and the app's tags at its foot; a
  white form side under the SPARC logo, with taller rounded fields carrying
  an icon, a centred blue button, the way to the other door beside the title
  (*New user? Register* / *Already have an account? Sign in* on the portal),
  and a *Need Help?* button. Mobile and email sit side by side on sign-up.
- **A DCO's or an RCO's own processors** (2026-10-09, migration 0050,
  [ADR 0030](docs/decisions/0030-a-collection-owner-collects-for-named-processors.md)).
  The administrator says which processors each DCO (third parties) and RCO
  (in-house teams) collects for - one or more - when creating the account or
  on its page (*Collects for* › *Change processors*;
  `PUT /users/{user_uuid}/processors`). Data Sources then shows a DCO or an
  RCO those processors' sources only, names them, and registers new sources
  only under them (chosen for them when there is one); any other source is
  not found to them. A source is assigned only to somebody who collects for
  its processor, and the owner picker offers only them. Cover lends the
  delegator's processors. Existing accounts were filled in from the sources
  they already own.
- **A project's consents on the project** (2026-10-09). The Consent tab
  lists the project's consents - who, at which site, full or partial, how many
  purposes, when - filtered by site and status, each opening its record, with
  *Open in Consents* for the register filtered to the project. The consent
  figures under *At a glance* open that list narrowed to what they count.
- **Filter by project** (2026-10-09) on Approval documents, Consent links and
  Collection sites (`GET /approvals`, `/links` and `/sites` take `project`),
  and Consents now uses the same project picker. Kept in the address bar.
- **Message templates you can find** (2026-10-09). Categories across the top
  with their counts (Sign-in, Accounts, Consent, Rights, Breach, Projects,
  Staff), each with a line on what it holds; a search over name, purpose and
  key; *Sent by* email or SMS; *Words* changed from the default or not; and,
  on a wide screen, an index beside the list that jumps to any message.
- **Registers you can read without editing** (2026-10-09). Users, Processors
  and Data Sources each have a page for one record - the account with how its
  person type changed; the processor with the sources it operates and who
  answers its rights tickets; the source with its processor, who is
  accountable and what it is authoritative for. Names in each register open
  them, beside a **View** button for every reader; **Edit** is on the page for
  those who may. Data Sources filters by **Processor**.
- **Delegation for every staff role but the R&D User** (2026-10-09). The
  administrator can **Delegate my work** and **Arrange cover for someone** -
  whose work, then a colleague in their role. RCO and DCO Admin, offered the
  button before but refused by the server, can now arrange cover too. Cover
  extends access for a DCO or an RCO; for a DPO, a DCO Admin or an
  administrator it records who was covering.
- **Rights requests: a holder's email, and going back from collating**
  (2026-10-08). Every holder now needs an email address - whoever answers is
  emailed the ticket - so a holder is not added or confirmed without one (or
  a registered respondent who signs in), and sending refuses any holder still
  without one; the holders card marks it, with *Add their email*. Before the
  ticket goes, *Change who answers*; after, *Correct their email* sends it
  again to the right address and writes to nobody at the wrong one (an
  outside holder gets a new link). A request moved to collating too soon goes
  *Back to awaiting holders* (or in progress) with a reason - a holder to
  add, more from a holder, other - kept on the audit trail.
- **Consent register filters** (2026-10-08): project, its site, status (full
  - every purpose, partial, declined, withdrawn) and the days a consent was
  given, kept in the address bar.
- **Email test mode** (2026-10-08). `EMAIL_REDIRECT_TO` in `backend/api/.env`,
  for a UAT or test server: every email and every text message goes only to
  up to five configured addresses, by email, with "[TEST]" in the subject and
  a line saying whom it was for; no real recipient, copy or mobile gets
  anything. Production refuses to start with it set; Message templates shows
  a test-mode warning on every message.
- **Copies from the deployment's settings** (2026-10-08). `EMAIL_CC_ADDRESSES`
  in `backend/api/.env`: up to five addresses, comma-separated, copied (Cc) on
  every email that may be copied - the 17 about work between the office, its
  staff and its holders - on top of the office's own Copy to. Never on an
  email with a code, a link or a person's own record (ADR 0029, extended).
  Checked at startup; Message templates says how many there are.
- **The documents, swept against the code** (2026-10-08). Every hand-written
  document was checked against HEAD and brought up to date: counts (324
  operations, 58 tables, 49 migrations, 78 sealed columns, 11 keyed hashes),
  route and module lists, the security documents (the outside holder's ticket
  cookie, the CSRF exception for its routes, nine one-time-code flows, three
  capability-token routes), temporary logins for rights tickets throughout,
  correction no longer a request type, the glossary's new terms, the
  middleware order, the runbook (outside holders, Celery results filling
  Redis), configuration and READMEs. New: six decision records - **0024** how a
  rights holder is reached, **0025** an answer counts once accepted, **0026**
  three kinds of request about everything, **0027** breach contacts from a list,
  **0028** notice templates, **0029** copies and files - and amendment notes on
  0009, 0010, 0013, 0016, 0019, 0021 and 0022; **docs/reviews/README.md**, every
  review's findings with their status, the parked backlog items the documents
  cite, and the open decisions with their owners; a portal help topic for an
  outside holder; and the **UAT pack v1.6** for build 833b58f - 156 cases, a new
  breach area (BRE-01 to BRE-18), the rights cases rewritten for the new
  tickets, RGT-19 retired.
- **Rights tickets for holders outside the console** (2026-10-08, phase 2 of
  the redesign). How a holder is reached is settled as its ticket is sent. A
  colleague with a console login answers in My tasks, as before. A colleague
  inside the organisation (an address on `BREACH_TICKET_EMAIL_DOMAINS`) with
  no login is given a **temporary login**, as a breach ticket's holder is -
  the same role, email and off switch, recorded in the same table - ended
  when the request closes or the ticket is withdrawn or moved, given back if
  it reopens. Anyone outside - a vendor, a processor - is emailed **a link
  and nothing of the request**; on the portal at `/ticket/{token}` they ask
  for a **one-time code** sent to the address on the ticket, which opens it
  for an hour, then read what is asked, the items and what the platform holds
  about the person, write to the office with files, and give their answer,
  which waits for review. A ticket sent to somebody else gets a new link and
  the old one stops working. Two new emails: *Ticket link to an outside
  holder* and *Code to open a ticket*; internal holders' emails now say where
  to answer. **Each holder its own instruction**: the DPO can change what a
  holder's ticket asks before it is sent, starting from the standard words;
  and an erasure ticket lists each item the holder holds and what to do with
  it - erase it, remove the person, keep it until a date, or set it aside.
  Migration 0049; nine new endpoints.
- **Rights tickets, redesigned: a guided path and a review step**
  (2026-10-08). The holders card is a path - find who holds the data, choose
  who answers, send tickets, wait for answers, review answers - over one
  table (holder, state, answer by, last activity, next) and one ticket dialog
  with what the holder was asked, their answer, the messages and what may be
  done now: the main action first, the rest under More. The server says each
  ticket's state in words, whether it is overdue (its date has passed, the
  end of that day) and its moves; the console holds no copy of the rules. A
  holder's answer now waits for the DPO to **accept** it or **send it back**,
  and only an accepted answer counts toward closing the request or an erasure
  being done (migration 0048). A withdrawn ticket can be **reopened** with a
  new date, and a holder found by mistake **removed** before it is sent
  anything. *Escalate* is now **Send final reminder**, offered only once a
  ticket is overdue; overdue tickets are reminded every day. The summary's
  Next points at the holders card while a holder needs the office, and
  *Move to awaiting holders*, which sending tickets does by itself, is no
  longer a button. *My tasks* groups rights tickets into to do, waiting on
  the Privacy Office and done; giving the answer is its own form - what was
  done, what you hold, proof - and writing to the office no longer closes the
  window. Holders are told when the office records or accepts their answer,
  and when a ticket moves away from them. Plain words throughout: no table
  names on screen, *in the console* for *on the portal*. Phase 2 followed the
  same day (the entry above).
- **Log an incident asks what is known so far** (2026-10-08). Eleven
  optional questions under the incident's details: is it a cyber attack
  (Yes - reportable to CERT-In / No / Not known yet; yes creates the CERT-In
  duty at once), where it started, how it was found, systems affected, what
  happened, how much is affected, countries involved, kinds of personal data,
  whose data, our entities involved or affected, and third parties involved -
  all free text but the first. Kept as logged, sealed, shown under the
  breach's Details. Migration 0047; the status-only trigger now holds every
  column but the status.
- **Emails for every module, with copies and files** (2026-10-08).
  `docs/notifications/` is the notification strategy for email: the rules,
  the plan, and one file per module - users, projects, consent, rights,
  breach - giving each email end to end (when, to, CC, attachment, the
  default subject and body, the task and where it is queued from), generated
  from the code. Thirteen new emails: a project submitted (every DPO),
  approved, sent back or closed (its owner, with the reason), a collector
  assigned (the DCO); a rights request arriving from outside (every DPO,
  never her words), a daily list of requests overdue or due within a week,
  a grievance about the DPO (every administrator); a breach duty about to fall
  due and again overdue, once each, checked every five minutes, and a breach
  ticket answered (every DPO); a role changed, console access ended, cover
  arranged (the people concerned). Every email may now carry copies: the
  Privacy Office sets up to five per email in Message templates → Copy to,
  never on one with a code, a link or a person's own record (migration 0046,
  `message_copy`, sealed). Emails may carry files, only what the recipient
  owns: her consent record on the consent receipt, the office's file on a
  rights ticket message to its holder; a rights response stays
  download-only.
- **A breach's people from a list sent to us** (2026-10-07). A breach whose
  people were not on the platform could never close: the notice is owed to
  everyone listed, and nobody could be listed. On People & notices, Add
  people from a list takes one of two CSV templates - people (name, email,
  mobile) or asset IDs (the platform's or the capture tool's, with the
  source code where two sources share one). Check the file counts what it
  would add and names every unreadable row, writing nothing; Add takes the
  rest. Somebody already on the platform is listed as themselves; anybody
  else is kept as a contact of that breach alone - name, email and mobile
  sealed, listed once by blind index - and is sent the notice by email and
  SMS in its own words (no account to point to). People in an asset who
  consented to nothing cannot be traced and are counted. Contacts count
  toward Principals notified like everyone listed, so the duty completes and
  the breach can close. The file is not kept, only its sealed name, hash and
  counts. Migration 0045: `breach_upload`, `breach_contact`;
  `breach_notice_delivery` addresses an account or a contact. Four routes
  under `/breaches/{uuid}/affected/upload` and `/affected/contacts`.
- **Notice templates** (2026-10-07). The DPO writes notices before the
  projects that will use them exist, as many as they like: New notice
  template sits on the DPO's dashboard and at the top of Notices, and the
  templates are listed in Notices' new Templates tab. Each template has a name, the Rule 3 links and
  DPO contact, an audience, purposes from the register and its text in each
  language, under an ID the database mints (`TPL-0007`). Nothing on a template
  is approved or served; it is edited in place and retired, never deleted.
  The DPO gives the ID to the study's R&D User, who on their project chooses
  Use a notice template, looks the ID up to see what it carries, and makes the
  project's own draft notice from it - a copy, with the project's own code and
  nothing approved, then approved and published as usual. The notice shows
  the template it came from; the template's page lists the notices made from
  it, and a later change to the template reaches none of them. Migration
  0044: `notice_template`, `notice_template_purpose`,
  `notice_template_language`, `notice.template_id`. Nine DPO-only routes under
  `/notice-templates`, `GET /notice-templates/by-code/{code}` for whoever brings
  notices, and `POST /projects/{uuid}/notices/from-template`.
- **Documents with a rights request** (2026-10-07). Signed in, a data
  principal can send documents with her request - a proof of who she is, a
  letter, a screenshot: PDF, PNG, JPEG, text or Word, 25 MB each, at most ten,
  while the request is open. The portal sends them once the request is
  recorded, and one refused does not undo it; her request card lists them.
  The DPO sees them under the request text, each downloadable, every download
  on the trail. Migration 0043: `rights_request_attachment`, append-only by
  trigger and grant, the name sealed (FILE_NAME), traced to her for a
  database breach. `POST /me/requests/{uuid}/attachments` (her own, open
  request; checked before the file is stored) and
  `GET /requests/{uuid}/attachments/{attachment_uuid}`.
- **Email: five settings, one designed template, and a document of every
  message** (2026-10-06). Email is configured by `SMTP_SERVER`, `SMTP_PORT`,
  `SMTP_USERNAME`, `SMTP_PASSWORD` and `SENDER_EMAIL`, and nothing else: with
  no server it goes to the local outbox; the port decides the connection
  (465 SSL, 587 STARTTLS - refused if the server cannot - 25 plain); a login
  only when a username is set. Every email is laid out in one template -
  the organisation's header, the subject as its title, the content with
  codes in a highlighted box, links as buttons, headings, lists and small
  print, and a footer - sent as HTML with the plain text beside it, escaped
  throughout; in development each is saved to `var/outbox-html/` to open in a
  browser. A refusal no retry will mend - a wrong login, a 5xx, an untrusted
  certificate - is `EmailRejected` and fails at once; an unreachable or busy
  server is still retried. Production refuses an empty `SMTP_SERVER` or a
  placeholder sender. `scripts/send_test_email.py` sends a sample.
  `docs/email/` explains it all in tables, and `docs/email/messages.md` -
  generated from the code - lists all 25 messages with the task and line
  that send each and where it is queued from.
- **Files kept with an incident** (2026-10-06). Log an incident takes the
  email that reported it, a screenshot, a chat or a log - each marked Email,
  Proof, Chat or Other - and sends them once the incident is logged; the
  breach page's new **Attachments** tab adds more while it is open. PDF, PNG,
  JPEG, text, CSV, .eml, .msg or Word, 25 MB each. Evidence: the name and note
  are sealed, the hash and size kept, and a file is never replaced or removed
  (append-only by trigger and grant); every download is audited and carries
  both hashes. Migration 0042 (`breach_attachment`); routes
  `POST /breaches/{uuid}/attachments` and
  `GET /breaches/{uuid}/attachments/{attachment_uuid}`, the DPO's and hidden.
- **The first thing each role starts, on its dashboard** (2026-10-06): the
  DPO's **Log an incident** - thirty minutes run from first noticed - an R&D
  User's **Register a project** and an administrator's **Provision an
  account**, each opening the same form as its page. The collection roles get
  none: what they begin belongs to a project or a site.
- **The breach register can be searched and filtered** (2026-10-06). Search
  by either reference (INC- or BR-), the title or where it occurred; filter by
  validation, duties overdue or due within 24 hours, recent activity (24
  hours, 7 days, 30 days), and tickets open or past their answer-by; sort by
  the most recent activity or by what is due soonest. The filters are kept in
  the address. The register now carries each incident's `last_activity_at`
  (from the audit trail: the breach, its notices and its tickets) and its
  `tickets_open` and `tickets_overdue`, shown as two new columns.
- **The seed accounts on the console's sign-in page, in development.** With
  `DEV_SHOW_CODES` on, a **Development accounts** panel lists the seed logins
  that are active and still have the seed password, with the password and a
  **Use** button. Checked against each account's current password
  (`GET /dev/seed-accounts`, development only): a changed password or an
  account the seed did not make is never shown. `DEV_SEED_PASSWORD` and
  `DEV_SEED_LOGINS` configure it; `scripts/seed.py` reads the same password.
- **Breach-only logins, and colleagues who follow the same flow (S3-09,
  [ADR 0023](docs/decisions/0023-breach-tickets-and-breach-only-logins.md)).**
  A breach ticket can go to somebody with no console login: the DPO chooses
  **Someone without a console login** and gives a name, an internal email and
  optionally a mobile. Active staff get an ordinary ticket; a data principal's
  account becomes `breach_holder` while the grant lasts; nobody at the address
  gets a new pending account made for the breach. They are sent
  `breach_ticket_access` (reset link and code, naming no breach), set a
  password, sign in with the emailed second factor - always required for this
  role - and land on **My tasks**: tickets, notifications and profile, nothing
  else. A holder can **Add a colleague** with a note while their ticket is
  open; the colleague gets their own ticket under the same domain check and
  lookup, and the adder's answer never says whether an account existed. Access
  ends when the breach closes, when the DPO withdraws the ticket, or when an
  administrator chooses **End temporary access**; `person_type` is never
  touched (since 2026-10-06 the login stays, read only, until an
  administrator removes it - see Changed).
  The role is never given by hand. The Tickets card marks temporary logins and
  their state. Migration 0041 (`breach_holder` enum value;
  `breach_temporary_access`); route `POST /breach-tickets/{uuid}/colleagues`.
- **Breach tickets (S3-08,
  [ADR 0023](docs/decisions/0023-breach-tickets-and-breach-only-logins.md)).**
  The DPO asks the people who must act on a recorded breach: **Assign a
  ticket** to a member of staff on `BREACH_TICKET_EMAIL_DOMAINS`, with an
  instruction and an optional answer-by date. They find it on **Tickets** - the
  breach reference, the instruction and the thread, nothing else from the
  register - write and return it (done, partial or failed); only the DPO closes,
  sends back, withdraws or reopens one, and a breach does not close while a
  ticket is open. Their email names no breach (`breach_ticket_waiting`). One
  ticket per person per breach; every word sealed; the trail carries no words.
  Dashboards count returned and overdue breach tickets and list each holder's
  own. Migration 0040; routes `/breaches/{uuid}/tickets/*` (DPO, hidden) and
  `/breach-tickets/*` (resource `breach_ticket`, OWN).
- **The organisation's board within thirty minutes of first noticed (S3-07,
  [ADR 0022](docs/decisions/0022-an-incident-first-and-a-breach-on-a-yes.md)).**
  Every incident logged now owes the organisation's board a report: a duty
  anchored at first noticed and due `BREACH_ORG_BOARD_MINUTES` (30) later,
  stored then. Validation never touches it. **Brief for the organisation's
  board** drafts what to say - counts, clocks, nobody's name - and prints; the
  DPO records when the board was told and to whom (`reported_to`, sealed,
  required by trigger). It counts on the dashboard and blocks closing like any
  duty. Migration 0039; incidents logged before it have no such duty.
- **An incident first; a breach is recorded on a yes (S3-06,
  [ADR 0022](docs/decisions/0022-an-incident-first-and-a-breach-on-a-yes.md)).**
  "Record a breach" is now **Log an incident**, with an `INC-` reference from
  its own sequence; the determination is presented as **validation**; and the
  first *yes* records the breach - a `BR-` reference in `breach_recording`,
  once, never withdrawn - in the same transaction as the duties it starts.
  Sending the principals' notice is refused until then
  (`breach_not_recorded`); deriving, drafting and the Board's documents are
  not. Principals and the Board are given the BR. Migration 0038 backfills
  existing breaches with a *yes* under their existing `BR-` string.
- **My nominations** has its own page on the portal, and the console's
  navigation opens each role's sidebar with **Your work** - its daily
  destinations in order. Dashboards gained **Approved projects ready to
  collect** (DCO, RCO) and **Waiting for DPO review** (R&D User) (UX review
  2026-10-05).
- Filters the dashboard links need: `GET /requests?due_soon=1`,
  `GET /notices?languages=unapproved`, `GET /users?person=<uuid>`.
- **A person corrects their own name from the profile**, on the portal and
  the console (**Change** beside the name). `PATCH /me` already accepted it; the
  pages now offer it. The name is sealed, stays searchable by part, and the
  change is audited without the name. The rest of correction (S3-05) is
  deferred to a later release.
- **The Board and CERT-In (S3-04).** **Documents for the Board** drafts the
  initial intimation (Rule 7(2)(a)) and the detailed report with all six items
  of 7(2)(b) from the register, at any point, naming what it does not yet hold;
  item (vi), the account of notices, says in words when none has gone. The
  platform never submits: the DPO files through the regulator's channel and
  records the submission with its reference, as for CERT-In's six-hour duty.
  The DPO's dashboard lists every open breach with each duty's clock and counts
  **Breach duties overdue** and **outstanding**. `GET
  /breaches/{uuid}/board/intimation` and `.../board/report`.
- **Notify the people a breach touched (S3-03).** The DPO drafts the five
  things Rule 7(1) requires - filled first from the assessment - and approves
  them; approval is refused while any is empty. Send writes the notice to each
  listed person's account at once (her portal's notifications link to a new
  **Personal data breach notices** page) and queues her email and SMS, which the
  worker sends through the new `breach_notice` junction and records. A resend
  adds only what is missing, an update is a new version sent to everyone, and
  every attempt on every channel is on the record - the account the Board's
  report needs. *Principals notified* completes by delivery and reopens for
  people listed later. Migration 0036; `/breaches/{uuid}/notices`,
  `GET /me/breach-notices`.
- **Who a breach touched, derived (S3-02).** A breach's page derives the
  people it touched from where it happened - everyone in files exported to a
  processor, everyone captured in a data source's assets, or everyone with a
  row in the chosen tables of the platform's own database within a window -
  previews them, and the DPO confirms the list as a revision, leaving out whom
  the records wrongly include and adding by hand whom they cannot show. Nobody
  listed is removed; a later revision adds only the newly found. Processor and
  source derivation read the same holdings relation a rights request reads,
  moved to `db/repositories/holdings.py` and read from both ends. Migration
  0035; `GET/POST /breaches/{uuid}/affected`, `POST .../affected/preview`.
- **The breach register and its duties (S3-01).** There was no breach concept
  at all. The DPO now records a breach as it was noticed - `detected_at`,
  `began_at` and, with a determination of *yes*, `became_aware_at`, all
  entered and never defaulted - and where it occurred. Whether it is a personal
  data breach under s.2(u) is a determination a person records with reasoning,
  never computed from encryption; revisions are new rows. The assessment holds
  every fact Rule 7 asks for, revised by new rows, and per data category whether
  it was sealed and whether its key was exposed. Each statutory duty is its own
  record with a due time stored once: CERT-In six hours from detection (marked
  separately), the Board's initial intimation and the principals' notices
  without delay, the Board's detailed report 72 hours from awareness or the date
  the Board allows. A submission is recorded with the regulator's reference; the
  platform never submits. A breach closes only when determined and every duty is
  done or not applicable. DPO only, and hidden: every other role gets 404.
  Migration 0034; `/breaches`; console **Breaches**;
  [ADR 0021](docs/decisions/0021-a-breach-is-recorded-and-its-duties-tracked-never-submitted.md),
  [breaches.md](docs/domain/breaches.md). "Without delay" is flagged against
  `BREACH_WITHOUT_DELAY_TARGET_HOURS`, left unset until Legal chooses a number.

- **Structure across both apps: tabs, a menu, collapsible cards.** New
  accessible primitives - `Tabs` (arrow keys, one tab stop, the tab kept in
  the address), `Menu` (the menu-button pattern) and `CollapsibleCard`
  (remembered per browser) - with no new dependency. The header gains an
  account menu (profile, help manual, theme, sign out); the console sidebar's
  groups fold away, keeping the group of the current page open; Your account
  is tabbed (Contacts, Active sessions, and in the console Password), with
  sessions as a table naming the device, a "Show all" fold and "End all other
  sessions"; a rights request's clock and path and a project's history fold
  away. The mobile sign-out browser test, which could not reach the sidebar
  drawer, now signs out through the account menu and passes.
- **A help manual in the console and the portal** (`/help`). Laid out like a
  product manual - a numbered table of contents that follows the reader,
  numbered steps, notes and warnings, questions and answers, a glossary, and a
  closing "Have any questions? Contact us" panel with the Privacy Office's
  address from the public `/rights` answer. Every instruction quotes the
  screen's own words as a label. The console's 24 sections open filtered to
  the reader's role; the portal's 15 are written for data principals. Both
  search as you type, work on a phone, and are open without signing in - the
  sign-in pages link to them - and the console's header and command palette
  open it.
- **A backend developer guide** (`docs/backend/`): one folder, in reading
  order, written from the code - the package map, a staff write and a
  public consent traced hop by hop, every security control, how tables are
  created and what the database refuses, adding a feature from migration to
  documented endpoint, and a list of where the code departs today from the
  rules the other documents state.
- **Demo data through the API** (`scripts/seed_demo.py`). After `seed.py`,
  it builds ten and more of everything - staff invited by the administrator
  and activated by their invitation codes, processors, sources, purposes,
  projects with published notices, sites, consent links, data principals who
  register through the links and consent (some in part, one declining, two
  later withdrawing), exports, imports, rights requests, nominations and
  cover - each through its endpoint as the role whose job it is, so the
  permission matrix, sealing and audit apply. The application runs
  in-process; codes are read off the task queue. Runs once per database,
  local/test only.
- **The console finds its way faster.** A command palette (⌘K / Ctrl+K)
  jumps to any page the role has - read from the same `me.nav` the sidebar
  is, so it offers nothing the server did not grant - with the pages visited
  last and a theme and sign-out action. The header gains a breadcrumb, a
  search trigger and a notifications bell, and the desktop sidebar folds to
  a rail of icons, remembered per browser. The sidebar, breadcrumb and
  palette read one list of destinations (`components/layout/nav.ts`).
- **List searches follow the typing.** The shared search box searches once
  typing pauses and at once on Enter, clears with × or Escape, and follows
  the search in force when its chip is removed; Projects now uses it. The
  users register still searches on Enter only - it matches whole contacts,
  and a fragment would only send pieces of someone's email. Data sources no
  longer shows an empty box over a list a link had filtered.
- **The portal narrows her requests.** From six requests up, "Your requests"
  offers All / Open / Closed with counts (open as the server says,
  `closed_at`) and a search by reference, kind or words, done in the browser.
  A jump between a grievance and the request it disputes widens the filter
  when the card it goes to is hidden.
- **Cross-border control, enforced at export (S2-04).** A purpose carried
  `cross_border_permitted` and nothing read it. Each export row now has a
  destination - the processor running its site - and a processor has a
  `location_country`; before anything is written every destination is checked.
  India goes as domestic; abroad goes under s.16 only if the country is not on
  the restricted list and every purpose the people granted permits it; a
  processor with no recorded country is refused, as decided with the product
  owner. One failing destination refuses the whole export (422
  `transfer_refused`, every cause named), audited in its own transaction with
  the processors and none of the people. An export that goes records each
  destination, country and ground on `export_log.transfer_basis`, and each
  `export_line` its processor and country. The Government's list is data the
  DPO keeps - `/restricted-countries`, listed with its notification and lifted
  once, never India, one active listing per country; its contents are Legal's.
  Migration 0032, [ADR 0020](docs/decisions/0020-cross-border-transfer-checked-at-export.md).
  The console's processor form takes a country, the list shows it, and the
  Processors page carries the restricted list for whoever may keep it. The
  seed's processors are in India.
- **Erasure that erases (S2-03).** An erasure decision used to change her
  disposition on `asset_consent` and nothing else; the recording stayed at the
  lab and the platform kept its pointer to it. Applying a decision now
  quarantines at once - out of use, recoverable if the decision was a mistake -
  and an executor (`cmp.domain.rights.erasure`) carries an erase, a redaction
  or a retention past its floor out store by store. The platform never holds
  an asset's bytes, so the stores are the holder's copy, done when the holder
  of the asset's source returns its ticket, and, for an erasure, the
  platform's pointer, `data_asset.storage_ref`, cleared - a redaction keeps
  the asset for the others in it. Every attempt is a row in
  `rights_item_execution`, append-only: done, waiting, failed or held, and
  why, never a value about her. Only when every store is done does the item
  get `executed_at` and her disposition read erased or redacted, which is what
  S2-02's guard reads before a response may be complete. Anything waiting or
  failed is retried by the daily sweep, on every ticket return, and on
  `POST /requests/{uuid}/scope/{item}/execute`, and stays on the request until
  it succeeds. **Legal holds** (`/legal-holds`, DPO only, resource
  `legal_hold`) stop erasure of an asset or a person, with a sealed reason;
  placed once and released once, by trigger, and release carries on at once.
  Consent artefacts, the audit trail, the export files processors were sent
  and the response packages she was given are never touched - the record of
  what happened ([ADR 0019](docs/decisions/0019-erasure-reaches-every-store-but-the-record.md)) -
  and the response says so. Migration 0031. The console's scope card shows
  each store as it stands, with "Try again now" and placing or releasing a hold.
  Backups are not covered: there are none yet (P-03), and whether one holding
  an erased item is scrubbed or left to expire is waiting on Legal.
  `docs/tools/personal-data-scan.py` and `pii-fields-and-endpoints.py` no
  longer drop a module they were not told about.
- **Part of a name finds a person again, without the name leaving its seal.**
  Sealing the names had narrowed the users list, the requests search and the
  audit trail's About picker to whole contacts. Migration 0030 adds
  `full_name_ngrams`, `submitted_name_ngrams` and `nominee_name_ngrams` —
  `text[]` of the keyed hashes of every three-character run, under GIN —
  backfilled by opening each sealed name once through the key service. A search
  asks for every run of the term in one row: three characters up, case, spacing
  and accent composition ignored. What that costs is written beside the field
  map: a set of runs leaks letter statistics a single hash does not, so it is
  three name columns and never a contact; a contact is still matched whole.
- **The key service hashes and answers searches.** `/bulk_hash` hashes the named
  fields of a batch; `/search` says what to look for when the whole value is
  known, `/search_ngram` when part of it is, and a term under three characters
  is refused rather than answered with an empty list. `/bulk_encrypt` gained
  `with_hash` and `with_ngrams`, both off by default. The hashes are the
  platform's to the byte — the labels and the normalisation are a contract
  between the two codebases, so people can still sign in while the service is
  unreachable — under `DKMS_HASH_KEY`, which must equal the API's
  `BLIND_INDEX_KEY` and is refused at startup outside development if it is
  still the example one.
- **The database reference is generated, not written.**
  `docs/tools/generate-schema-docs.py` reads PostgreSQL's catalogues on a
  scratch database replayed from the migration chain and writes the inventory,
  the column and enum references and the source of all eleven diagrams. At
  0030: 32 tables, 426 columns, 42 CHECKs.
- **Personal data is encrypted on its way into the database, and opened only
  where a person reads it.** Every repository write of a column in
  `ENCRYPTED_FIELDS` goes through `seal()` — one call to the key service per
  row, however many columns — and the database holds `SE::…` where the value
  was: names, employee ids, a request in the principal's own words, the
  office's notes and reasons, ticket messages, file names, the address a
  consent came from. Migration 0027 widened those columns to `text`, recreating
  `v_current_consent` around the one it depended on. The API serves the
  ciphertext as stored. Each portal's API client walks every JSON response,
  reads the data type off each envelope, and opens every sealed value in one
  call to its own `/dkms/decrypt` — so no page knows which of its fields are
  sealed, and a table of two hundred rows is one round trip. The backend opens
  a value in exactly four places, each where it hands one to a person: the
  greeting in a message, the contact a ticket goes to, the export CSV, and the
  response package. The key service listens on `32688` at `/bulk_encrypt` and
  `/bulk_decrypt`; its first paths still answer. Walked live: a public rights
  request lands as `SE::` in the row, comes off the wire as `SE::`, and reads
  as the person wrote it on the console page; a staff invitation greets its
  recipient by name.
- **The lookup columns are sealed too, behind a blind index.** `email`,
  `secondary_email`, `mobile`, `username`, the nominee's contacts and a
  request's `submitted_contact` were left plaintext because the platform
  finds rows by them - sign-in, "is this address taken", a code to a mobile,
  a nomination found by the nominee's contact. Each now carries an index
  column beside it, `HMAC-SHA256(normalised value, BLIND_INDEX_KEY)`,
  deterministic so it can be unique-indexed and looked up and opaque without
  the key; every lookup goes through the index and the value itself is
  ciphertext (migration 0028: the columns, a Python backfill, every uniqueness
  rule and the one cross-column trigger moved onto the indexes). Date of birth
  is sealed and the section 9 test moves to `minor_until`, the one date kept
  in the clear. What was given up is partial search (given back by migration
  0030, above): the users list, the requests list and the audit lookup find a
  person by the whole contact, or
  by reference, uuid and project as before, and not by a few letters of a
  name; the fields say so. `scripts/reseal.py` sealed every row written before
  the switch, and `--check` reports zero plaintext.
- **The audit trail carries no words of anybody.** The client address is
  written as its blind index; the invited email is not written (the row's
  `user_id` names the person); the free-text reasons that eight events copied
  into `detail_json` are replaced by `reason_given`, with the reason itself in
  the sealed row it belongs to. A static test fails the build on the next
  string that would carry one ([ADR 0015](docs/decisions/0015-nothing-erasable-in-a-trail-nobody-can-erase.md)).
  Rows from before stand as written: the chain hashes `detail_json`, so
  rewriting them would break the property the trail exists for.
- **Every personal-data endpoint is tested over HTTP, and the build knows
  which ones.** `tests/http/` drives the application through `httpx` with the
  real database: a world is built through the API - purpose, processor,
  project, notice, source, site, link, a principal who registers and
  consents, an export, an import - and then every one of the 159 endpoints
  the documentation lists is called, over the office's rights flow, a
  nominee's, the tickets, the messages, the trail. Each response passes one
  contract: sealed fields are `SE::…` or null, nothing under a contact's name
  looks like an address, and the call is recorded. The last file asserts that
  the ledger covers the documented list, that nothing the suite saw sealed is
  undocumented, and that every sealed column in the database holds only
  ciphertext after all of it. Each portal's API client has the mirror test
  against MSW - a sealed body comes out opened in one call, nothing else
  changes - and a browser spec checks the pages that show people: the API
  answered sealed, the page shows the person. Found on the way and fixed:
  the ticket brief and the contact log copied a person's contacts into jsonb
  in the clear (now the sealed values, opened only for the mail's prose);
  a collection's assets 500ed when the manifest gave no `storage_ref`; the
  audit search still pattern-matched sealed names, finding nothing and
  scanning for it.
- **A key service, and the two layers that use it.** `backend/dkms` is a separate
  FastAPI deployable holding one secret and doing one thing with it:
  `POST /encrypt/bulk` and `POST /decrypt/bulk` take an array of records and a
  mapping of field names to DKMS data types, encrypt only the fields named, and
  pass everything else through. `method` picks the form — `string` for the
  `SE::` prefix, `bytes` for base64 — and both carry the same envelope.
  AES-256-GCM, a key derived per data type by HKDF, and the type bound into the
  ciphertext as additional authenticated data, so a value written as `MOBILE`
  refuses to open as `NAME` rather than returning plausible rubbish. The thread
  pool is real parallelism, because OpenSSL releases the GIL: 15,000 values in
  74 ms across 14 workers, measured. Separate from the platform API on purpose —
  that process holds the database, this one holds the key that makes it
  readable. Installed with `python -m venv` and `pip install -r
  requirements.txt`; 35 tests, including the caller's own example asserted
  verbatim and key rotation walked end to end.
- **`cmp.infrastructure.dkms`**, the platform API's client. Batches a write's
  personal fields into one call rather than one per field, and **fails closed**:
  if the key service cannot be reached the write fails rather than quietly
  storing plaintext. `fields.py` is the field map — which column holds which
  kind of personal data — with a second list naming every personal column that
  *cannot* be encrypted yet and why, so a plaintext column is a decision on the
  record rather than an oversight. Production now refuses to start with
  `DKMS_ENABLED=false`.
- **Decryption in each portal's server layer**, at `/dkms/decrypt`, with a
  `useDecrypted()` hook that decrypts a whole list in one call. The browser
  never holds a key and never learns where the service is: it sends back
  ciphertext the API already served it, which means the permission matrix and
  the scope have already run, and gets plaintext. A page that cannot decrypt
  says so rather than rendering a blank where a name should be.
- **An inventory of the personal data this platform holds.**
  [docs/domain/personal-data.md](docs/domain/personal-data.md) lists every table
  and column that carries something about a person, the four stores that are
  not the database — Redis, the file store, the logs, the messages that leave —
  and all 159 of the 245 API operations that accept or return personal data,
  each with the fields by name and the permission matrix's own answer for who
  may call it. The 20 operations that answer without a session are pulled out
  separately, with what stops each being an oracle. It is a join over
  `openapi.json`, `endpoint_permissions.json` and `schema_inventory.json`, so
  `docs/scripts/personal_data_scan.py` regenerates the endpoint tables; the
  script exits non-zero on a field name it has not been taught to classify,
  which is the one thing a document like this cannot notice on its own.
- **The audit trail can be asked questions.** Filters by data principal,
  member of staff, consent record, processor, data source, project, notice,
  site or rights request (found by name, resolved server-side), by area,
  event, record type, actor role and period, and a free-text search over the
  recorded details; a summary strip (counts by area, event, role and day)
  over the same rows; a CSV export that is itself recorded in the trail; the
  question in the address bar so it can be shared; and an **Audit trail**
  button on consent, project, notice and request pages that arrives
  pre-filtered. The filter vocabulary is served by the API, so a new event or
  table appears in the filters the day it lands; the console's own list of
  tables, eight behind the truth, is gone
  ([audit-trail.md](docs/domain/audit-trail.md)).
- **A nominee can follow the request they raised, to the end.** Section 14
  makes them the person exercising the right, and the request now reads to
  them as it does to the principal: the state, the clock, the path, the
  response and the files released with it, from the nomination card on their
  own account page. Reading is not acting - making another request in her
  name, or disputing a response, still needs the nominee page and a code to a
  contact she recorded. A nomination revoked after it was invoked keeps its
  request in view, marked as no longer in effect. On an incapacity claim the
  principal is acknowledged too. Acceptance now records which account
  accepted (migration 0026), so the nominee is matched by account rather than
  by comparing contact strings
  ([ADR 0014](docs/decisions/0014-a-nominee-follows-the-request-they-raised.md)).
- **A mobile an administrator sets is sent a code.** Creating an account with
  a number, or changing one on the register, now writes to that number:
  `contact_added_for_you` says an administrator added it and carries a code to
  confirm it with, valid for `STAFF_INVITE_TTL_H` hours because nobody is
  waiting at a code box for it. Until the code comes back the number signs
  nobody in, as for any contact. A quota already spent withholds the message
  rather than refusing the edit, and the console says what was sent.
- **The console has the contacts card too.** A member of staff can see which
  of their contacts are confirmed, add or change a mobile, and add a personal
  email, from the console's own account page rather than only from the
  portal's. The routes under `/me` that are about the person rather than about
  being a data principal — the profile, the contacts, the person type — now
  admit any signed-in session; the rest of `/me` stays the data principal's
  ([ADR 0013](docs/decisions/0013-every-account-is-a-data-principal.md)).
- **A member of staff is also a data principal.** Their corporate address
  signs them in on the data-principal portal and through a consent link, with
  a code like anybody's, into a session that acts as a data principal and
  nothing more; the portal says which account is in use. Deactivating a
  member of staff now ends the role and keeps the person: the row becomes a
  data principal, the password goes, `person_type` becomes `ex_employee`, and
  they still reach their own consents and rights ("End staff access" on the
  register).
- **A second email and a mobile, added by the person.** From the account
  page, each confirmed by a code sent to it (`contact_confirmation`) before it
  can sign them in; `PATCH /me`, `POST /me/contacts/code`,
  `POST /me/contact/verify`, `DELETE /me/secondary-email`. An address belongs
  to one account whichever column holds it (migration 0025).
- **Flower, for watching the task queues.** Which tasks ran, on which queue, how
  long they took, which failed and what they raised. Behind a compose profile
  (`--profile monitoring`) and in the dev dependency group, so it is never in
  the runtime image; bound to the loopback and refusing to start without
  `FLOWER_BASIC_AUTH`, because it can revoke and terminate tasks and has no
  roles ([monitoring.md](docs/operations/monitoring.md)).
- **A provisioned staff account now invites its owner.** Creating one sends
  `staff_invitation` to the address on the account: their role in words, a
  link to the reset page with the address filled in, and a code that lasts
  `STAFF_INVITE_TTL_H` hours (48 by default). It is the reset flow's own code,
  so an expired invitation is replaced by "Forgotten your password?" rather
  than by a second mechanism. `POST /users/{uuid}/invite` sends it again while
  the account is pending; the console offers it on the register.
- **Configurable messages.** Every email and SMS the platform sends is a
  named junction with default words per channel; the administrator and the
  DPO edit subject and body from the console's Messages page, with variable
  chips, a preview on sample values, and reset to default. Saves and resets
  are audited. `GET/PUT/DELETE /messages/...` (migration 0024). A message
  cannot be sent except through a junction, and three tests keep the list
  complete ([messages.md](docs/domain/messages.md)).
- Every default message reworded: the code on its own line and in the
  subject, what it is for, how long it lasts, what to do if it was not you;
  SMS bodies written separately and short. `ORGANISATION_NAME` names the
  organisation in them.
- Consent receipts list the purposes agreed to; consent-link codes name the
  project.
- An HTTP SMS transport: a JSON POST with a bearer token to an https gateway
  (`SMS_TRANSPORT=http`, `SMS_HTTP_URL`, `SMS_HTTP_TOKEN`, `SMS_HTTP_SENDER`).
- The CI workflow at the repository root, where GitHub runs it, covering the
  backend, both portals, an OpenAPI freshness check and an asserted image
  smoke test.
- `docs/reviews/2026-09-10-implementation-review.md`: the disposition of the
  external review that found the above, and why the suites had not.
- Redis runs with `noeviction` in the compose file: every key there is state.
- Node 22 required by both portals' `engines`.
- A documentation set under `docs/`: system overview, repository layout,
  domain model, API map, the four workflows, roles and access, local
  development, testing, deployment, runbook, ten architecture decision
  records, a glossary, and this changelog.
- `CONTRIBUTING.md`.

### Changed
- **New incidents stand out on the Breaches page** (2026-11-17). Three
  figures in the dashboard's tiles head the page: reports waiting for an
  office (and how many were escalated), what is new in the register - logged
  or reassigned to this office in the last 24 hours and not validated - and
  breaches with a duty overdue. Each narrows the page to it (`?new=1`,
  `?clock=overdue`). A new incident's row is bold with a blue dot and a New
  mark.
- **What a ticket's answer is called** (2026-11-17). "Did all of it", "Did
  only part of it" and "Could not do it" are now **Completed**, **Partially
  Done** and **Not Applicable**, on rights and breach tickets, in the console,
  the portal, the trail and the office's mail. The stored values and the
  rule are unchanged: only Completed counts as done.
- **Signing in with a contact nobody registered says so** (2026-11-16, ADR
  0040). `POST /auth/otp/request` and `POST /c/{token}/otp` answer
  `404 account_not_found`, and the portal takes the person to sign-up with the
  contact filled in and the reason at the top; from a consent link, sign-up
  comes back to the link. Until now the reply was "if that contact is
  registered, a code has been sent" either way. The limits per contact are
  still counted first, and the refusals of a code are unchanged.
- **The organisation sign-in's stand-in follows the browser** (2026-11-16).
  With `SSO_MOCK` on, the stand-in's page and its way back are paths, so an
  `sso` link works where the portal is opened by IP or through the relay, and
  an address already on an account signs that account in.
- **A pop-up asks about unsaved changes only when there are some**
  (2026-11-12). The Respondents window after a respondent was added, and a
  ticket after it was sent back or a move was cancelled, went on saying "You
  have changes that are not saved". Each form that finishes and leaves its
  window open now answers for its own fields (`useDialogPart`), so one form
  finishing does not hide another's half-typed words; the consent-link panel
  asks in its own words before a link shown once is lost (`useDialogHold`).
- **The portal no longer offers "Download your data"** on a rights request
  (2026-11-12). The answer is read on the page and in the mail; files released
  with it are still downloaded there. The response mail says so.
- **A CERT-In mark is set aside whatever validation says** (2026-11-07, the
  product owner's answer, ADR 0037). It was first allowed only once the latest
  validation was *no*; 409 `cert_in_not_validated_no` is gone, and a mark made
  again cites no determination.
- **Try again tries only a version's own addresses** (2026-11-07, ADR 0037): those
  it has not reached, a mail lost, or one never queued. An address added to the
  list since is reached by a new version, not by Try again, and an empty list no
  longer refuses the press (no 409 `no_board_recipients` here).
- **Finalising a report takes a body** (2026-11-07, ADR 0037):
  `{recipients, extra}`, whom to send to. An empty body, or none, is 422. New
  refusals: 409 `recipient_not_listed` and `recipient_mandatory`, 422 on
  `recipients` and on `extra.N.email`; an empty list with an address added is
  allowed. A client of the old call has to change.
- **A yes finds what was done while a no had set a duty aside** (2026-11-07, ADR
  0037, the product owner's answer). The board's own report that reached it
  completes the board's duty at the *yes*, without Try again, from the first
  version that has run its course and reached somebody; a regulator's report
  filed meanwhile completes its duty from the first filing recorded. Nothing is
  mailed.
- **Taking an address off the board's list, and adding one, mail both officers**
  (2026-11-07, ADR 0037), and are refused while the broker is down (503); a
  mandatory entry cannot be taken off (409 `recipient_mandatory`), and a name
  carrying the sealed prefix is refused (422 on `full_name`).
- **The shared intake is read a page at a time** (2026-11-07, ADR 0037).
  `GET /breaches/intake` now answers `{items, total, limit, offset}`, the oldest
  first, each report by who sent it and its title, and
  `GET /breaches/intake/{report_uuid}` reads one in full. Served whole, about a
  hundred long reports passed what the console could open at once, and every
  report showed sealed. A client of the old list has to change.
- **The organisation's board's duty starts at a validation of yes** (ADR 0037),
  thirty minutes from it, not on logging, and a later *no* sets it aside: a junk
  incident can close. The platform now mails the board, reversing ADR 0022's
  clause; it still never submits to a regulator (ADR 0021).
- **Finding people no longer offers the platform's tables**, and "who it
  touched" reads "Affected people" on the card and the people affected elsewhere.
- **Lists of people arrive as Excel**, from a template; a CSV is still taken.
- **Three requests, about everything** (DPO, 2026-10-07). A new rights
  request is access, erasure or a grievance - correction is no longer offered
  on any form or channel, nor as a reclassification; a correction to a name is
  made from the account. A request is about everything held on the person:
  the portal's consent picker and "Ask about this consent" are gone, and the
  API refuses `consent_uuid` on a new request. Requests made before - a
  correction, or one confined to a consent - are shown and handled to the end
  as they were.
- **The request page, for the DPO** (2026-10-07). Refusing at step 4 is a
  button that says what it does ("Refuse this request", with the reason it
  asks for), not a grey line of text. The next step - In progress and the
  other moves - comes straight after classification, before the holders, and
  the summary's next move links to it; the response card has its own group.
- **A breach's page is in tabs, like a project's.** It had grown to eight
  cards in one column. Closing it - with what still stands in the way - now
  sits at the top beside its details; the work is in tabs in the order it
  runs: Duties (the default), Validation, People & notices, Tickets,
  Assessment, and a new Activity tab with every close and reopening. Duties
  and Tickets turn red when something there is late; a prompt leads to
  Validation until it is done; `#tickets`, `#notices` and the other old
  addresses open the right tab. On a phone the details follow the tabs, and
  every tab row now scrolls its selected tab into view.
- **A breach-only login stays, read only, when the holder's part is over**
  (decided 2026-10-06, amending ADR 0023's BD-16). When the breach closes or
  the DPO withdraws a holder's ticket, the grant ends but the account is left
  as it is: they can still sign in and read their ticket, and every write is
  refused as before. A person with another role keeps it. The Tickets card
  shows **Temporary login · read only**; asking a kept login again sends the
  "ticket waiting" email. The administrator's **End temporary access** is the
  one off switch: it puts the account back (switched off if made for the
  breach, `data_subject` otherwise), clears the password and revokes the
  sessions. The after-commit async hooks S3-09 added for revocation are gone
  again; the users route revokes after its commit, as for any deactivation. The
  access email (`breach_ticket_access`) says so: "When the matter is closed you
  can still read the ticket, but no longer answer it", in place of "The access
  ends when the matter is closed".
- **The UX review of 2026-10-05, package 4: records lead with where they
  stand.** The project page is one workspace - the next move and its blockers
  beside the project's details, then tabs for Overview, Setup, Consent,
  Collections & exchanges (new: the project's collections and exports) and
  Activity; each action once, on its card; old `#sites`/`#notices` links still
  land, and register rows open the project at their card. A rights request
  opens on its due date, current step, who has it and the next move, with the
  cards grouped beneath and Clock and path folded. On the portal, My requests
  cards are summaries until "Show details", a response ready to download
  showing either way.
- **The UX review of 2026-10-05, packages 1-3 and 5.** Truthful states (four
  consent states counted apart; subtle text at 4.5:1 in both themes; buttons
  that name the act); links that open what they name (filtered dashboard
  rows, a requester's account, a request's or consent's own card); back that
  returns where you were (`?from=`, the row you opened, Help's way back);
  dialogs that keep typing; per-role navigation and urgency-ordered queues;
  and the wording table - see `docs/frontend/best-practices.md` §18 and
  `docs/domain/roles-and-access.md`.
- **Routers no longer write or audit.** Writes and audit rows moved into
  domain services and SQL into repositories; `test_layer_boundaries.py`
  holds the line (review ARCH-5).
- **Lists keep their filters and page in the URL** (UX-5); a transition
  refreshes the notice it published (ARCH-3); the type contract catches
  removed and newly nullable fields (ARCH-2); the 93 files the portals share
  cannot drift apart (ARCH-4, the guard; the package is a tooling decision).
- **"Use an existing notice" offers every approved notice.** An R&D User was
  offered only notices on projects they had created, so a researcher's first
  study could never start from text the Privacy Office had approved for a
  colleague's - and the copy route answered 404 for a colleague's notice.
  `GET /notices/copy-sources` lists every approved or published notice, from
  every project, for the DPO and R&D Users, with only what the picker shows
  and without the old 100-per-status cap; copying accepts such a source
  outside the caller's scope. Drafts stay their project's own, the copy still
  brings no legal approval, and nothing else an R&D User reads widens.
- **The documents catch up with the key service.** Most of `docs/` had last
  been read for content before sealing existed; the move into `docs/` changed
  paths, not words. Every document was checked against the code at `daca825`
  and brought level: four services where three were drawn, 30 migrations,
  port 32688, the database named `cmp`, where sealing happens in a request and
  in a transaction, what the portals open, and every setting the four
  processes read. New: ADRs [0016](docs/decisions/0016-personal-data-sealed-by-a-separate-key-service.md)
  (the key service), [0017](docs/decisions/0017-lookup-by-keyed-hash-and-name-ngrams.md)
  (keyed hashes and name n-grams) and [0018](docs/decisions/0018-pip-and-a-virtualenv-no-containers.md)
  (no containers), with dated amendments to 0001, 0002, 0005, 0007, 0012 and
  0013; [docs/security/encryption-at-rest.md](docs/security/encryption-at-rest.md);
  and [docs/dkms/adding-a-personal-field.md](docs/dkms/adding-a-personal-field.md),
  the nine places a new personal column touches. The superseded coverage plan
  and the frontend decryption stub are removed, and the restructure runbook is
  in `docs/history/`. Where a document found the code short of its own
  intent - the portals' decrypt route, `reseal.py` and the append-only
  triggers, the worker's key-service request - it says so and marks it under
  review.
- **The keyed-hash columns are called `*_hash`.** 0028 named them `*_idx`, which
  described what an index is built on and hid what the column holds, and six
  ordinary btree indexes end in `_idx` too. Migration 0029 renames the eight
  columns, the indexes that quote them and the one trigger function whose body
  does; same values, same uniqueness, no backfill. A test holds `BLIND_INDEXED`
  and the migration together.
- **`/ready` reports the key service.** Nothing personal can be written or read
  without it, and no message can be addressed, so an API that cannot reach it
  is not ready. The `encryption` check names the URL and the reason.
- **Each portal decrypts with the key service `DKMS_URL` names, and only that
  one.** There is no fallback to a local instance: the service that opens a
  value is the one that sealed it. Unset, the route answers 503 and the log says
  what to set.
- **Only the contract travels to the key service.** `{data, key, method}` and
  nothing beyond it, from the API's request path and from both portals, so any
  service that implements the contract can stand behind this one. Only values
  needing the work are sent: an already sealed value is held back from an
  encrypt, only sealed values go to a decrypt, and a value that comes back
  unchanged is reported naming its field. The worker's synchronous path still
  sends `on_error`; see [docs/dkms/backend-api.md](docs/dkms/backend-api.md).
- `PUBLIC_BASE_URL` defaults to port 3001, the portal, in the setting and in
  `.env.example`. At 3000 every link the API put in a message to a person
  landed on the console, which has none of those pages.
- **The API is installed with `pip`, and nothing ships as a container.** `uv`
  and its lockfile are gone; `backend/api/requirements.txt` carries the runtime
  pinned to the exact versions the lockfile held on the day of the change, so
  nothing moved version in the move, and `requirements-dev.txt` adds the suite,
  the tools and the project itself editable. `pyproject.toml` keeps every
  `[tool.*]` block and reads its dependencies from `requirements.txt`, so there
  is one list. The Dockerfiles for all three deployables, the compose stack, the
  nginx configuration and the `.dockerignore` files are removed; the two
  documents that described deploying them are in `docs/history/`. One Docker
  file remains, `backend/api/dev-services.yml`, and it starts PostgreSQL and
  Redis and nothing else — it exists because the machine this is developed on
  has no other PostgreSQL, and it is written to adopt the database that already
  exists rather than start an empty one beside it. Three comments that said the
  proxy enforced the body-size cap now say the application does, because it
  does. Verified under `venv` + `pip` alone: 1154 backend tests, lint, format
  and types all pass. `.github/workflows/ci.yml` still installs with `uv` and
  builds the deleted image; the corrected file is `docs/tools/ci.yml.proposed`.
- **The repository is three layers.** `backend/` holds everything the server
  does — the platform API (was `cmp_backend`) and the key service (was
  `cmp_dkms`). `frontend/` holds everything the browser does — the staff console
  (was `cmp_internal_ui`) and the data-principal portal (was `cmp_public_ui`).
  `docs/` holds every document: the API's seventeen internal documents that sat
  under `cmp_backend/docs/`, and the three reference trees — `api_docs/`,
  `database_schema/`, `api_access_control/` — that sat at the root looking like
  projects, now `docs/reference/{api,database,access-control}/`. The generators
  are in `docs/tools/`, joined by `check-links.py`, which asserts every relative
  link in every document resolves (555 of them do). Nothing inside any service
  changed: every project already resolved its own paths, so the whole move was
  four `git mv`s and seven files that pointed between projects. All four suites
  match their pre-move counts. `.github/workflows/ci.yml` still names the old
  paths — that file cannot be pushed from the environment the work was done in;
  the nine changes are in `docs/tools/ci-paths.md`.
- **The interactive API docs load again.** `/docs` and `/redoc` are documents
  that fetch Swagger UI from a CDN and start it with an inline script, and the
  API's `default-src 'none'` blocked every part of that, so the page rendered
  empty with four policy violations in the browser console. The middleware's
  own docstring had claimed the docs were an exception; now they are, narrowly
  — those two paths, the sources that page actually loads, and nothing else.
  Every other response keeps the strict policy, and the docs do not exist in
  production at all.
- **Either portal's dev server can be reached by IP.** `DEV_ORIGINS` adds
  origins to `allowedDevOrigins`, for testing from another machine on the
  network, where the address differs per machine and cannot be committed.
- **A notice has no maximum length any more.** The rendition a data principal
  reads was capped at 20,000 characters, which is not what its column holds —
  `notice_language.rendered_text` is `text` — but a number somebody chose. A
  fiduciary running many purposes across several recipients writes a long
  notice because section 5 requires it to, and refusing that is refusing the
  lawful document. The floor stays: an empty rendition is still nothing, and
  publication still refuses a notice without one. What bounds it now is the
  request body limit, which is the honest place for it.
- **A project cannot be approved while its purposes are unactivated.** The
  purposes an uploaded document creates arrive as drafts and only the Privacy
  Office activates them. Nothing checked for that outside publication, which
  happens inside the officer's own approval: so the author submitted, the
  officer was told the one thing in the way was the language, approved the
  language, was offered the move as allowed, and the move then failed from
  inside the transaction on a purpose no screen had named. It is now a
  requirement on the approval, which turns that into a disabled button with a
  sentence, and on a project submitted before this landed into a 409 rather
  than an error after the click. The submission is deliberately left alone:
  the author cannot activate a purpose, so blocking them there would park the
  project in a draft they cannot leave, waiting on a review nobody has asked
  for yet.
- **The dead ends are gone.** Registering a project opens it, rather than
  closing onto a list with a toast telling you to do something on a page you
  are not on. A notice's breadcrumb returns to its own project instead of to
  every notice, which needed the project on the notice response. The empty
  states that said there was nothing and offered nothing - collection sites,
  the notice's purposes, its renditions - carry the control that fills them.
  The three messages naming a place in bold now say whose job it is, since
  the reader often cannot do it themselves and two of those places are not in
  their navigation. And one thing has one name: what the dashboard called a
  translation awaiting approval is notice text awaiting approval, which is
  what the notice calls it and what the button does.
- **The Privacy Office composes a notice; the R&D User brings one.** Seven
  routes moved: writing a notice from nothing, editing its wording, attaching,
  narrowing or removing a purpose, and writing the text of a rendition are the
  office's. The author keeps the three that matter to them - upload the
  filled-in document, upload a corrected one, or start from a notice the office
  has approved - and the console offers those two in that order, with
  composing gone from their view. The copy picker widens from published notices
  to approved ones as well, since a notice written as a model is never
  published, and approved means the office signed its text off.
- **The officer activates a purpose from the notice that carries it.** The
  publication checklist named a purpose code and stopped there, and the only
  control that acted on it was a row in the purposes register, reached by a
  different route and filtered by hand, nine times for one imported document.
  Each draft purpose now carries its own control on the notice, and every
  blocking line links to the card that clears it. The decisions stay separate,
  because what is signed off is each purpose and one control over the set would
  be a click rather than a review.
- **Every blocker is reported, not only the first.** A transition that cannot
  run now lists all of its unmet requirements. Clearing one to be told about the
  next reads as the system inventing objections, when the list was always there.
- **The officer's draft queue is work they can do.** It listed every draft with
  the action "Review and publish the notice", and following that row landed on a
  project whose card reads "There is nothing for your role to do at this stage",
  because the only move out of draft is the author's. It now lists only the
  drafts whose purposes are not activated, which is the one thing there that is
  theirs, and says so. Nobody is waiting on it, so it stays a queue rather than
  becoming a row in **Needs you today**.

- **A consent link now authenticates rather than enrols.** The first step asks
  for one contact - mobile by default, email instead - and confirms it with a
  code, where it used to take a name, a mobile and an email and create an
  account from them. The artefact is bound to a data principal who already
  exists and can therefore find it, read it and withdraw it. Somebody without
  an account is linked to sign-up carrying the consent link, and returns to it
  signed in. A code is sent only to a contact on the register, while the reply
  stays the same sentence either way, so the form cannot be used to ask whether
  a number is registered.
- The three low-level design documents moved from `LLD/` to `docs/history/`
  with banners stating what they describe and when.
- `backend/api/openapi.json` regenerated from the running application.
- Every README and backend document brought up to the current counts, the
  22-migration chain, Node 22, the two portals and the rights module.

### Removed
- **`POST /breaches/{uuid}/obligations/{duty}/complete`**: a regulator's duty
  completes only by filing a report with both proofs.

### Fixed
- **An employee consent link works before the organisation's sign-in is
  connected** (2026-11-17, ADR 0044). A link made for employees ended at "we
  could not sign you in with your organisation account" on any server
  without `SSO_ENABLED`. It now takes the normal route there - the short form
  for a new person, a one-time code to sign in - and asks for the
  organisation account again, unchanged, once the sign-in is switched on.
- **Copy link copies** (2026-11-16). Over plain http by address a browser has
  no clipboard API. The Breach settings button called it directly and copied
  nothing; the consent link buttons fell back to the older route, which took
  nothing inside a dialog (the hidden field sat outside it and never held the
  selection), and said "Copied" regardless. All go through `copyText`, which
  puts its field inside the open dialog, and each says so when the browser
  refuses.
- **"End staff access" on an account not yet signed in** (2026-11-12). An
  invited account whose password had not been set showed the button and, when
  it was pressed, was activated instead of ended: the console took anything
  not `active` for already ended. It ends the access now, and asks first.
- **A ticket's reminder line named its respondent in ciphertext**
  (2026-11-12). "Reminder sent to ..." and "Sent to ... instead", on a rights
  ticket's messages, carried the sealed name as stored. The name is opened
  before the line is written. Lines written before this keep the old text:
  the thread is not edited.
- **What the review of the six answers' build found** (2026-11-08, 285d077; ADR 0037,
  [breaches.md](docs/domain/breaches.md#open-questions) for what it left open):
  - An account's own email finds, packages and erases dismissed reports only once proved; never beside a mobile proved alone, as a nominee's account is made. (Its reading of an account with neither stamp as one from before the stamps is gone since 0923a5b, below.)
  - `incident_report.reporter_erased` carries the rights request's office, so the other office's trail no longer shows the request, its subject and who erased.
  - 0064's way down is refused also once a sender left a listed entry out of a version, which 0063's Try again would have mailed.
  - A held report to CERT-In whose addressees were all taken off the list is recorded withheld (`why: nobody_on_the_list`), not released; the withheld label reads "Report held for the board not sent at the validation".
  - Try again on any version of the board's report, and the worker after any outcome, read every version oldest first, so the duty is done from the first that has run its course and reached the board after a key-service failure at the *yes*, a version still sending passed over; Try again's completion is `by: try_again`, with the presser as actor.
  - `GET /requests/{uuid}` serves `code_channel` to the DPO and the Legal PoC: whether a code can go to a channel already held, a dismissed report's address included; never the address.
  - A no-account erasure answered before anybody erased says each report still carries the name and email, and says what is kept only once one was erased.
  - `POST /rights/requests/verify` answers a spent budget of tries and a code of four to ten digits other than six as a wrong code (400 `otp_invalid`), not 429 (the limit per address still is), so tries no longer tell a dismissed reporter from a stranger; a malformed body (fewer than four or more than ten digits, not digits, a reference shorter than six or longer than 24 characters) is 422 `validation_failed` for every caller alike.
  - A legal hold on any account the contact of a no-account request is on stops the erasure of its dismissed reports.
  - `complete_blocked_by` tells the administrator, on a request about the office, that only the DPO or the Legal office can take the name and email off, not to use a card they do not have.
  - A request with no account is answered with no account link, by mail and by text: "this message is our answer"; the `rights_response` text default no longer says "Sign in to read the full response."
- **What the second review of that build found** (2026-11-08, 0923a5b and ef0f0cc;
  [authentication.md](docs/security/authentication.md#what-a-code-proves),
  [breaches.md](docs/domain/breaches.md#open-questions) for what it left open):
  - An account's email finds, packages and erases dismissed reports only once a code sent to it came back (`email_verified_at`), its second email once its own code did; an account with neither stamp is no longer read as one from before the stamps, a reading anybody could reach by changing the mobile or leaving a sign-up unfinished. Nothing was backfilled, so an account whose email no stamping flow has reached finds nothing by it until one does.
  - Every code accepted for an account's own contact stamps what it went to and nothing else: a password reset and the staff and breach holder invitations, and the staff second factor, stamp the email; a sign-in by code and a consent link's code stamp the contact typed (a second email, never the first); a nomination on an account already there stamps its own email or mobile only, and nothing when where the code went is unknown. (The stamp on an account already there, and the record of where the code went, are gone since 32d483a, below.)
  - A sign-in code is bound to the contact it went to: typed with another contact of the same account it is refused as a wrong code is (400 `otp_invalid`), so a code to the mobile no longer proves the email.
  - A request with no proved address to look by says nothing was looked for ("No email address proved to be the requester's is held, so nothing was looked for."), not that no report carries the email, and its erasure answers 409 `no_proved_email` instead of erasing by nothing.
  - **Send a code** and **Confirm** on a request with no account are the DPO's and the Legal PoC's: anybody else gets 403 `officers_only`, the same whether or not the contact sent a dismissed report, where Send a code told the administrator 200 or 422, and Confirm's fifth wrong code 429.
  - The public form's reply says the code went to "the contact we hold for you", not to the contact typed.
  - The public form's verify and an officer's **Confirm** stamp nothing on the account (ef0f0cc, reversing 0923a5b): the code proves the requester holds the address, and an account carrying somebody else's address, a nominee's, would otherwise have found that person's reports after they answered their own code.
- **What the third review of that build found** (2026-11-08, 32d483a;
  [authentication.md](docs/security/authentication.md#what-a-code-proves),
  [breaches.md](docs/domain/breaches.md#open-questions) for what it left open):
  - A nomination accepted stamps only a nominee account it makes, with the contact the code went to; an account already there is linked to the nomination and stamped with nothing. That account is the one `users.by_contact` finds, which may carry somebody else's address unproved, so the address's owner accepting by it stamped it there (0923a5b), and that account's requests then found the owner's dismissed reports. The link itself is open.
  - A nomination's code is issued under the nomination and the contact it goes to, replacing the other contact's in the same write, so one code is live and accepting or declining knows the contact from where the code lived. A record of the contact kept beside the code let two requests at once leave the mobile's code live with "email" recorded, and accepting stamped an email no code had reached. A code issued under the nomination alone before this is refused once.
  - A code of the wrong length and a spent budget of five tries answer as a wrong code, 400 `otp_invalid` "Invalid or expired code", on `POST /auth/otp/verify`, `/c/{token}/otp/verify`, `/auth/password/reset/confirm`, `/rights/nominee/requests` and `/auth/register/verify` (there on the field of the medium until bd6cef1, below): "Invalid code" came only for a contact somebody holds, and the fifth try's 429 "Too many incorrect attempts" only where a code had been sent, so both said whom the register knows. The limit per address is the 429 that remains; a consent link's tries never answer 429.
  - The reports overview serves why the first *yes* withheld a version of the report to CERT-In (`mail.withheld_because`: `cert_in_set_aside` or `nobody_on_the_list`), from that version's `breach.report_withheld` row, so the reason no longer depends on the list as it stands, which an address put back or taken off since had changed.
  - The docs name every path that still stamps an address typed into somebody else's account: a sign-in by it, and a consent link's code to it, which stamps even a sign-up nobody finished and lets it be finished; the attachment of a public-form request and the nomination's link remain (Open question on `users.by_contact`). They also say that a request's verification fields tell the administrator what the trail does.
- **What the fourth review of that build found** (2026-11-08, bd6cef1;
  [authentication.md](docs/security/authentication.md#one-time-codes)):
  - `POST /auth/register/verify` answers every refusal as it answers a mobile nobody holds, 400 `otp_invalid` "Invalid or expired code" on `mobile_code`: an account that cannot finish a sign-up (a member of staff's, or a suspended or deactivated one), one with nothing left to answer, a code left out for a contact still waiting, and a wrong code, one of the wrong length or a spent budget for either contact. A code left out was a 422 "Enter the code we sent to your email as well", before any code was checked, and a refusal came on the field of the contact waiting (`email_code` when only the email was), so the answers told an unfinished sign-up and every account whose email had not answered from a stranger. (`POST /auth/register` still tells an unfinished sign-up from a new mobile, through an email already taken and through where its codes go: the sixth review, below.) Every code waiting is still checked before any is spent.
  - Its failures count against the address (`sign_up_fail_ip`, 30 in fifteen minutes, as at the sign-in and the reset), and that limit is its only 429; once an address has spent it, even the right codes are refused until the window passes. Nothing limited the asking before.
  - `POST /rights/nominee/requests` takes its code as every other code route does, four to ten digits, so a code that is not digits is the schema's 422 `validation_failed`, before anything is looked up, not the neutral 400.
  - The docs no longer say that `POST /auth/register` answers a contact already on an account as it answers a new one: that is 409 `contact_taken`, naming the field, by product decision; a sign-up never finished answers 202, as a new contact does (a data principal's only, since 7bdb710, below), though not always alike (the sixth review, below).
  - Where a cancelled code now reads as any refused one, each page says to everybody that a code stops working once it expires or after five wrong tries, and offers a new one: **Send the codes again** and **Change the details** on the portal's sign-up step (the second gone since 1f9fa41, below), **Send me a new code** and **Change the details** on the nominee's page, which keeps the request and its evidence (67b3dc0), and **Send a new code** on the console's reset and invitation page (a7bf92c). The sign-up step no longer says "if those details are new to us" or calls its codes sign-in codes.
- **What the fifth review of that build found** (2026-11-08, 7bdb710 and 1f9fa41;
  [authentication.md](docs/security/authentication.md#one-time-codes),
  [breaches.md](docs/domain/breaches.md#open-questions) for what it left open):
  - `POST /auth/register` refuses a child's date of birth before it looks the contact up: the same 422 `minor_not_permitted` on `dob` for a contact nobody holds, a data principal's sign-up never finished and any account, with nothing sent or written. Checked after the lookup, a child's date answered 202 for an unfinished sign-up, 422 for a contact nobody holds and 409 for an account, so it told an unfinished sign-up from a stranger, as finishing one had until bd6cef1. The limit per contact still comes first.
  - Only a data principal's unfinished sign-up is resumed. A contact on a member of staff's account still `pending` its first password, or on a breach holder's temporary login, answers 409 `contact_taken`, naming the field, as any account does, and nothing is sent to it; before, it answered 202 and mailed or texted that person sign-up codes they never asked for and no sign-up could use.
  - `POST /rights/nominee/requests` checks the code before anything about the request and spends it only once the request is accepted: a kind the office does not take, a right the nomination did not include and an event other than death or incapacity are each a 422 on its own field and leave the code for the next try. Spent first, as it was, the right code then answered "Invalid or expired code". Of two requests at once with one code, one is recorded.
  - The portal's sign-up step no longer offers **Change the details** (1f9fa41): details given again resume the sign-up and its codes go to the contacts it was first given, so the step named a corrected contact no code went to, and a corrected mobile never finished. It says the codes go to the contacts given when the sign-up began, and with a mobile alone keeps an optional box for the code to an email given then. A sign-up begun with a mistyped contact still cannot be corrected, nor an email added to one begun with a mobile alone (open; the sixth review, below).
  - The docs say that finishing a sign-up checks every code without spending it and discards them once all have passed, so it is not one atomic check-and-consume and two finishes at once with the right pair can both open a session; that the login lockout is keyed on the account; and, in the runbook, the Redis keys the code uses (`lfail:u:<uuid>` and `lock:u:<uuid>`, which a password reset clears, and `rate:subject_otp:<keyed hash>`, the hash from `contact_key()`), where it named `rate:login:<email>` and `rate:otp_request:<contact>`, which do not exist.
- **What the sixth review of that build found** (2026-11-08, at 384b426; no product
  code changed, by decision: documentation, and tests in 28b9852;
  [authentication.md](docs/security/authentication.md#one-time-codes),
  [breaches.md](docs/domain/breaches.md#open-questions) for what it left open):
  - The docs no longer say that `POST /auth/register` says nothing of a sign-up left unfinished. The email is looked up only when the mobile matches nobody, so with an email already on another account - a member of staff's, or the caller's own finished account - a data principal's unfinished sign-up's mobile answers 202 and is resumed without the email being looked at, where a new mobile answers 409 `contact_taken` on `email`, and an account's mobile 409 on `mobile`. And a resumed sign-up's codes go to the contacts it was first given, so an email the caller holds gets a code when the mobile is new and none when it is somebody's unfinished sign-up, behind the same 202. Both come from a resume that ignores the contacts typed now, and are recorded with that open question, not fixed.
  - An email added when resuming a sign-up begun with a mobile alone is neither stored nor sent a code, while the sign-up step says a code has gone to it and will not confirm until its box holds six digits; the server asks no code of it, and the account opens without that email. Recorded with the same open question and in the runbook's row for a code that never arrives.
  - The docs no longer say that a member of staff or a breach holder still `pending` a password has "not the portal" as a way in: their way into the console is the invitation or a password reset, and like any account they can sign in to the portal by a code, as a data principal, which is what the sign-up page's notice on that 409 offers.
  - Two tests hold what the fifth review's nominee change promised (28b9852): a wrong code sent with a right the nomination did not include, an event neither death nor incapacity, or a kind the office does not take answers 400 `otp_invalid` on `code`, as a reference that names no nomination does, and leaves the code; and of two requests at once with one code, one is made.
  - [testing.md](docs/operations/testing.md) gives the counts of the full run at 384b426 and names a failure from development data: a test helper drawing mobiles from 100,000 values can meet a row the HTTP suite committed to a shared database.
- **A report sent before a later yes's awareness can be recorded as sent with its
  true date** (2026-11-07, logic-4). Filing was checked against the duty's clock,
  which a *yes* after a *no* starts again at its own awareness, and refused a true
  date on a field the form does not have. It is now refused only in the future or
  before the incident was first noticed (422 on `filed_at`).
- **`scripts/reseal.py` knows the blind-index kind of a copy address**
  (`message_copy.address`, and 0065's `incident_report.reporter_email`): a
  plaintext copy address stopped a reseal with a `KeyError`.
- **A breach report is sent once, and what happened to it is not lost**
  (2026-11-07, ADR 0037). A task claims the report and the address in Redis before
  it sends, as a notice's does, so two tasks together send once. A mail that has
  gone is never sent again to get it on the record: a new task,
  `cmp.notifications.record_breach_report_result`, retries the recording alone, and
  the account and the board's duty are two transactions. A lost mail takes a new
  attempt, so it reads as moving again. An address taken off the list stops being
  waited for at once, and one put back is not mailed again. The board's duty
  records when it was first reached, not when the last outcome came in. A worker
  killed mid-task takes its own claim back when its message returns, and a delivered
  address stays delivered whatever is written after it.
- **Try again says what it will do** (2026-11-07). `mail.retryable` is how many
  addresses it would queue, and the check that refuses the press sets it. It is no
  longer offered on a superseded version, with an empty list or for an address taken
  off the list, and it is offered when a new address could be reached. The press
  answers `queued`, and always re-reads the board's duty. New 409s:
  `report_superseded`, `no_board_recipients`.
- **Console uploads get the portal's three minutes** (2026-11-07), not thirty
  seconds, for the 25 MB files and 50,000-row lists the screens promise, and the
  console's `/api` rewrite takes 26 MB, where everything over 10 MB answered 500. A
  CERT-In report set aside takes no proof and is not filed until it is marked again;
  the row and the draft say so rather than offering what the server refuses. A failed
  background read no longer throws away an open ticket reply. A report draft another
  officer finalised closes with a warning. An over-long report section is stopped at
  the box. **Notify Organization Board** waits for the breach to be recorded on
  incidents from before the change.
- **The Legal PoC's bell shows her office's breach tickets** (2026-11-07), and a
  holder's date change with them. The route read the feed for the DPO alone.
- **A reference outlives four digits** (2026-11-06). `INC-`, `BR-` and `TPL-`
  numbers were padded with `lpad`, which cuts a longer value to the width, so
  from 10000 they lost a digit and collided on the unique index. The public link
  draws on the incidents' sequence, so that could have stopped an office logging
  one. They now grow past four digits (`cmp_next_number`). Migration 0062.
- **A notice code is always found** (2026-10-09). The generated code starts
  from the project name's first words, so projects whose names start alike
  share one base; once its 26 numbered codes were taken, making a notice
  failed with "Could not generate a unique notice code". It now falls back to
  a short random suffix. (Found as an intermittent HTTP-suite failure: every
  run's test project shared one base.)
- **Two labels** (2026-10-08). The audit trail's Area filter listed
  "Incidents and breaches" twice; breach notice deliveries are now
  "Breach notices". The Rights requests page no longer lists correction among
  the requests the office takes.
- **Tests no longer queue real tasks** (2026-10-08). The test suites rolled
  their rows back, but tasks they queued still ran on the live worker: since
  every DPO is told of each new rights request, one integration run against a
  development database with a few hundred DPOs queued around a hundred
  thousand emails, and their results filled Redis until it refused writes.
  A root fixture now stops every task at `apply_async`.
- **Log an incident offers every processor and data source, A to Z.** The
  pickers asked for the newest fifty, so an older processor - the seeded SEED
  among them - could not be chosen once the register grew. They now load the
  whole register by name (every page, 200 at a time), sort it A to Z ignoring
  case, and narrow it as you type. The same pickers set a scope in "Who it
  touched".
- **Sending on a ticket no longer leaves a "not saved" warning behind.** The
  dialog guard counted any typing since the dialog opened, so after a message
  was sent - or the DPO sent back or withdrew a ticket with a reason - closing
  the window asked about changes already saved. A save that keeps a dialog
  open now marks it clean (`useDialogSaved`, used by the ticket reply box and
  the DPO's ticket moves); typing again makes it ask again. And a holder's
  **Send** now closes the window, as a return does, with "Message sent" -
  on breach tickets and rights tickets alike; the DPO's window stays open.
- **Storage is checked before use.** `STORAGE_BACKEND=object` (a stub) is
  refused at start-up and `/ready` checks that storage can be written (SCALE-5).
- **A refused decrypt batch is narrowed down**, not retried value by value,
  and a throttled or failing key service is not asked again (SCALE-4).
- **Lists of people sort by the names people read**, not the ciphertext.
- **A production build must be told the other portal's address** (ARCH-6).
- **The consent link keeps a person's progress**: an outage is not an invalid
  link, a spent code is not asked for again, and the code step offers another
  code and another contact (UX-3); focus, the phone drawer and `lang=` (UX-4).
- **A breach notice lost before the worker saw it is sent again.** An email
  or SMS whose task the broker dropped after the commit stayed queued for ever,
  and Send skipped anything queued, so *Principals notified* could never
  complete. Send now queues again a delivery still queued fifteen minutes on.
  Found while weighing review finding SCALE-1 against the Sprint 3 code.
- **A returned ticket counts only when it says the work was done.** Any return
  used to count: a ticket returned "unable to erase" recorded the holder's copy
  as erased, and a correction could close complete on it. A return now says
  whether the holder did all of it, only part, or none - chosen, never
  defaulted, on the office's form and on the team's tickets page - and only
  "all of it" counts. Sending the ticket back asks again. Migration 0037
  (review 2026-10-01, DPDP-1).
- **A rejected import row changes nothing.** A manifest row wrote its
  collection before checking its consent reference, so a row reported as
  rejected could still create a collection or alter an existing one's declared
  count. Each row now runs in a savepoint (review 2026-10-01, SCALE-3).
- **An SMS gateway that hiccups no longer loses the message.** The HTTP SMS
  adapter raised httpx's own errors for a timeout or a dropped connection and
  `RuntimeError` for any non-2xx, none of which the message tasks retry, so a
  sign-in code to a mobile - or a breach notice - was lost on the first
  hiccup. A timeout, a lost connection, 429 and 5xx are now retried; any other
  refusal is not (review 2026-10-01, SCALE-2).
- **A failed request no longer reads as an answer on My consents.** The
  disclosures panel turned a failed request into "Not shared with anyone" - a
  false statement about her data under s.11(1)(b) - and the record trail into
  "Nothing recorded yet"; the purposes list and the served notice vanished.
  Each now says it could not load and offers Try again (review UX-2).
- **A notice with a mandatory purpose can be declined.** Decline everything
  answers every purpose No, and the server read that as refusing the mandatory
  purpose and turned it away - so the refusal the form recommended was
  impossible. Refusing everything is now a declined artefact; refusing only the
  mandatory purpose is still refused (review 2026-10-01, UX-1).
- `docs/tools/personal-data-scan.py --check` passes again. It had never been
  taught the keyed lookup hashes and name fragments migrations 0028-0030 added
  (`email_hash`, `full_name_ngrams`, `submitted_contact_hash`,
  `nominee_*_hash` and the rest). They are now a `derived` category - opaque
  without the key, but personal data an erasure must reach - and the personal
  data inventory lists the ones on `rights_request` and `nomination` it was
  missing.
- **A project has one notice in force.** Publishing superseded only earlier
  versions of the same notice code, so a notice brought in under a code of its
  own - "New notice", "Use an existing notice", an upload - could be published
  beside the one in force, leaving two, with consent links still serving the
  old text. Publishing now supersedes every other published notice on the
  project, and migration 0033 makes a second one impossible
  (`uq_notice_one_published_per_project`; it refuses to apply over data that
  already breaks the rule). The replaced notice's live consent links move to
  the new notice (decided with the product owner), so links already handed out
  keep working; consents already given keep the notice they were given under.
  Approving a project with several drafts publishes the newest, and another
  project's notice code is refused (`notice_code_taken`) - before, it made the
  notice a new version of that project's and could supersede it.
- **The project page offers its next move at the foot as well.** The "What
  happens next" moves and the header's actions are repeated in a "Next steps"
  card at the bottom of the page, so nobody scrolls back up to act; the top is
  unchanged.
- **Attaching purposes to a notice has one button.** "Attach" and "Done" sat
  side by side, and only one of them saved anything. "Attach" now adds the
  chosen purpose and keeps the dialog open for the next; the dialog's own
  close ends it.
- **Defects found preparing the first user acceptance cycle (13).**
  - *Withdrawing one purpose is not withdrawing the consent.* Every place that
    turned an artefact into a status read `is_withdrawal` alone, so a person
    who withdrew one of two purposes was shown, counted and exported as
    withdrawn, the purpose she still agreed to dropped out of exports, and the
    portal hid the control to withdraw the rest. Withdrawn now means a
    withdrawal left nothing granted - in the register, the project counts, the
    dashboards, exports and the rights brief, and on both frontends.
  - *A released legal hold lets the erasure finish.* The hold item stayed
    `held` after release, so the scope never completed; the next run records
    it done with the hold it waited for, and releasing a hold re-runs the
    erasures it had stopped. The console reads a done hold as "released".
  - *Cover can be arranged by the people who arrange it.* The grant-cover form
    listed colleagues from the users register, which only the DPO and the
    administrator can read, so a DCO or RCO was offered nobody.
    `GET /delegations/candidates` names the active accounts in the caller's own
    role.
  - *The audit CSV opens names.* Actor, subject and a label naming someone
    were written sealed (`SE::...`) into a file read outside the platform; they
    are opened in one key-service call for the file (`unseal_strings`).
  - *No link to a page the reader cannot open.* The bell, the dashboards and
    the audit trail linked every role to the same page for an event; a link now
    survives only when the reader's menu has its section. A subject's own
    account events link to `/account`, and a cover arrangement to `/delegate`.
  - *A polling tab no longer keeps a session awake.* The console's timed
    refreshes send `X-CMP-Background: 1`, which authenticates without sliding
    the idle window.
  - *Every role can be chosen.* The role list the console builds its forms
    from lacked DCO Admin and RCO.
  - *The portal says why a minor cannot sign up* on the date-of-birth field
    instead of a generic failure, the age prompt's "Add it now" goes to the
    account page, an under-18 account reads "we cannot record consent from
    you", and a nomination she is named in shows its real state rather than
    "In place" for every one.
- **Exports derive the holders of a person's data again.** Holder derivation
  for a rights request read the processor from the export's site, and since
  exports became one per project (0010) they name no site - so no export had
  derived a holder, and every rights request's holders came from assets alone.
  Each line now names its destination (0032) and the derivation, and the
  ticket's brief, read it from there.
- **A closed request never claims what did not happen (S2-02).** An erasure
  decision changes her disposition on `asset_consent` and deletes nothing, yet
  a request whose items were only applied could close as `complete` - which
  reads to her as "erased". A correction or erasure now closes complete only
  when what it asked for was carried out with evidence: every holder returned,
  every item done - a quarantine applied is its own evidence, an erase or a
  redaction needs the execution record S2-03 will write - and something done at
  all, not an empty scope nobody acted on. Otherwise it is `partial`, and the
  record she receives says what happened to each item ("quarantined: kept out
  of any use or release, not erased", "decided for erasure, not yet carried
  out") and names what is not yet done, in the file and in the mail. The
  partial headline no longer blames holders alone. The rule is one module,
  `cmp.domain.rights.execution`; the request detail serves its answer as
  `complete_blocked_by`, and the console's respond card holds Complete back
  with the server's reason instead of its own copy of the unreturned-holder
  rule. Access and grievance are unchanged.
- **An unknown age is no longer an adult, and a child is refused (S2-01).**
  `cmp_is_minor()` answers NULL when it does not know and says callers must not
  treat that as adult; the consent gate tested `is True`, so every account
  created through a link - none of which was asked - consented as one. Until
  the guardian route exists there is one lawful answer to a child under s.9(1),
  so `capture` now records nothing, grant or refusal, from an unknown age
  (`age_required`) or from a child (`consent_minor_not_permitted`), whatever the
  purpose's `permitted_for_minors` says - that flag is s.9(3) and never stood in
  for the guardian. Sign-up and `POST /c/{token}/register`, which now asks for a
  date of birth too, create no account for a child and spend no use of the
  link. The refusal names no guardian route, and sign-up's hint stops implying
  one. The portal asks an account with no date of birth for one at its next
  sign-in, before any page but consents and requests, which stay open because
  withdrawing and making a request are not consents; the consent-link page asks
  between the code and the notice. `PATCH /me` checks the date as sign-up does
  (in the past, after 1900) - since 0028 sealed the column the API is the only
  place that rule can live, and this route never applied it. The rule is one
  module, `cmp.domain.users.age`, and the test is always the database's. The
  seeded data principal is an adult, on a new database and an existing one.
  Both portals' generated API types are regenerated, catching up with three
  earlier `openapi.json` changes they had missed.
- **A message that cannot open its recipient says so, and is retried.** Every
  contact is sealed and the worker opens it on the way out, so a worker that
  cannot reach the key service sent nothing while every request answered "a
  code has been sent". `deliver()` now logs `message.not_sent` once, naming the
  junction and the service and never the address, and every message task
  retries on `DkmsUnavailable`; a service that blinks no longer loses somebody's
  sign-in code.
- **A sealed value nothing can open says why.** With `DKMS_ENABLED` false in the
  worker and the rows sealed, the ciphertext passed through as a contact, had no
  `@`, was taken for an SMS number, and every sign-in failed with "'mfa_code' is
  not sent by sms". Sealed values with the service switched off now raise
  naming the setting and both processes it must be true in; a value with the
  prefix whose envelope does not parse raises; and `deliver()` refuses a
  recipient still sealed after opening, before the channel is chosen. The prefix
  is one constant, `fields.PREFIX`.
- **Every response the portals receive opens.** Five audit-entity labels were
  built in SQL as a sealed name concatenated with plain text, a string that
  starts with the prefix and is not an envelope, and the key service refused the
  whole batch it sat in. A label that names a person now comes as
  `entity_label_parts`, the name sealed among plain pieces; a static test fails
  the build on the next `||` against a sealed column. The portals' walker
  retries a refused batch one value at a time, so one bad value no longer costs
  the rest.
- **A key service on another host is reachable, and says so when it is not.**
  The decrypt route sends exactly the contract, with a ten-second bound, and a
  failure logs one line naming the host and the status, never a value; the page
  renders with the ciphertext showing rather than failing on every screen. The
  key service binds to 127.0.0.1 by default, and its `.env.example` says when to
  bind the interface callers use.
- **Foreign ciphertext is labelled by its field.** The walker reads a value's
  type off this implementation's envelope; against another service's it read
  nothing and left the value sealed in silence. It now falls back to the field's
  name (`lib/dkms/field-types.ts`, a mirror of `ENCRYPTED_FIELDS`), and a field
  in neither is reported by name, once.
- **Every auth page sends its visitor where they belong.** A person already
  signed in reaches the page they were after; one halfway through the second
  factor goes to the code step; the code step with no session goes back to the
  start; a data principal on the console goes to the portal and staff on the
  portal go to the console. `AuthPageGate` in each portal acts on
  `useSessionState`. The portal's `/sign-in/verify`, which answered 404,
  forwards to the console's code step with its query string.
- **The notification bell links only to what its reader can open.** The staff
  feed was every event for every member of staff, and for an R&D user all 26 of
  its links opened pages the role cannot see. It is scoped by the project
  register's own predicate; events with no project go to the DPO in full and to
  the administrator only for lockouts.
- **A project showed no notice, however many it had.** `NoticeOut` gained the
  project a notice belongs to, so its page could lead back there, and both
  fields are required. Four of the repository's six notice-row producers did
  not select them - the two list queries had no join to `project`, and the two
  write queries could not have one, because `RETURNING` cannot reach another
  table. `GET /projects/{uuid}/notices` therefore failed response validation and
  answered 500 for every staff role, as did a notice's version history. A
  notice row now carries its project wherever it comes from, the two writes
  reading the row back rather than returning the bare statement. The data
  principal's own route was never affected, which is what made it look like a
  permissions problem rather than a broken response.
- **A list that fails to load no longer reads as a list with nothing in it.**
  The project page drew the same "No notice yet" panel for an empty project and
  for a query that had just answered 500, so the notice somebody had uploaded a
  moment earlier appeared not to have been saved at all. A failed query now says
  so, with the reason.
- **A consent link was copied out of the console pointing at the console.** The
  API returns the link as a path, deliberately - which host serves `/c/{token}`
  is deployment configuration. All three places that showed one put
  `window.location.origin` in front of it, which is the console's own origin:
  port 3000 in development, where that route does not exist. So every link
  minted, reminted or copied was handed to a collector as a host that 404s, and
  nothing about the URL looked wrong. They now use
  `NEXT_PUBLIC_SUBJECT_PORTAL_URL`, the same origin the console already sends a
  data principal to from its sign-in page, through one helper rather than three
  string templates. A unit test pins it, because the failure is invisible from
  inside the console: the string is well-formed and the token in it is correct.
- **One page of every list in ten was refused as a malformed cursor.** A
  cursor carries a twelve-byte signature after a `.`, and the decoder found the
  separator by looking for the last `.` in the decoded bytes. Roughly one
  signature in twenty-two contains that byte, so the split fell inside the
  signature, the check failed, and a cursor the service had issued seconds
  earlier came back as malformed. It affected every paginated list, about 4.6%
  of the time, and survived because a single round trip passes 95% of the time
  and it never reproduced twice. The split is by length now, which is safe
  because the signature is fixed-width.
- **The console stopped contradicting the system it describes.** A review of
  the project, notice and purpose journey found seven screens saying things
  that are not true: five project states where four are reachable, a progress
  bar that printed "In Draft" twice because a dead state shares its label, two
  empty states placing approvals in a state nothing reaches, a dialog still
  asking for a Data Collection Owner the form no longer has, and a sites page
  claiming a site is required before a notice can name recipients, which the
  publication checklist deliberately does not require. The status filter no
  longer offers the unreachable state, and the publication checklist names
  what a reader sees on screen rather than the database column behind it.
- **Publish was offered to people the API refuses.** An R&D User with a
  complete notice was shown the button and got an error on pressing it.
  Publication is the Privacy Office's, and the notice now says so instead.
- An R&D User's project page asked for the project's consent links on every
  visit and was refused every time: they own the project but hold no grant on
  `link`. A red line in their browser console, and an audited denial in ours,
  for a card they cannot see. The page now asks only when the role may read
  them, decided from what the server already says the role may write.
- **"Save changes" on a draft project did nothing at all.** No request, no
  message, and the dialog stayed open, which is how it was reported. The form
  was judged against the rule that belongs to *registering* a project — that
  somebody be named as collecting — on a field the edit dialog has no control
  for, so validation failed before the submit began, and the message for that
  field is rendered inside the same block as the missing control, so even the
  error was invisible. Registration and editing now have their own rules, and
  both modes are covered by tests. Reachable only by an R&D User, on a draft.
- **Re-saving a contact already on the account sent no code, while the screen
  said it had.** A member of staff signed in to the portal as the data
  principal they also are, opened the account page, pressed save on the mobile
  already shown there, and waited at a code box for a message that was never
  going to arrive. A code went out only when the digits *changed*, and the
  commonest case is the one where they do not: an administrator had set the
  number on the register, so the edit box opens pre-filled with it. A code now
  goes to any contact left unconfirmed, whether or not it changed; a contact
  that has already answered one keeps its confirmation and is sent nothing,
  including a second email, which used to unconfirm itself on every save. Both
  account pages now say which of the two happened, read off the saved row.
- The dashboard's "Needs you today" showed things a role could not act on:
  the administrator saw data principals mid-sign-up as "accounts awaiting
  activation", plus lockouts and suspensions; the DPO saw draft notices,
  access denials, and grievances already escalated away from them. Each row
  now names an action the role has (staff invitations to resend, grievances
  to escalate), and a test keeps it that way.
- A nominee saw nothing of the request they raised. Found on a running stack:
  a request filed on a death trigger had been answered and closed a week
  earlier, and the nominee's account showed an empty list - while the
  acknowledgement they had been sent told them the response would be waiting
  there. Every route that returns a request filtered on the subject, and the
  subject of their request is the principal.
- A mobile an administrator put on somebody's account was never sent a code, so
  it stayed unconfirmed with nothing having told its owner it was there — and a
  member of staff who noticed on the console had no way to confirm it, because
  the contact routes refused every session but a data principal's.
- A duplicate mobile on `PATCH /users/{uuid}` answered 500. It is reported as
  the conflict it is, like the same clash on a person's own edit.
- The console's account page no longer scrolls sideways on a phone. A session's
  user-agent is one unbroken string and the column holding it defaulted to
  `min-width: auto`, so the page grew wider than the screen and controls were
  hit-tested away from where they were drawn.
- Refusing a notice upload now names what was uploaded instead. "That is not a
  .docx file" left somebody holding a document Word had produced with nothing
  to change; the refusal now says it is a PDF, an image or a `.doc`, and for a
  `.doc` it names the Save As that fixes it. What is accepted has not changed:
  the wording is read out of the document, so a PDF or a scan still cannot be.
- A provisioned account can be activated at all. Two faults made the flow the
  console pointed people at impossible: a password reset was refused for any
  account that was not already active, and a provisioned one is `pending`; and
  setting the password left the status alone, so sign-in refused a password
  that was correct. Setting the first password now activates the account, and
  a pending account may ask for the code that does it. Suspended and
  deactivated accounts are still refused in silence.
- Staff who sign in from a link land on the page it named: the console now
  carries the destination through the second-factor step, which dropped it
  and opened the dashboard after every code.
- Two first consents for the same person and notice can no longer both
  become roots: capture serialises per pair and migration 0023 adds the
  database's own unique index.
- Downloading an export returns the bytes generated at the time, kept in
  storage (`export_log.file_ref`), rather than a re-render that drifted with
  later edits.
- Notifications are queued after the transaction commits and dropped on
  rollback, so a worker cannot act on a row that does not exist
  ([ADR 0012](docs/decisions/0012-side-effects-after-commit.md)).
- Consent receipts and withdrawal confirmations go to a verified contact,
  email first and otherwise the mobile, instead of an email that a
  mobile-only principal does not have.
- Recording a second decision on the same notice (a supersession through
  the consent link) answered 500: the earlier artefact's uuid reached the
  audit detail as a UUID object. Found while walking the new capture path
  end to end; now tested.
- Readiness compares the deployed schema with the migration head this build
  ships and answers 503 with both named, instead of accepting any row.
- Production refuses to start unless the email transport is SMTP and the SMS
  transport is the HTTP gateway; the console transports raise outside local
  and test instead of reporting delivery.

### Security
- **Finishing a sign-up needs a code even when nothing is left to answer.**
  `POST /auth/register/verify` with only the mobile of a data principal whose
  every contact had answered once - any finished sign-up - checked no code,
  since none was outstanding, and opened a session on that account, from
  2026-09-06 (568f37b) until 2026-11-08. It now refuses as it refuses an
  unknown mobile (400 `otp_invalid` on `mobile_code`); signing in is the code
  sign-in's, with a code (32d483a, found during the third review of the six
  answers' build).
- **A refused request keeps its evidence.** A failed sign-in's audit row was
  rolled back by the raise that followed it, and no 403 was ever recorded.
  Failed sign-ins and second-factor codes now commit their record before
  refusing (`with_evidence`), and every 403 - and the 404 a hidden breach
  answers with - is recorded as `auth.access_denied` (review 2026-10-01, SEC-3).
- **Guessing is counted by account and by address.** The lockout counts the
  account however it is named, not the text typed; failed attempts at sign-in,
  code sign-in and password reset also count against the address
  (`AUTH_FAILURES_PER_ADDRESS`); a code's failure count lives as long as the
  code; a password reset lifts the lockout.
- **A broker outage answers every code request alike.** Only a registered
  contact's request reached the queue, so an outage was a 503 for her and a 200
  for a stranger. The three neutral forms check the broker first.
- **The consent submission checks CSRF, and the body limit counts what
  arrives** - a chunked body is measured too (SEC-4).
- **One phone is one quota, however it is typed.** The sign-in code and
  public rights form throttles were keyed on the contact as typed while the
  lookup normalised it, so "+91 98765 00001", "+919876500001" and two other
  spellings were four quotas for one person - four times the codes, and four
  times the guesses. Every contact throttle now keys on the contact's keyed
  hash, the same identity the lookup finds, so rate keys no longer hold
  contacts in the clear either (review 2026-10-01, SEC-2).
- **The development code popup shows a code only in the tab that asked.**
  Every open portal and console polled one shared list, so a code asked for
  on one screen popped up on every screen on every machine - anyone testing
  alongside saw everyone else's codes. Each tab now sends an
  `X-CMP-Dev-Client` id; the API keeps it with the code (through the Celery
  task that sends it) and `/dev/codes` returns a tab's own codes only.
  Development only, as before: refused outside local/test.
- **A one-time code is worth exactly a data principal's session.** The
  portal's code sign-in minted a session with whatever role the account held,
  so a code to a staff mailbox - no password, no second factor - produced a
  full staff session with every power of the role. Every code sign-in now
  acts as `data_subject` whatever the row says; the row's role is carried as
  `account_role` for display only ([ADR 0013](docs/decisions/0013-every-account-is-a-data-principal.md)).
- Task arguments are withheld from Celery's task events. Celery puts a repr of
  every argument into `task-sent` and `task-received`, and anything reading
  those events renders it - the arguments here are one-time codes and personal
  contacts. The events now carry the number of arguments and nothing else,
  while the worker still receives the real ones.
- One-time code verification is atomic: the check, the consumption and the
  attempt count are one Redis script, so two requests carrying the same code
  cannot both succeed.
- A failed request on a capability path no longer writes the token to the
  failure log, and the nginx access log scrubs consent and nomination tokens
  in every location (the earlier scrubbing variable was set and never used).
- A consent is recorded only against a serving the server itself witnessed:
  the moment comes from the server's record of rendering the notice to that
  person, and the request body's `served_at` is ignored ([ADR 0011](docs/decisions/0011-server-held-notice-serving.md)).
- Export CSV cells that begin with a formula character are written as text.

## 2026-09-10

### Added
- **Dashboard**: the landing page answers what needs the signed-in person
  today, first: requests past a checkpoint, tickets awaiting them, unread
  threads.
- **Rights**: files released with the response, downloadable for a bounded
  period (migration 0021).
- **Rights**: the register names the request an unread message is on; the
  office's bell counts unread ticket messages (`GET /requests/attention`).
- **Rights**: a returned ticket can be sent back with a reason, and each side
  is told what the other did (migration 0020).
- **Rights**: a request confined to one consent, from her consent page
  (migration 0019).
- **Rights**: a ticket can be withdrawn, reassigned and reminded; dates on the
  console are shown as felt ("due in 3 days") (migration 0018).
- **Rights**: a nomination records the request that invoked it and the trigger
  event; death closes the principal's account, incapacity does not
  (migration 0022).
- **Rights**: a grievance carries the request it disputes.
- **Rights**: one Respond action on a ticket, with files on messages in both
  directions.

### Changed
- **Access**: what each role may reach was re-cut to match what the role is
  for; the matrix has 18 resources, including `rights_request` and `ticket`.

### Fixed
- The last ticket back moves the request off "awaiting holders".
- A closed request keeps its ticket threads readable.
- A stranger is told when a public request is closed as not verified.

## 2026-09-09

### Added
- Accepting a nomination gives the nominee an account to sign in with.
- **Registry**: a third party may be represented by one of the
  organisation's own accounts.

### Fixed
- A data principal with no email can sign in.

## 2026-09-08

### Added
- **Rights**: respondents per processor, portal tickets for in-house teams,
  mail tracked on the request (migration 0016).
- **Rights**: a ticket is a thread that opens with what the office already
  knows (migration 0017).
- **Rights**: every response carries her record, and the mail carries the
  response.
- A data principal sees the nominations that name her.
- The nominee is given the reference they need to act.
- Sign-up refuses a contact that is already registered, with a neutral
  answer.

### Fixed
- Development email domains are accepted when provisioning accounts.

## 2026-09-07

### Changed
- **Two portals**: the data principal's portal (`frontend/portal`, port 3001)
  split out of the staff console (`frontend/console`, port 3000). Nothing a
  member of staff uses ships on the portal, and the reverse.
- The whole lifecycle, backend to browser, made to pass on the new layout.

## 2026-09-06

### Added
- **Rights module**: access, correction, erasure and grievance requests with
  a clock from receipt, holders derived from disclosures and assets, one
  ticket per holder, erasure scope decided per appearance, nominees, and the
  public rights page (migration 0013).
- **MFA for every staff role**: a code to the account's email after the
  password, for all six staff roles; the default list is derived from the
  role enumeration.
- **Mobile-first contacts**: mobile required and email optional for data
  principals and nominees; every contact verified at sign-up; sign-in by
  code to the chosen contact; nomination acceptance needs a code
  (migration 0015).
- Notice import from the legal `.docx` template understands "English
  (en-IN)" and refuses an unknown language by name.

### Fixed
- The audit chain could report a break under concurrent writes because the
  chain position was drawn before the lock; the position is now drawn inside
  it (migration 0014).
- An unknown enumerated value in a request answered 500 and dropped the
  proxy connection; it now answers 422 with the choices named.
- The console overflowed sideways on a phone on the project page and the
  sites list.
- The seed builds the CIT (DCO) and SE (RCO) sites the routing tests expect.
- The sign-up link nobody could see.

## 2026-08-28

### Added
- Create a notice by uploading the document Legal drafted.
- A consent link that can be shared, and an export a field agent can use
  (migrations 0010, 0011).
- Date of birth on a data principal; minority derived in the database
  (migration 0012).
- A script for reading the database directly (`scripts/db.py`).

## 2026-08-26 to 2026-08-27

### Added
- The collection model: collections, assets, bystanders, dispositions, and
  who may see what under it (migration 0007).
- Site-based ownership for collection owners, with a per-site override, and
  cover arrangements (migrations 0005, 0006, 0008).
- Processor amendments after approval (migration 0009).
- Rule 3 overrides per notice; link re-mint; a manifest template; activity
  feeds; the refusal trail.
- Console: the import wizard, filter chips, site ownership, one activity
  renderer for every role.

### Fixed
- Two forms that could not be submitted; the sign-in form leaking the
  password into the URL.

## 2026-08-25

### Added
- The staff console's layered structure: one feature folder per business
  area, a validation layer mirroring the API's, a security layer, the
  password reset page, and the unit and browser suites.
- Backend `docs/`, operator scripts, and the security test suite.

## 2026-08 and earlier

- The baseline schema, enforcement triggers and least-privilege grants
  (migrations 0001 to 0004); the layered FastAPI service; the original
  single frontend. See `git log` before 2026-08-25.
