# Runbook

What to do when something is wrong, ordered by how often it comes up. Every
API error carries a `request_id`; ask for it first, then search the log.

## Someone cannot sign in

| Symptom | Cause | Do |
|---|---|---|
| "Account locked" | five failed passwords in thirty minutes; the lockout is the account's, whichever name was typed | wait thirty minutes; or a password reset (**Forgotten your password?**), which clears it; or, if you are sure it is them, delete `lfail:u:<uuid>` and `lock:u:<uuid>` in Redis, with the account's uuid (the end of its page's address under the console's Users). The same words come from 30 failures at one address in fifteen minutes (`rate:login_fail_ip:<address>`), which a reset does not clear |
| The code never arrives (staff) | worker not running, the email transport is `console`, **or the key service cannot be reached from the worker** | `curl <api>/ready` - the `encryption` check names the URL and the reason; then the worker is consuming `high_priority`; in local, read `var/outbox.log` |
| The code never arrives (data principal) | as above, or the SMS transport; or, at sign-up, a sign-up begun earlier with a mistyped contact: signing up again finds it by the mobile, or else the email, and sends its codes to the contacts it was first given, not to those typed now; or an email added now to a sign-up begun with a mobile alone, which is neither stored nor sent a code, though the step says a code has gone to it and will not confirm until its box holds six digits | the same; the sign-in page offers the other contact if one is on file. A sign-up cannot correct or add its contacts yet ([open question](../domain/breaches.md#open-questions)). For the added email, no code is coming: the server asks only the mobile's code, and the six digits the page wants in the email's box are checked against nothing; the account opens without that email |
| "Too many codes" | five per contact per hour | wait an hour, or delete `rate:subject_otp:<keyed hash>` in Redis (a sign-up's is `rate:subject_register:<keyed hash>`). The keyed hash is the contact's, not the contact: `contact_key("<contact>")` from `cmp.auth.rate_limit.service`, run in the API's virtualenv with its `BLIND_INDEX_KEY` |
| "Invalid or expired code" though the code typed is the one that arrived | the code expired, or its fifth wrong try cancelled it; the answer is the same for everybody, so it cannot say which. On the nominee's page a request refused for its right or its event no longer spends the code (7bdb710): the same code works once the choice is corrected | a new code, which replaces the last: on the portal's sign-in page **Use a different contact** and ask again; **Send a new code** on a consent link and on the console's reset and invitation page; **Send the codes again** on the sign-up page; **Send me a new code** on the nominee's page |
| Signed in, then everything answers 401 `mfa_required` | the second factor was never completed | finish the code step; the partial session is worth nothing else |
| Signed in on the wrong portal | a staff account on the portal or a principal on the console | each portal points the wrong kind of account at the other |
| Works on `localhost`, not on `127.0.0.1` | the cookie is first-party to one origin | use the proxied origin |

## "Could not reach the server" when the portal is opened by IP

Works at `http://localhost:3000`, fails at `http://<ip>:3000`: the page shows
*Could not reach the server*, and sometimes the API's log shows the request
arriving anyway. The browser got no answer it was allowed to read.

The cause is almost always `NEXT_PUBLIC_API_URL`. Unset, the browser asks
`/api` on the portal's own origin and Next forwards it to `API_ORIGIN` on the
server, which works however the page was opened. Set to `http://localhost:8000`,
it sends a browser opened by IP to *its own* `localhost` - another machine's,
where nothing listens. Set to `http://<ip>:8000`, the call is cross-origin: the
API is bound to `127.0.0.1` and refuses it, or answers without
`access-control-allow-origin` for an origin not in `CORS_ORIGINS`, and the
browser throws the answer away.

1. **Remove `NEXT_PUBLIC_API_URL`** from both portals' `.env.local`. Keep
   `API_ORIGIN=http://127.0.0.1:8000` (server-side, where Next forwards to)
   and `DEV_ORIGINS=<ip>` (without it the page does not hydrate by IP).
2. **Restart both `npm run dev`.** `NEXT_PUBLIC_*` values are fixed when the
   server starts; a hot reload does not pick them up.
3. DevTools → Console says which URL was tried: `[api] no response from …`.
   Since 2026-09-24 a localhost `NEXT_PUBLIC_API_URL` on a page opened by IP
   is replaced with `/api` automatically, with an `[api] NEXT_PUBLIC_API_URL
   is …` warning - so seeing that warning means step 1 is still to do.

Only if the browser genuinely must call the API directly: add
`http://<ip>:3000,http://<ip>:3001` to `CORS_ORIGINS`, keep
`COOKIE_SECURE=false` over plain http, start the API with `--host 0.0.0.0`,
and restart it.

## Works on localhost, a save fails by IP: "Something went wrong on this page"

The save reaches the API and succeeds, but the page reports a failure -
before 2026-09-24 it said *Could not reach the server*. The page was opened
at `http://<ip>:…`, which is not a **secure context**: only `https://` and
`http://localhost` are. There the browser leaves out `crypto.randomUUID`,
`crypto.subtle` and `navigator.clipboard`, and code that calls them throws a
TypeError. The success toast took its id from `crypto.randomUUID`, so every
successful save threw while announcing itself.

Fixed in the portals: nothing calls those directly any more;
`lib/browser` (`uid()`, `copyText()`) falls back to what every context
offers. If it recurs, DevTools → Console shows `[form] the page failed after
the server answered:` with the real error; `… is not a function` on a
browser API is this, and the call belongs behind `lib/browser`. Serving the
portals over https removes the whole class.

## No message of any kind is sent, and the request said one was

**First, is test mode on?** With `EMAIL_REDIRECT_TO` set in the API's `.env`,
every email and every text goes only to the addresses it names, with
"[TEST]" in the subject - nobody real receives anything, by design. Message
templates shows a test-mode warning on every message. Empty it and restart
the API and worker (production refuses to start with it set).

Every message is addressed to a contact that is **sealed in the database**.
The worker opens it through the key service on the way out - that is the one
step between "a code was queued" and "a code was sent" - so a key service it
cannot reach means no email and no SMS, anywhere, while every request
carries on answering normally. Validation is unaffected: sign-in, "is this
contact taken" and the searches match on the blind index and never need the
key service. So the symptom is precisely: **nothing arrives, everything else
works.**

1. `curl <api>/ready`. The `encryption` check is `ok: false` with the URL and
   the reason - `unreachable`, `answered 404`, or the wrong host entirely.
   That is the whole diagnosis in one line.
2. The worker has its own environment. It is the process that opens the
   recipient, so **its** `DKMS_URL` and **its** `DKMS_ENABLED` are the ones
   that matter for messages; `grep message.not_sent` in its log names the
   service it tried, and `retried=` says which kind of failure it was.
   `DKMS_ENABLED` defaults to *false* in code: unset there, the task fails
   at once with "N value(s) are sealed but DKMS_ENABLED is false", or "the
   recipient of '…' is still sealed after opening … Check DKMS_ENABLED and
   DKMS_URL in this process's environment".
   A `SealedValueUnreadable` naming `/auto_decrypt` means the values were
   sealed by a service whose envelope names no data type and the service
   at `DKMS_URL` cannot read it - usually `DKMS_URL` points at a different
   key service than the one that sealed the data.
3. The service must also hold the key the data was sealed with - the API's
   own `DKMS_URL`. A reachable service with a different key answers 4xx and
   opens nothing.
4. Fix the setting and **restart the worker and the API**; each reads it at
   start. Every message task retries an *outage* (`DkmsUnavailable`) five times, with
   jittered exponential backoff from 5 seconds (`max_retries=5`,
   `retry_backoff=5`): at most about two and a half minutes. A message queued during a
   longer outage is dropped after the last retry; the person asks for a new
   code.
5. If the key service is fine and nothing arrives by email, it is the mail
   server: run `scripts/send_test_email.py --to <you>` from the worker's
   machine, and look for `email.rejected` (a login or address refused - not
   retried) or `email.unavailable` (unreachable - retried) in the worker's
   log. [email/README.md](../email/README.md#checking-a-deployment) says what
   each answer means.

## A portal shows `SE::…` where a name should be

The API serves personal fields sealed; each portal opens them in its own
server, at `/dkms/decrypt`, which calls the key service at that portal's
`DKMS_URL`. A value that stays sealed on the page is one of three things.
Check them in order:

1. **Unset or unreachable.** The portal's own log says `[dkms] DKMS_URL is
   not set`, or `[dkms] <url>/bulk_decrypt unreachable: …`. Run
   `curl <DKMS_URL>/health` **on the machine running the portal**. A key
   service bound to `127.0.0.1` is unreachable from any other host; set its
   `HOST` to the interface callers use, behind a firewall rule.
2. **A different service.** The log says `answered <status>`: the service
   answered but does not hold the master key the API sealed with. The
   portal's `DKMS_URL` must name the same service as the API's, or one with
   the same `DKMS_MASTER_KEY` and `DKMS_PREVIOUS_KEYS`.
3. **Not restarted.** `DKMS_URL` is read when the portal's server starts.

In the browser's network tab, `/dkms/decrypt` answering 503 is case 1 or 2;
401 means the session cookie is missing (`NEXT_PUBLIC_SESSION_COOKIE` must
match the API's `COOKIE_NAME`) - or, on an outside holder's ticket page, the
ticket cookie (`NEXT_PUBLIC_TICKET_COOKIE` and `HOLDER_TICKET_COOKIE`).

## Sign-in or a search finds nobody who is there

Every lookup of a sealed column - sign-in by email or mobile, "is this
contact taken", a nomination by the nominee's contact, the name searches -
compares a keyed hash computed **in the API** under `BLIND_INDEX_KEY` with
the `*_hash` or `*_ngrams` column stored beside the value. The key service
is not involved, so this works while it is down.

- **`BLIND_INDEX_KEY` changed** since the rows were written - or differs
  between the API and the process that wrote them (a script, a migration
  run from another shell). Every stored hash was computed under the old key
  and matches nothing. Put the old key back. Nothing in the repository
  recomputes the hashes of rows already sealed; rotating this key is a
  planned operation, described in
  [encryption-at-rest.md](../security/encryption-at-rest.md).
- **The key service's `DKMS_HASH_KEY` differs** from `BLIND_INDEX_KEY`. The
  platform never asks the service for a hash, so its own lookups still
  work; any *other* caller of the service's `/search`, `/search_ngram` or
  `/bulk_hash` gets hashes that match no row. Make them equal.
- **A name search under three characters** is refused, by design: the name
  index is made of three-character runs.
- **A row written by hand with SQL** has no hash unless whoever wrote it
  computed one. A CHECK refuses an account's email, secondary email,
  mobile, username or organisation id, and a nominee's email or mobile,
  without its hash; nothing checks the name `*_ngrams` columns.

Rows written while `DKMS_ENABLED` was false are still findable: the hash is
computed whether sealing is on or not. They are plaintext at rest, which is
the next section.

## Plaintext in a sealed column: `scripts/reseal.py`

Sealing happens on write. Rows written before `DKMS_ENABLED` was true - or
before a column joined `ENCRYPTED_FIELDS` - stay plaintext until resealed.
The read path accepts both, so nothing breaks; the data is simply not
protected.

```bash
cd backend/api && . .venv/bin/activate
python scripts/reseal.py --check          # report only; exit 1 if any plaintext is left
python scripts/reseal.py                  # seal it
python scripts/reseal.py --table auth_user
```

- It refuses (exit 2) with `DKMS_ENABLED` false, and needs the key service
  reachable at `DKMS_URL`.
- It needs the **table owner's** database role, not the application's: on
  `rights_ticket_message`, `consent_artefact`, `project_status_history` and
  `person_type_history` it disables the append-only trigger for the
  duration of its transaction and re-enables it before committing.
- One transaction per column, in batches of 200 rows. A failure rolls back
  that column only; run it again. It is idempotent: a value already `SE::`
  is skipped.
- For a column with a hash beside it, the hash is recomputed from the
  plaintext in the same `UPDATE`.
- It does not re-encrypt ciphertext under a new master key version, and it
  does not recompute hashes of rows already sealed.

Run `--check` after switching sealing on, after a migration adds a sealed
column, and whenever you want proof that nothing is in the clear.

## A data principal reports a problem with her record

- **She cannot see a consent.** Consents are listed per notice from
  `v_current_consent`; a superseded artefact is under history. If the link she
  used was for a different account (a different mobile), the consent is on
  that account.
- **She withdrew and still sees "consented".** Withdrawal writes a new
  artefact; the current view resolves the chain. If the page is stale,
  reload; if the database disagrees, read the chain with `scripts/db.py` and
  look for the artefact whose `supersedes_consent_id` is the old one.
- **She was shared with someone and does not see it.** Disclosures come from
  `export_line`. An export that failed after the file was written cannot
  exist: the record and the file are one transaction.

## A rights request is stuck

- **It will not move to in progress.** Read `GET /requests/{uuid}/transitions`;
  the blocked reasons are the missing prerequisites (not verified, not
  classified, intent not confirmed, event not evidenced, reviewer not
  assigned).
- **A ticket was issued and nobody was told.** The holder's row on the
  request says how they are reached. With a console login the ticket is in
  their **My tasks** and they are emailed it in full; an internal address with
  no login is given a temporary login (see "A holder cannot sign in"); any
  other address is emailed only a link to the portal (`/ticket/…`). Check the
  notifications queue and the transport; locally, the outbox.
- **An outside holder cannot open their ticket.** The link stops working once
  the ticket is sent to somebody else - they need the newer email. The code
  goes to the address on the ticket, never one they type; it lasts ten
  minutes and the ticket then stays open an hour in that browser
  (`HOLDER_TICKET_SESSION_S`). "This link is not valid" on every link means
  the API cannot find the ticket (wrong environment); sealed text on the page,
  or `/dkms/decrypt` answering 401, means the portal's
  `NEXT_PUBLIC_TICKET_COOKIE` does not match the API's `HOLDER_TICKET_COOKIE`.
  The DPO can always record the answer for them from the request.
- **The office's bell shows unread messages on a closed request.** Threads
  stay readable after closure; reading them clears the count.
- **The sweep did not close an unverified request.** It runs at 02:30 and
  closes requests past `RIGHTS_UNVERIFIED_CLOSE_DAYS`. Check beat is running
  and there is exactly one of it.

## An export is refused: "This export cannot go"

`transfer_refused` (422). Every row's destination - the processor running its
site - was checked under s.16 and at least one failed; the message names each.

- **"… has no recorded location - record its country first."** Edit the
  processor on the Processors page and give its two-letter country. Unknown is
  refused on purpose: a transfer the platform cannot place is not one it can
  call lawful.
- **"… is in XX, restricted by <notification>."** The country is on the
  restricted list. Nothing is to be done at the export: either the site must be
  run by a processor elsewhere, or the restriction lifted when the Government
  lifts it (Processors page, *Restricted countries*, DPO only).
- **"… is in XX, and PURPOSE does not permit a transfer outside India."** A
  purpose the people in the file granted says their data stays in India. That
  is what their notice told them; the purpose, not the export, is where to
  look.

The refusal is in the audit trail as `export.refused`, with the processors and
causes and none of the people.

## An erasure is not finishing

An applied erasure or redaction is quarantined at once and erased only when
every store holding it is confirmed (S2-03). The request's scope card shows
each store as it stands; the same rows are `rights_item_execution`.

- **"Waiting - no holder has been asked for this asset's copy."** The asset's
  source belongs to a processor with no holder on this request. Derive the
  holders, confirm the one for that processor, and issue its ticket.
- **"Waiting for the holder's ticket to come back."** The holder has not
  returned. Chase or escalate it as for any ticket; the return carries the
  item on by itself. A return can only be recorded while the request is open:
  if the holder answers after the response went out, the item stays waiting -
  record what happened on the request and escalate to the DPO.
- **"Failed (…)".** A store raised; the class name is recorded, never the
  message. It is retried by the 02:30 sweep and on every ticket return, or
  press **Try again now** (`POST /requests/{uuid}/scope/{item}/execute`).
  Something that fails every time is a defect: the worker and API logs carry
  `rights.erasure_failed` with the item.
- **"The holder says it could not erase its copy" / "erased only part of
  it".** The holder returned its ticket saying it fell short. Nothing retries
  that: **send the ticket back** with what is still needed, and the item
  carries on when the holder returns it saying it did all of it. If it never
  can, the response goes out partial and says so.
- **"Stopped until the hold is released."** A legal hold covers the asset or
  the person. Nothing is erased while it stands. Only the DPO places and
  releases one (`/legal-holds`); releasing it carries the item on at once.

What is never erased, by design: consent artefacts, the audit trail, the
export files processors were sent and the response packages she was given
([ADR 0019](../decisions/0019-erasure-reaches-every-store-but-the-record.md)).
Backups are not covered yet: there are none (P-03), and whether one holding an
erased item is scrubbed or left to expire is waiting on Legal.

## An incident is reported

The platform logs the incident, records whether it is a breach and tracks
every duty; people contain it, validate it and submit to the regulators
([breaches.md](../domain/breaches.md), [ADR 0037](../decisions/0037-a-public-report-waits-apart-and-the-platform-mails-the-organisations-board.md)).
Who may declare a breach, how evidence is preserved and whom to escalate to
belong to the manual breach procedure (backlog P-06, with Legal); this entry is
only the platform's part. Only the two officers can see or use the register.

Anybody may report through the public link; before the first breach, fill in
**Breach settings**, so that the right people hear of a report and the
organisation's board has addresses to be mailed at. Tick **Mandatory** on any
address every report must reach: the sender cannot leave it out. Every change to
that list is mailed to the DPO and the Legal PoC; one neither of you made is the
alarm.

1. **Log it at once** - **Breaches → Log an incident** - with the time it was
   *first noticed*, not the time you are typing. It gets an `INC-` reference. A
   report from the public link is already waiting under **Reported through the
   public link**: read it, and **Claim** it for your office or **Dismiss** it
   with a reason. Claiming logs it under the number it arrived with, on no clock.
   If it may be a reportable cyber incident, press **Mark reportable to
   CERT-In**: the six hours run from first noticed, and the page shows what is
   left. A reporter saying it is one does not do this for you.
2. **Record the validation** as soon as it is made: is it a personal data
   breach under s.2(u)? The first *yes* needs the time the organisation became
   aware, **records the breach** with a `BR-` reference - quote that one from
   now on - and creates the Board, principals and organisation's board duties
   with their clocks. *No* marks them not applicable and keeps the reasoning,
   and the incident can close. Revise it as a new validation if it changes;
   nothing is edited, and a breach reference once issued stays. A *yes* after a
   *no* completes on its own the board's duty, if one of its reports reached the
   board meanwhile, and the initial intimation or the 72-hour report, if a report
   for it was filed with the Board meanwhile, and mails nobody. Notices to the
   people affected are not: if they all landed while the *no* stood, press
   **Send** again on **People & notices**, which sends nobody a notice twice and
   completes that duty.
   **CERT-In does not go with a *no*.** If the mark was a mistake, press **Not
   reportable to CERT-In** on its row, at any point, before validation or after,
   and say why: the duty is set aside and nobody is mailed. It is refused once the
   duty is done or a report has been filed. **Mark reportable to CERT-In** brings
   it back on the same clock; a later *yes* does not.
3. **Notify the organisation's board** - within thirty minutes of that *yes*, by
   internal policy. **Notify Organization Board** at the top of the page drafts
   the report; read it and change what needs changing. **Who it goes to** shows
   every name and address under **Breach settings**, all ticked: untick any this
   report should not go to, or add an address for this report alone. A mandatory
   one cannot be left out. **Send to the board**: the addresses chosen are mailed,
   and the duty completes when the mail lands, naming who was reached. If it
   reached nobody the duty stays outstanding. An address it did not reach shows on
   **Reports**, with **Try again**, which tries only the addresses that version
   went to; an address added to the list since is reached by a new version
   ([below](#a-report-did-not-reach-the-organisations-board)).
4. **Keep the assessment current** - each revision is a new row - with the
   categories exposed and, per category, whether it was sealed and whether its
   key was exposed. None of that delays or removes a duty. The people affected
   and the notice may be prepared while validation is pending; **Send** waits
   until the breach is recorded.
5. **Write the reports** on the **Reports** tab: the initial intimation and the
   72-hour report for the Board, the report to CERT-In if it is reportable, and
   a closure report if one is wanted. **Finalising** one freezes it and mails the
   addresses chosen from the organisation's board's list for its information; it
   does not reach the regulator. A report to CERT-In finalised before the *yes* is
   held, and goes to the board at the first *yes*
   ([below](#a-report-to-cert-in-is-held-for-the-validation)).
   **Send it through the regulator's own channel yourself**, then **record it as
   sent** with the proof of internal approval, the mail you sent, when you sent
   it and the reference returned. That is what completes the duty: the platform
   never submits, and there is no other way to mark it done. If the Board allows
   longer for the detailed report, record the **Extension**; its due time moves,
   the intimation's does not.
6. **Close it** once validated and every duty is done or not applicable. The
   page lists what is in the way. A closure report never is. Reopen it with a
   reason if more is found.

If a duty shows overdue, it is overdue: the due time was stored when the duty
was created and the page is not wrong. The record of a late submission is the
filing with the real time it was sent. A time mistyped at recording cannot be
edited - the clocks were stored from it; note the correct time in the report and
in the next assessment revision.


## A breach ticket is not being answered

A ticket past its **Resolve by** date counts under **Breach tickets past their
resolve-by** on the officers' dashboards and shows in red on the breach's
**Tickets** card.

1. **Open it** and read the thread: a question the holder asked may be waiting
   on you.
2. **Write on the thread** - the holder is not emailed the words, so tell them
   in person too if it is urgent. Sending back or reopening a ticket emails them
   that a ticket is waiting.
3. **Check it reached them.** The email says only that a ticket is waiting and
   goes to the address on their account; look in the outbox locally, or ask the
   holder whether they received it.
4. **Withdraw it** with a reason if the wrong person was asked, and assign the
   right one. The breach cannot close while a ticket is issued or returned.

## A holder cannot sign in

Somebody given a temporary login - for a breach ticket (S3-09) or, since 0049,
a rights ticket sent to an internal address - says the console will not let
them in. Their row on the breach's **Tickets** card, or on the request's
**Holders and tickets** card, says which state they are in. For a rights
ticket, read "breach" below as "request".

| Tickets card shows | Cause | Do |
|---|---|---|
| **Temporary login · not yet signed in** | They have not set a password: the email's code expired (`STAFF_INVITE_TTL_H`), went to spam, or was never sent | **Send a new code** on the page the email links to, or "Forgotten your password?" on the sign-in page, sends a working code to the same address; an administrator can also **Resend invitation** while the account is pending. Locally the code is in `var/outbox.log`; otherwise check the worker and `/ready` as for any code |
| **Temporary login**, but "Those credentials are not valid" | A wrong password, or the account is locked after five tries | As for staff: wait thirty minutes, or a reset |
| **Temporary login · read only**, signs in but cannot write | Their ticket was withdrawn or the breach closed; their part is over | Intended. If they still need to act, **Reopen** their ticket; they are emailed that it is waiting. A closed breach must be reopened first |
| **Temporary login · read only**, and "Those credentials are not valid" | An administrator chose **End temporary access**, which clears the password | Intended. Assigning them again sends a new access email |
| No badge, and they are not staff | The address belongs to an account that was not active staff when asked - a suspended account is refused at assignment | An administrator reactivates the account, then assign again |

A code typed on the **portal** signs them in as a data principal, never to
their ticket: the console is where an internal holder works. (A holder
outside the organisation is the other way round: it has no login, and answers
on the portal by its ticket's link.)

## A grant is still open on a closed breach

A holder keeping a read-only login after a breach closes is intended
(2026-10-06). An *open grant* is not: closing a breach ends every grant on it
in the same transaction, so this should not happen. Check it:

```sql
SELECT a.access_uuid, b.reference, a.granted_at
  FROM breach_temporary_access a JOIN breach b USING (breach_id)
 WHERE a.ended_at IS NULL AND b.status = 'closed';
```

Any row is a **critical** finding ([monitoring](monitoring.md#what-to-alert-on)):
the record says somebody may still act on a matter that is over.

1. **If they must lose the login,** an administrator opens **Users**, finds the
   person and chooses **End temporary access**. That ends every grant they
   hold, puts the account back (switched off if it was made for a breach, back
   to `data_subject` otherwise), clears the password and revokes every session.
   Never edit `auth_user` by hand: the grant row would stay open.
2. **Find out how it stayed open** - the trail has `user.temporary_access_granted`
   and, if anything ended it, `user.temporary_access_ended` with the cause - and
   report it as a defect.
## A breach notice did not reach somebody

**Notice to the affected people** on the breach's page shows, per version and
channel, how many notices are delivered, queued and failed, and lists each
failure with its error's class. Her account is written to at the send and
cannot fail; email and SMS are sent by the worker.

- **Queued and not moving.** The worker is down, or not listening on the
  `notifications` queue: see "The worker is running but nothing happens". A
  queued delivery is sent when it comes back. One queued for more than fifteen
  minutes with the worker running was lost before the worker saw it: press
  **Send** again, and it is queued again - the same delivery, sent once.
- **Failed - `DkmsUnavailable`, `ConnectionError`, `TimeoutError`.** The key
  service or the transport was away for longer than the worker's retries (about
  two and a half minutes). Bring it back and press **Send** again: each failed
  delivery gets one new attempt, and nothing delivered is sent twice.
- **Failed - `NoContact`, `SealedValueUnreadable`, anything else.** No retry
  will mend it: her contact is gone or cannot be opened. The notice is in her
  account regardless. Put a working contact on her record, then Send again.

*Principals notified* completes only when every listed person's every channel
has an outcome, so a queued delivery holds it open, and a recorded failure does
not. The worker log carries `breach.notice_failed` with the delivery, never the
address.

## A report did not reach the organisation's board

**Reports** on the breach's page shows, per version, how many addresses are
delivered, on the way and failed, and lists each with its error's class under
**Address by address**. **Try again** shows when pressing it would do something,
and the answer says what it did: how many addresses it is mailing, that the duty
completed, or that there was nothing to send. A press mails nobody the account
shows has the report, so pressing it twice sends nothing twice.

- **On the way and not moving.** The worker is down, or not listening on the
  `notifications` queue: see "The worker is running but nothing happens". After
  fifteen minutes the line reads **held up**. Press **Try again** once: it queues a
  new attempt and the line reads on the way again. If the first task ever runs, it
  stands down.
- **Held up, with `breach.report_unrecorded` in the worker log.** The mail has very
  likely gone, and only its outcome was not written. A task is retrying that for
  about a quarter of an hour; bring back the database or the key service. The claim
  is kept for an hour, so **Try again** stands down meanwhile and nobody is mailed
  twice. If the retries run out the address stays held up, and after the hour **Try
  again** mails it again. That one duplicate is the price of putting it on the
  record.
- **Failed - `DkmsUnavailable`, `ConnectionError`, `TimeoutError`.** The key service
  or the transport was away for longer than the worker's retries (about two and a
  half minutes). Bring it back and press **Try again**.
- **Failed - `EmailRejected`, anything else.** No retry will mend it: the address
  is wrong or refused. Take it off the list under **Breach settings** (make it
  optional first if it is mandatory), add the right one, and send a new version to
  it: **Try again** tries only the addresses this version went to, never one added
  since. Or, for this report alone, add the right address in the new version's
  window.
- **Delivered: finish on the Reports tab**, with the duty outstanding. The mail
  landed, and re-reading the duty failed. Press **Try again**: it re-reads the duty,
  which completes, and mails nobody.
- **`breach.board_duty_unsettled` after a *yes***: a report reached the board while
  a *no* stood, and the key service could not open a name for the duty at the
  *yes*. Press **Try again** on any version of the board's report, the newest
  included: it reads every version, oldest first, and completes the duty from the
  first that has run its course and reached the board; a version still sending is
  passed over. If the key service is still away the press fails (503); bring it
  back and press again.
- **Nobody it went to can be reached any more**: every address it was sent to has
  been taken off the list since. **Try again** has nobody to try while they stay
  off. Write a new version, which offers the list as it now stands.
- **Nobody is on the organisation's board list** when finalising. Add the addresses
  under **Breach settings**, or add an address for this report alone in the window.
- **Not changed: a service it needs did not answer just now** under **Breach
  settings** (503). Either the broker could not take the officers' mail (every change
  to the board's list mails both officers) or the key service could not seal a new
  address; either way nothing was changed. The API log names which. Bring back Redis
  or the worker's broker (see "The worker is running but nothing happens") or the key
  service, and try again.

The duty's time is when the first address was reached, so a late last address does
not make it late. The worker log carries the delivery, never the address.

## A report to CERT-In is held for the validation

A report to CERT-In finalised before the incident is validated *yes* reads **held**
on **Reports**, line by line: nothing has gone to the board yet, and that is meant.
The platform never sends to CERT-In; a person does, whatever the board's mail does.

- **It goes at the first *yes***, to the addresses chosen when it was finalised,
  less any taken off the list since, and the lines move to on the way. A *no* does
  not drop it: it waits for the first *yes*, and if the incident closes on a *no*
  the board never gets it. **Try again** is not offered while it is held (409
  `report_held`).
- **The *yes* came and it reads not sent**, with *Report held for the board not
  sent at the validation* on the trail (its detail reads `cert_in_set_aside`).
  CERT-In was set aside at that moment.
  Nothing sends it by itself later. If it is reportable after all, **Mark
  reportable to CERT-In**, then press **Send to the board** on that version, or
  write a new version.
- **The *yes* came and nobody it was chosen for was on the list**: every address
  it was finalised for had been taken off the list by then. The same trail row says
  it was not sent (its detail reads `nobody_on_the_list`). **Try again** has nobody
  to try while they stay off, and tries one put back since; otherwise write a new
  version, which offers the list as it now stands.
- **Which of the two it was** is the trail row's word, and the report's mail on
  **Reports** serves the same (`withheld_because` in `GET /breaches/{uuid}/reports`):
  an address put back on the list or taken off after the *yes* does not change it,
  so do not read the reason from the list as it stands now.
- **An older version reads not sent: a later version replaced it.** Only the newest
  finalised version goes at the *yes*. Nothing to do.
- **Recorded as sent while held.** The CERT-In duty is done; the board's mail still
  waits for the *yes*.

## Somebody asks what happened to a record

Open the record on the console and press **Audit trail**, or on the Audit
trail page use **About** to find the person or record by name. The summary
strip shows the shape (which areas, which events, which days) before the
rows; **Export CSV** takes the same rows away, and the export is recorded.
Details in [audit-trail.md](../domain/audit-trail.md).

## The audit chain reports a break

`GET /audit/verify` or the 03:00 task names the first row that does not
verify. Treat it as a page.

1. Do not write to the database until you know why.
2. Read the named row and its predecessor with `scripts/db.py`. A row whose
   `prev_hash` does not match the previous row's `hash` was inserted out of
   order or altered.
3. If the rows were altered, that is an incident: preserve the volume, take a
   snapshot, and escalate to the DPO.
4. If the break dates from before migration 0014 and under concurrent load,
   it is the historical defect that migration fixed (the chain position was
   drawn before the lock). The rows are genuine but out of order; verify from
   the row after the break to confirm the rest is sound, and record the
   finding.

## A data principal cannot record her consent

- **"Read the notice before recording a decision"** (`notice_not_served`):
  the server has no record of rendering the notice to her through this link
  in this language within six hours. Reloading the notice page writes one.
  If it recurs immediately, Redis is not accepting writes; see below.
- **"This page has been open too long"** (`notice_stale`): the same, after
  six hours. Reload.
- **"That language rendition is not legally approved"**: the rendition she
  chose has no approval stamp; the DPO approves it on the notice.

## The API is up but everything answers 503

`/ready` says which dependency is missing. The API is fail-fast at startup;
a 503 stream means a datastore vanished after start. Fix the datastore; the
pool reconnects.

- **`encryption` not ok:** the key service is unreachable from the API, or
  answered an error. The detail names the URL and the reason. Writes that
  carry personal data answer 503 "The encryption service is unavailable".
  Sign-in lookups keep working and reads still answer, sealed - but the
  portals cannot open them, and no message can be sent.
- **`migrations` not ok, naming two revisions:** the database is behind the
  code. Run `alembic upgrade head` from the release's `backend/api`, in its
  virtualenv, with the same `.env` the API uses.
- **Writes to Redis fail with OOM:** Redis is at `maxmemory` and runs with
  `noeviction` on purpose, so it refuses rather than evicting live sessions
  and codes. Raise `maxmemory` or find what is filling it (`redis-cli
  --bigkeys`); rate counters and codes expire within the hour, sessions
  within eight. **Celery's task results** live in database 2 and are kept 24
  hours (`result_expires`, `tasks/app.py`); a burst of tasks fills it - on
  2026-10-08 an integration run that queued about a hundred thousand emails
  did. `redis-cli -n 2 dbsize` counts them; if database 2 is
  `celery-task-meta-*` keys, `redis-cli -n 2 flushdb` frees it. Never flush
  database 0 (sessions, codes) or 1 (the queues).

## The worker is running but nothing happens

- It must consume the queue the task was put on. The full list:
  `high_priority`, `email`, `documents`, `reports`, `notifications`,
  `default`. A worker started with a shorter `-Q` silently leaves the rest to
  pile up.
- Beat must be running for the scheduled tasks, and only one of it. Two beats
  double every scheduled job.
- Tasks are idempotent; re-running one that half-completed is safe by design.

## A report stays "queued" or says "failed"

Reports are made by the worker on the `reports` queue (ADR 0045).

- **Queued for long:** no worker consumes `reports` (check its `-Q`), or the
  broker dropped the task after the commit. Ask for the report again; the
  stale row can be deleted from Analytics, Reports.
- **Failed:** the row says why. `ValidationFailed: File exceeds … MB` is
  `MAX_UPLOAD_BYTES`, which bounds every stored file, reports included: narrow
  the period, or raise the setting. Anything else is in the worker's log as
  `report.failed`, with the report's uuid and never a figure.
- **"This report's file does not match what was made":** the file under
  `UPLOAD_ROOT/reports/` changed after it was made. It is not served; restore
  it from backup, or make the report again.
- **A scheduled report did not arrive:** beat runs `run-report-schedules` at
  minute 7 of every hour; the schedule's *last run* says whether it ran. The
  mail goes only to active accounts of the roles it names, by the
  *A scheduled report* message, with the file attached (at most 10 MB of
  files per email).

## A migration failed halfway

Every migration is one transaction; a failed one rolled back. Read the
error, fix the cause, run `alembic upgrade head` again. Migration 0004 and
0015 deliberately refuse to apply while rows that break the new rule exist;
fix the rows first. `alembic downgrade -1` is supported by every migration if
you need to step back.

## Migrations 0028 and 0030: the ones that call the key service

Every other migration is SQL. These two backfill hashes in Python, inside
the migration's transaction:

- **0028** adds the `*_hash` columns (named `*_idx` until 0029) and fills
  them from the lookup columns. A value already sealed is opened through the
  key service to be hashed.
- **0030** adds the name `*_ngrams` columns on `auth_user`,
  `rights_request` and `nomination`, and fills them by opening every name.

Plaintext rows are hashed where they are; only sealed values need the key
service. So, before running them against a database with sealed rows in it:

1. The key service is reachable at the `DKMS_URL` of the shell running
   `alembic`, and holds the master key the rows were sealed with. If it is
   not, the migration fails and rolls back - which is right: a half-filled
   index is rows nobody can find.
2. `DKMS_ENABLED=true` in that shell. With it false, a sealed value cannot
   be opened and the migration fails naming the setting.
3. `BLIND_INDEX_KEY` in that shell is the one the API will run with. The
   hashes are computed under it; a different key writes hashes the API will
   never match.
4. Expect the tables locked for the duration. The columns are added first,
   and `ALTER TABLE` holds its exclusive lock until the migration commits,
   so `auth_user`, `nomination` and `rights_request` refuse reads and writes
   while every row is hashed. Run them in a maintenance window, with the API
   and worker stopped.

## Monitoring: Grafana will not open, or an alert needs reading

- **"Monitoring is not set up"** on the console's Monitoring page: `GRAFANA_URL` or
  `MONITORING_TOKEN_PRIVATE_KEY` is empty on the API. Both are needed.
- **Grafana answers "invalid JWT"** after **Open monitoring**:
  - Grafana's `/etc/grafana/cmp-jwks.json` does not hold the API's current public
    key. Rewrite it with `python -m cmp.infrastructure.monitoring_token` and
    restart Grafana.
  - Otherwise, the two servers' clocks differ by more than a few seconds: the token
    lasts 60.
- **An administrator has left.**
  - Deactivate their console account first, so no new token is issued.
  - Delete their user in Grafana (Administration, Users).
  - A Grafana session they still hold ends within 12 hours.
- **The console is down and Grafana is needed:**
  1. Set `GF_AUTH_DISABLE_LOGIN_FORM=false` in grafana-server's environment and
     restart.
  2. Sign in as the sealed `admin`.
  3. Undo the setting afterwards. The use is in Grafana's log.
- **A `[PAGE]` mail.** It names the alert, and its runbook line when it has one.
  The **Platform overview** dashboard says what else is down. The **Logs**
  dashboard's saved searches find the event.
- **The daily `Watchdog` mail stopped.** Prometheus, Alertmanager or the mail relay
  is down: until it is fixed, nothing alerts.
- **`/metrics` answers 404 to the monitoring.** The scraper is not in
  `METRICS_ALLOWED_IPS`, or it came through a proxy. Alloy scrapes over loopback
  on the same machine, which the default allows.

## Disk is filling

- `uploads`: proofs, notice documents, ticket attachments and response
  files. Nothing here is deleted by the application.
- `var/outbox.log` in local: grows with every code sent. Truncate it.
- Redis: sessions and codes expire on their own; a rate counter lasts an
  hour; a task's result (database 2) lasts 24 hours.

## Resetting a development machine

```bash
cd backend/api && . .venv/bin/activate && python scripts/reset_dev.py
```

Never on staging or production; the script refuses, and the refusal is the
point.

## Where the logs are

| Process | Where |
|---|---|
| API | stdout, JSON in production, every line with `request_id` |
| worker, beat | stdout |
| key service | stdout; `dkms.ready` at start names the provider and pool |
| a portal's server | stdout; `[dkms] …` lines when a decrypt fails, never a value |
| a reverse proxy, if one is in front | its own access log; scrub the tokens in `/c/{token}`, `/rights/nominations/{token}`, `/holder-tickets/{token}` and the portal's `/ticket/{token}` there too, as the application does |
| what was sent to whom | `audit_log` entries of type notification, and in local the outbox |

Signals worth an alert are listed in
[monitoring.md](../operations/monitoring.md).
