# The API

One FastAPI service, 391 endpoints over 342 paths, all under the API's root
with no version prefix. The interactive reference is at `/docs` in local
development, and `backend/api/openapi.json` is the same document, regenerated
from the application whenever a route or schema changes. This page is the map;
the reference is the territory.

## Route families

| Family | Audience | What it covers |
|---|---|---|
| `/auth/*` | staff and data principals | password sign-in, MFA, self-registration and its verification, one-time-code sign-in, sessions, password reset |
| `/c/{token}/*` | public | the consent flow: validate the link, register, confirm contacts, read the notice, record consent |
| `/rights`, `/rights/*`, `/notice/{uuid}` | public | the rights information page, the public request form and its verification, nomination acceptance, the nominee's entry point, the public notice viewer |
| `/holder-tickets/{token}/*` | public: an outside holder, by its link (0049) | what the link opens, a code to the address on the ticket and the check of it, the ticket, writing to the office with a file, the answer, a file's download, signing out. The portal's `/ticket/{token}` page calls these |
| `/me/*` | the signed-in data principal | profile, consents and their history, disclosures, requests, files, disputes, nominations, notifications |
| `/projects/*`, `/approvals/*`, `/sites/*` | staff | projects and their transitions, processors and their decisions, approvals and proofs, sites, owners, agents and links |
| `/purposes/*`, `/processors/*`, `/sources/*` | staff | the registry: purposes, processors and their respondents, data sources and their owners |
| `/notices/*` | staff | notices, purposes on a notice, language renditions, checklist, publication, document import |
| `/notice-templates/*` | the DPO writes; staff look one up by its ID | notice templates before a project exists (0044): write, retire, purposes, languages, and the look-up by `TPL-####` before one is copied into a draft notice |
| `/links/*`, `/consents/*` | staff | consent links, the consent register, artefacts, grants, history |
| `/exports/*`, `/imports/*`, `/collections/*`, `/assets/*` | staff | the disclosure register, import batches, collections and their exceptions, assets and their subjects |
| `/requests/*`, `/tickets/*` | DPO, administrator; respondents for tickets | the rights register and every action on a request; a respondent's own tickets |
| `/legal-holds/*` | the DPO | holds that stop an erasure of an asset or a person, and their release (S2-03) |
| `/restricted-countries/*` | the DPO; the administrator reads | the s.16 restricted-country list: read, restrict, lift (S2-04) |
| `/breaches/*` | the DPO and the Legal PoC, each on its own office's records; every other role is answered 404 | incidents and breaches, the shared intake of reports from the public link, their duties, the people affected, notices, the reports and the Board's and the organisation's board's documents, breach tickets |
| `/breach-tickets/*` | every member of staff and the temporary ticket holder, their own only | breach tickets addressed to me (S3-08): read, write, return, change the date, and bring in a colleague (S3-09). Managing them is `/breaches/{uuid}/tickets/*`, the DPO's and hidden |
| `/breach-settings/*` | the administrator, the DPO and the Legal PoC | who is told of a report from the public link, and the addresses of the organisation's board (0058) |
| `/incident-reports/*` | public, with a code to the address given | report an incident with no account (0058, [ADR 0037](../decisions/0037-a-public-report-waits-apart-and-the-platform-mails-the-organisations-board.md)) |
| `/delegations/*` | staff | delegation (Delegate in the console): arranging it, ending it, what I hold |
| `/messages/*` | administrator, DPO | the words of every message the platform sends: list, replace per channel, preview, reset |
| `/users/*` | administrator, DPO | accounts, roles, sessions |
| `/audit/*` | DPO, administrator | search the trail by actor, role, subject, record (by uuid), event, area, period and free text; the summary over the same filters; the vocabulary; the name lookup behind the pickers; a CSV export (recorded in the trail); one entry; verify the chain |
| `/dashboard`, `/notifications/*`, `/meta/*` | signed in | the role-aware landing aggregate, notification resend, enumerations and version |
| `/health`, `/ready`, `/metrics` | operators | liveness, readiness, Prometheus |

Public routers are mounted before authenticated ones so that `/c/{token}` can
never be shadowed by a path parameter on another router.

## Authentication on the wire

- A session is an `HttpOnly`, `SameSite=Lax` cookie, `cmp_session`, holding
  an opaque id; the session itself lives in Redis. There is no bearer token.
- An outside holder has no session. After the code, its `HttpOnly`,
  `SameSite=Strict` cookie `cmp_ticket` opens one ticket for an hour, and only
  on `/holder-tickets/{token}/*`, whose path must name the same link
  ([authentication](../security/authentication.md#outside-holders-of-a-rights-ticket)).
- Unsafe verbs carry the double-submit CSRF header `X-CSRF-Token`, copied by
  the page from the readable cookie `cmp_csrf`.
- A request carrying `X-CMP-Background: 1` is authenticated like any other
  but does not slide the session's idle window: it is how a page polling on a
  timer says it is not the person's activity ([sessions](../security/sessions.md)).
- A staff sign-in returns `mfa_required: true` and a **partial session** that
  authorises only `/auth/mfa/verify` and `/auth/mfa/resend`. Every other route answers 401 with code
  `mfa_required` until the code is verified.
- Both portals reach the API through their own `/api` proxy so the cookie is
  first-party. A direct cross-origin call from a browser will lose it.

Details: [sessions.md](../security/sessions.md),
[csrf.md](../security/csrf.md),
[authentication.md](../security/authentication.md).

## Conventions every route follows

**Identifiers are uuids.** No integer primary key appears in a path, a body,
an export or a log. Three capability-shaped exceptions carry a token instead:
`/c/{token}`, `/rights/nominations/{token}` and `/holder-tickets/{token}`.

**Lists are cursor-paginated.** `limit` and `cursor`; never an offset, which
skips or repeats rows while a collection campaign is writing. Cursors are
HMAC-signed because they are interpolated into the next query's comparison.

**Unknown query parameters are refused** with 400. A filter that is silently
ignored returns every row to somebody who asked for some.

**Scope is in the query.** A row outside the caller's scope is never selected,
so it answers 404. 403 is reserved for a row the caller can see but may not
act on, and every 403 is audited.

**Enumerated fields arrive as plain strings** and are converted inside the
service through one helper, so an unknown value answers 422 with the valid
choices named, never 500. See
[ADR 0008](../decisions/0008-unknown-choices-are-422.md).

**The server keeps the facts that make a record evidence.** The consent call
does not carry `served_at`: the server recorded the serving when it rendered
the notice, and refuses a consent without one. The field is still accepted
from older clients and ignored. See
[ADR 0011](../decisions/0011-server-held-notice-serving.md).

**Personal fields travel sealed.** A name, a contact, a date of birth, a
reason: every column the platform seals is served as stored, a string starting
`SE::`. The portal's API client opens them through its own server route before
a page sees them. A client that is not a portal receives ciphertext. The
OpenAPI document types these fields as strings, which they are. See
[docs/dkms/](../dkms/README.md).

**Search over sealed columns is exact, except for names.** A `q` that is an
email, a mobile, a username or an employee number matches the whole value,
through its keyed hash; part of an address finds nothing. A name is matched by
part of it, three characters or more, through hashed runs of three characters
- candidates, so `ana` may find `banana`. A term shorter than three characters
matches no name. See
[ADR 0017](../decisions/0017-lookup-by-keyed-hash-and-name-ngrams.md).

**Readiness is specific.** `GET /ready` checks PostgreSQL, Redis, the schema
revision, the key service and that file storage can be written, one named
check each, and answers 503 when any
fails. It names the deployed schema revision and the one this build expects.

## The error contract

Every error, from a validation failure to a rate limit, has one shape:

```json
{
  "error": {
    "code": "transition_blocked",
    "message": "Identity is not verified",
    "field": null,
    "request_id": "63c282acee7f4718b3a1c0c1a9f2e6d4"
  }
}
```

| Status | Codes seen most |
|---|---|
| 400 | `otp_invalid`, `registration_incomplete`, `bad_request` |
| 401 | `unauthenticated`, `mfa_required` |
| 403 | `forbidden`, `csrf_failed` |
| 404 | `not_found` - including rows outside scope |
| 409 | `conflict`, `transition_not_permitted`, `transition_blocked`, `already_verified`, `site_exists`, `item_applied`, `no_holders`, `language_unapproved` |
| 422 (consent) | `notice_not_served` when no serving of the notice to this person exists; `notice_stale` when it is older than six hours |
| 422 | `validation_failed`, with `field` naming the input |
| 429 | `rate_limited`, with a `Retry-After` header the browser may read |
| 503 | `service_unavailable` - a datastore or the key service could not be reached; nothing was written |

The `request_id` is the correlation id the first middleware minted; quote it
when reporting a failure and the log line is one search away.

## Neutral answers

Some routes deliberately answer the same way whatever happened, because the
difference would tell a stranger something about who is registered:

- `POST /auth/register`: a sign-up without the over-18 confirmation is refused
  before the contact is looked up, the same 422 `adult_confirmation_required` on
  `adult_confirmed` whoever holds the contact (7bdb710, 0078). A contact already on any other account answers 409
  `contact_taken`, naming the field, by product decision, so this route does say
  who is registered; that includes a member of staff's or a breach holder's
  account still `pending` its first password, which is sent nothing (7bdb710)
  ([03-security.md](../backend/03-security.md#data-principal-sign-in)). A data
  principal's sign-up never finished answers 202, as a new contact does, and its
  codes are sent again, but the two are not always answered alike. The email is
  looked up only when the mobile matches nobody, so with an email already on
  another account an unfinished sign-up's mobile answers 202 where a new mobile
  answers 409 on `email`; and a resumed sign-up's codes go to the contacts it was
  first given, so an email typed now gets a code when the mobile is new and none
  when the mobile is an unfinished sign-up begun without that email
  ([authentication.md](../security/authentication.md#one-time-codes); open,
  [breaches.md](../domain/breaches.md#open-questions))
- `POST /auth/otp/request`: identical whether the contact is registered
- `POST /rights/requests`: a reference is issued either way; a code goes only
  to a contact on file, and the reply says it went to the contact held, never
  the one typed (2026-11-08)
- `POST /rights/requests/verify` and `POST /rights/nominee/start`: the same
  sentence for an unknown reference and a wrong code; on the first, also for a
  code of four to ten digits other than six and a spent budget of tries, which
  answer 400 `otp_invalid`, not 429; only the limit per address answers 429
  there. A malformed body (a code of fewer than four or more than ten digits or
  not digits, a reference shorter than six or longer than 24 characters) is
  refused by the schema with 422 `validation_failed`, the same for every caller
  (2026-11-08)
- `POST /auth/otp/verify`, `POST /c/{token}/otp/verify`,
  `POST /auth/password/reset/confirm`, `POST /rights/nominee/requests` and
  `POST /auth/register/verify`: a wrong code, a code of the wrong length and a
  spent budget of five tries answer 400 `otp_invalid`, "Invalid or expired code",
  as a contact, an email or a nomination nobody holds does; at the sign-in also a
  code typed with another contact of the same account. A code that is not four to
  ten digits is the schema's 422 `validation_failed` on all five, the same for
  every caller. Only the limit per address answers 429: 30 failures in fifteen
  minutes at the sign-in, the reset and finishing a sign-up, ten requests an hour
  at the nominee's; the consent link's tries never do (2026-11-08)
- `POST /auth/register/verify`: every refusal is the unknown mobile's, one
  sentence on one field, `mobile_code` - a mobile nobody holds, an account that
  cannot finish a sign-up or has nothing left to answer, a code left out for a
  contact still waiting, and a wrong, short or spent code for either contact. A
  code left out is no longer a 422, and a refusal no longer comes on `email_code`
  (bd6cef1)
- `POST /requests/{uuid}/verification/code` and `/confirm` on a request with no
  account: 403 `officers_only` to anybody but the DPO and the Legal PoC,
  whether or not the contact sent a dismissed report (2026-11-08)
- `GET /rights/nominations/{token}`: every failure is the same 404
- `/holder-tickets/{token}`: every way a link can fail - unknown, replaced,
  or its ticket not yet issued - is the same 404

## Rate limits and lockout

Bounded surfaces and their keys are listed in
[rate-limiting.md](../security/rate-limiting.md). The
ones a developer meets first: five sign-in failures lock an account for
thirty minutes; five one-time codes per contact per hour; five attempts per
code. The rate limits live in Redis under `rate:*`, which is why a test suite
clears its own buckets rather than waiting an hour; the lockout is `lfail:*` and
`lock:*`, keyed on the account, and a code's tries are `otpa:*`.

## Generated artefacts

| Artefact | Command |
|---|---|
| `backend/api/openapi.json` | `python -c "from cmp.main import app; import json; json.dump(app.openapi(), open('openapi.json','w'), indent=2)"` from `backend/api/`, in its virtualenv |
| `src/types/api-schema.d.ts` in each portal | `npm run api:types` while the API is running |

The portals' hand-curated types in `src/types/*.ts` are contract-tested
against the generated schema, so a field renamed on the server fails a unit
test on the client rather than a page at runtime.
