# Monitoring

## Logs

Structured, JSON in production, via structlog. Every line carries `request_id`.

The correlation id is minted by the first middleware and bound to a contextvar,
so a log line from the bottom of the stack carries it without anybody threading
it through four hundred signatures. A client-supplied `X-Request-ID` is honoured
so a caller can correlate across systems — sanitised and bounded first, because it
reaches a log line.

## The monitoring stack (2026-12-02)

Prometheus, Loki, Alertmanager and Grafana on a monitoring server, with Grafana Alloy
on every server ([ADR 0048](../decisions/0048-technical-monitoring-with-prometheus-loki-and-grafana.md)).
The configuration, and how to set it up, is in [ops/monitoring](../../ops/monitoring/README.md).

- **Where each signal below alerts.** Most are rules in
  `ops/monitoring/prometheus/rules/`, on metrics, or in
  `ops/monitoring/loki/rules/fake/cmp-logs.yml`, on the log events named here. They
  are mailed `[PAGE]` (somebody now) or `[TICKET]` (the same day).
- **Not alerts.** The record-level signals stay on the officers' dashboards:
  - breach duties overdue;
  - breach tickets past their date;
  - reports from the public link nobody claimed.

  Making them alerts is option B in the plan.
- **Grafana.** The administrator opens it from the console (**Monitoring**, **Open
  monitoring**). It holds no person's record.
- **The background work** is counted by task name in every worker
  (`cmp.tasks.monitoring`). `python -m cmp.tasks.monitoring` serves the counts, the
  queue depths and the workers answering. Its `cmp_task_last_success_timestamp_seconds`
  is what says a scheduled sweep has stopped.

| Dashboard | Shows |
|---|---|
| Platform overview | Each service up or down, requests, errors, sign-in codes waiting, alerts firing |
| API | By route and status, latency percentiles, slowest routes, routes answering 5xx, error log |
| Background work | Each scheduled sweep's time since its last success against its period, queues, workers, failures, run time |
| Key service and relay | DKMS calls, refusals, latency, batch sizes; the collector's messages, reasons, time on the queue, clock offset |
| Data stores and servers | PostgreSQL, Redis, CPU, memory, disks |
| Portal on AWS | The load balancer, the relay queue's oldest message, the sign-in canary (CloudWatch) |
| Logs | Saved searches for every alerting event; security lines; one request by its `X-Request-ID`; search by service and text |
| Web traffic | Signed-in staff and principals now, visitors a day, requests by app, browsers, systems and devices, busiest and slowest endpoints, page loads, refusals |

## Web traffic

Who uses the console and the portal, from what, and how much
([ADR 0051](../decisions/0051-web-traffic-is-counted-without-keeping-anybody.md)).
Counted on our own servers, with no script in the browser and no cookie.

| Figure | Where it comes from |
|---|---|
| Requests by app, status, endpoint, time | The API's metrics. The endpoint is the route pattern, never a token |
| Browser, operating system, device, script or person | The User-Agent, reduced on the API to families from fixed lists and then forgotten (`cmp.infrastructure.traffic`) |
| Visitors a day, per app | A Redis HyperLogLog of an HMAC of (address, User-Agent) under a salt that expires at midnight India time. About 1% either way. Cannot be added across days |
| Signed-in staff and principals: last 10 minutes, today, this month | The same, from the account number, under a salt that lasts the month |
| Page loads and the pages opened | One `page.view` line per full page load from each app's proxy: route pattern, referrer category, families. Console in Loki; portal in CloudWatch Logs |

What is never collected: an address, the User-Agent string, a cookie, a token,
a query string, a Referer beyond direct / internal / search / other, a name, an
email or a mobile. City and country are deferred (decided 2026-12-07).

**Kept.** Metrics 400 days (13 months of traffic figures). Log lines 30 days;
security lines (`category="security"`: sign-in, codes, sessions, permission
refusals, rate limits, the relay's key, and any request refused 401, 403 or
429) a year.

**Alerts** (`prometheus/rules/traffic.yml`, all `[TICKET]`):

| Alert | When |
|---|---|
| TrafficSpike | API requests over 30 minutes more than three times the same time a week earlier (and over 2 a second) |
| TrafficDrop | Under a third of the same time a week earlier, when that was over 0.5 a second: people may not be reaching the apps |
| RateLimitedRising | More than 100 requests refused 429 in 10 minutes |
| BotTrafficHigh | More than 30% of requests from scripts or crawlers for 30 minutes |
| TrafficCountsUnreadable | The exporter cannot read the counts from Redis for 15 minutes |

**The ticket system.** Alertmanager has a webhook receiver for it, not yet
routed: email stays the only channel until that system exists (switching on:
[INSTALL.md](../../ops/monitoring/INSTALL.md), section 12).

## What to alert on

| Signal | Means |
|---|---|
| `auth.login_locked_out` rate rising | Credential stuffing |
| `auth.access_denied` rate rising | Probing, or a permission change broke a workflow |
| `cmp.maintenance.verify_audit_chain` reporting a break | Investigate immediately — the trail has been tampered with or corrupted |
| `notification.batch_partial` | A transport is failing for some recipients |
| `upload.path_escape` | Traversal attempt, or a corrupted reference |
| Queue depth on `high_priority` | Somebody is waiting for a sign-in code |
| `after_commit.hook_failed` or `task.dispatch_failed` | A notification was due after a commit and the broker did not take it; the row exists, the message did not go |
| `sms.gateway_refused` | The SMS gateway, or Amazon SNS, refused a message: a 4xx other than 429 - a bad number, a bad token - or, from SNS, a `code` such as `InvalidParameter`, `OptedOut`, `AuthorizationError` or `bad_number` (a stored mobile that is no phone number). Not retried: the same request would be refused again. Codes to mobiles are not arriving. In the SNS sandbox every number not verified there ends here |
| `sms.not_configured` | `SMS_TRANSPORT=sns` and the worker found no usable AWS credentials (`reason` is botocore's class: `NoCredentialsError`, `ProfileNotFound`, …). Not retried, and no text leaves until the worker's environment has `AWS_PROFILE` and `AWS_SHARED_CREDENTIALS_FILE`, or a `credential_process`. Page on the first one |
| `sms.gateway_tls_failed` | The TLS handshake with SNS failed, almost always because the proxy inspects `sns.<region>.amazonaws.com`. Retried, and it will keep failing until the name is set no-decrypt on the proxy |
| `sms.gateway_busy`, `sms.gateway_timeout`, `sms.gateway_unreachable` | The gateway, or SNS, answered 429 or 5xx (or SNS throttled: `code`), timed out, or could not be reached. The message is retried with the task's backoff (five times, from five seconds); a steady stream means the gateway is down |
| Redis `used_memory` near `maxmemory` | Redis runs `noeviction`; at the limit it refuses writes and sign-in fails with 503 rather than silently evicting sessions. Celery's task results (database 2, kept 24 hours) are the usual filler after a burst of tasks |
| `cmp.maintenance.sweep_rights_requests` failing | Unverified requests are not being closed, holders are not being reminded (three days before, on the day, then daily while overdue), and erasures waiting on a store are not being retried; a clock is running unwatched |
| `cmp.maintenance.alert_breach_duties` failing | Runs every five minutes. While it fails, no DPO is emailed that a breach duty is about to fall due or is overdue; the register still shows the clocks |
| `rights.erasure_failed` in the logs, or `erasures_attempted` on `maintenance.rights_swept` staying high while `erasures_finished` stays at zero | An erasure store fails every time it is tried - a defect, not a holder being slow ([runbook](runbook.md#an-erasure-is-not-finishing)) |
| Rights requests past a checkpoint on the dashboard | The office is late; the response period is published and binding |
| **Breach duties overdue** on the DPO's dashboard (`breach_duties_late`) | A breach duty is past its due time - the organisation's board's thirty minutes from a validation of *yes*, CERT-In's six hours, the Board's 72 - or past the internal target for "without delay" once one is set. An overdue organisation's-board duty is critical like the rest: the board has not been notified. Statutory and the most urgent thing on the platform; wiring it to a page is part of P-08 |
| **Breach tickets past their resolve-by** on the officers' dashboards (`breach_tickets_overdue`) | Someone asked to act on a breach has not answered by the date given. Critical: the breach cannot close while the ticket is open |
| An open `breach_temporary_access` grant on a closed breach (the query in the [runbook](runbook.md#a-grant-is-still-open-on-a-closed-breach)) | **Critical.** The record says somebody may still act on a matter that is over; closing a breach should have ended the grant in the same transaction. (A read-only login kept after the close is intended.) Run the query on a schedule; it only reads |
| **Breach tickets returned** (`breach_tickets_returned`) | A holder has answered and waits on the Privacy Office to close the ticket or send it back |
| `breach.notice_failed` in the worker log, or failed deliveries on a breach's notices card | A notice to a person affected did not go by email or SMS after retrying. It is in her account regardless; see the [runbook](runbook.md#a-breach-notice-did-not-reach-somebody) |
| A failed report on a breach's **Reports** tab | The report did not reach an address it was sent to. **Try again** tries the addresses that version went to and has not reached, never one added to the list since; check the address under **Breach settings**, and send a new version to a corrected one. Watch the tab, not the log: `breach.report_failed` in the worker log marks only a failure no retry will mend, such as an address that cannot be opened, which is recorded at once. A mail that spends its retries, as in an SMTP outage, is recorded failed with no log line. See the [runbook](runbook.md#a-report-did-not-reach-the-organisations-board) |
| `breach.report_unrecorded` in the worker log | A report's outcome could not be written, usually a mail that has gone. `cmp.notifications.record_breach_report_result` retries the recording and nothing else, eight times over about a quarter of an hour, and the mail is not sent again. A line or two is a lock or a blip; a stream means the database or the key service is away ([runbook](runbook.md#a-report-did-not-reach-the-organisations-board)) |
| `breach_settings.nobody_to_tell` in the API log | An address on the organisation's board's list was added, taken off or marked, and no active DPO or Legal PoC account was there to be told. The change stands; the check it was meant to have did not happen. Look at the list under **Breach settings** and at who holds the two roles |
| `breach.board_duty_unsettled` in the API log (logger `cmp.breach.reports`, at warning, with the reference only) | A validation of *yes* could not complete the organisation's board's duty from a report that had already reached the board, because the key service did not open a name for it. The *yes* stands and the duty stays outstanding. **Try again** on any version of the board's report on the **Reports** tab reads every version again, oldest first, and completes the duty from the first that has run its course and reached the board, passing over a version still sending; with the key service still away the press answers 503. The worker's re-read after a later outcome reads them the same way |
| `breach.claim_not_kept`, `breach.claim_not_dropped` in the worker log | Redis did not answer while a send's claim was changed. One not dropped runs out by itself in eleven minutes. One not kept runs out then too, instead of holding for an hour, so **Try again** could mail an address whose outcome is still being recorded |
| **Reported through the public link** on the breach register, waiting | A report nobody has claimed or dismissed. No clock runs on it, and that is the risk: after the first email only this and the officers' dashboards, **Reported incidents waiting for an office**, say it is there. The card shows fifty at a time, the oldest first, with the total: a total climbing with reports nobody can act on is the intake being filled, which ADR 0037 says to revisit |
| `/ready` answering 503 with `storage` not ok | `UPLOAD_ROOT` cannot be written: approval proofs, manifests and export files would fail to save. Usually a volume not mounted, or mounted read-only, on this replica |
| `/ready` answering 503 with `encryption` not ok | The API cannot reach the key service: writes of personal data answer 503, and no message can be addressed |
| `message.not_sent` | The worker could not open a message's sealed recipient. The task retries five times, then the message is dropped; see the [runbook](runbook.md#no-message-of-any-kind-is-sent-and-the-request-said-one-was) |
| `dkms.unreachable` or `dkms.error` (API or worker) | The key service did not answer, or answered non-2xx. The line names the URL, never a value |
| `dkms.refused` | The key service refused a batch (422): a wrong data type for a value, or ciphertext it cannot open. Not transient |
| `[dkms] … unreachable` or `answered <status>` in a portal's server log | That portal cannot open what it is served; people see `SE::…` |
| The key service's `GET /health` failing | Everything above, at once |
| `python scripts/reseal.py --check` exiting 1 | Plaintext in a sealed column. Run it after any change to sealing and on a schedule; it only reads |

The audit chain alert is the one that matters most and fires least. Treat it as a
page, not a ticket.

## The key service

`GET /health` on port 32688 answers `{"status": "ok", "provider": …,
"workers": …, "max_records": …}`. It checks nothing beyond the process
being up; the API's `/ready` is what proves the API can reach it.

It logs `dkms.ready` at startup with the provider and pool size, and never
logs a value, plaintext or sealed.

## Metrics

Prometheus at `/metrics`, if the instrumentator is installed. Untemplated
handlers are excluded, which is what keeps a consent token out of a metric label
— an unbounded label set is both a memory leak and a credential in a scrape
endpoint.

Only `METRICS_ALLOWED_IPS` may read it (default loopback, where Alloy scrapes
it), from the socket; a request through a proxy is a 404. Under gunicorn, set
`PROMETHEUS_MULTIPROC_DIR` and start with `gunicorn.conf.py`, or each scrape
reads one worker at random. The key service has the same at `/metrics`
(`DKMS_METRICS_ALLOWED_IPS`); the relay collector serves on
`127.0.0.1:$RELAY_METRICS_PORT`.

## The task monitor

Celery publishes an event for every task sent, received, started and finished.
**Flower** renders them: which tasks ran, on which queue, how long they took,
which failed and what they raised, and which workers are alive with what they
are working on now.

Locally, against the worker already running:

```bash
cd backend/api
celery -A cmp.tasks.app:celery_app flower \
  --address=127.0.0.1 --port=5555 --basic-auth=you:a-real-password
```

Always with `--basic-auth`, and always on the loopback. Flower can revoke and
terminate running tasks and has no notion of roles: everybody who reaches it can
do everything it can do. Putting it on a routable address means putting your own
proxy and your own authentication in front of it first.

### Task arguments do not appear in it

`cmp.tasks.dispatch` replaces the repr Celery puts in those events with the
number of arguments and nothing else, so Flower shows `(3 argument(s)
withheld)`. The arguments are one-time codes, mobile numbers and email
addresses — `send_login_code(uuid, contact, code)` is a live credential and a
personal contact — and the event stream has none of the controls the rest of
the platform has.

The worker still receives the real arguments; it has to, in order to run the
task. What is withheld is what is *said about* the message to everything
listening. `tests/unit/tasks/test_dispatch_redaction.py` holds both halves,
because a redaction that reached the message body would be a sign-in code
nobody could send.

To trace one task, take its `request_id` from Flower's headers and search the
API log for it: the structured log has the rest, behind the controls that log
already has.

## What is deliberately not logged

Passwords, one-time codes, session tokens, consent link tokens, the contents
of a data asset, and the arguments of a Celery task — which carry the first two
of those (see the task monitor, above). The access log scrubs the token in `/c/{token}`, `/rights/nominations/{token}` and `/holder-tickets/{token}` to `[token]`, because a
link in a log file is a credential in a file that gets shipped to an aggregator
and read by people who were never meant to hold it.

## Reading the audit trail

`GET /audit` with filters, or the console's Audit trail screen. Each entry
resolves its `entity_type`/`entity_id` into a label and a link, so "Notice
published" says *which* notice.

For "what happened to this person's data", filter by `subject`. That is the DSAR
query, and it is backed by `idx_audit_subject`. For one rights request,
`GET /requests/{uuid}/trail` reads the same rows by reference.
