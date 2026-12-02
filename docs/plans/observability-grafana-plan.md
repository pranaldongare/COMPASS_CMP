# Plan: technical monitoring with Grafana (option A)

- Status: **implemented in the repository** (2026-12-02, branch `feature/monitoring-grafana`, ADR 0048); installing it on servers is phases 1 and 4. Decisions of 2026-12-01 in section 11; what changed in building it, section 14
- Scope: the servers and services inside the organisation's network
- Not in scope: compliance figures (they stay in the console's Analytics,
  ADR 0045). The portal and bridge on AWS keep CloudWatch for their alarms;
  Grafana reads it (4.1)

## 1. Why

The platform has a list of about thirty signals to alert on
([monitoring.md](../operations/monitoring.md)) and nothing that watches for
them. The API exposes Prometheus metrics at `/metrics` (HTTP only) that
nothing collects. Logs are structured JSON with a `request_id`, read by hand.
Flower shows background tasks on a loopback port. Nobody is paged when the
audit chain breaks, the key service goes away, SMS stops, or the breach-duty
sweep stops running.

Option A adds a monitoring stack for the people who run the servers:
metrics, logs, dashboards and alerts. It changes no screen in the console.

## 2. What this does not change

- **The console's Analytics section stays as it is**, including the
  administrator's Health tab and the Platform health report. Grafana is the
  live, detailed view for operations; the console's tab stays the summary
  the administrator reads there, and the source of the Platform health report.
- **No compliance counts in Prometheus** (overdue requests, breach duties
  late). That is option B, to decide later; section 12 says what it would add.
- **No personal data in the monitoring stack.** Section 7 says how that is
  held.
- **No Docker** ([ADR 0018](../decisions/0018-pip-and-a-virtualenv-no-containers.md)):
  every component below ships as a single binary or an OS package and runs
  under systemd.

## 3. The stack

| Component | Role | Where it runs |
|---|---|---|
| **Prometheus** | Scrapes metrics every 30 s, keeps them 30 days, evaluates metric alert rules | Monitoring server |
| **Alertmanager** | Groups, silences and routes alerts by email (decided): pages and tickets go to separate addresses, with `[PAGE]` or `[TICKET]` in the subject | Monitoring server |
| **Loki** | Stores the JSON logs, keeps them 30 days, evaluates log alert rules | Monitoring server |
| **Grafana Alloy** | On every server: reads journald and ships logs to Loki; runs the node exporter built in. (Promtail, the older agent, is deprecated in favour of Alloy) | Every application server |
| **Grafana (OSS)** | Dashboards and alert views; data sources Prometheus, Loki and Amazon CloudWatch (for the AWS side, section 4.1) | Monitoring server |
| **Exporters** | See section 4 | Beside what they watch |

One monitoring server inside the network is enough for this platform's
volume (sizing: 4 vCPU, 8 GB, 200 GB disk, to confirm in discovery). Every
connection goes from the monitoring server to the targets (scrape) or from
the servers to Loki (push), inside the network. Nothing on AWS connects in,
in keeping with the relay rule
([ADR 0035](../decisions/0035-a-public-request-reaches-the-inside-only-when-the-inside-collects-it.md)).

Versions are pinned at the start of phase 1 to the then-current stable
releases, and recorded in the operations docs.

## 4. What is collected

| Target | How | What it tells us |
|---|---|---|
| **API** (`cmp`) | The existing `/metrics`, fixed for gunicorn (5.1) | Requests by route and status, latency, errors |
| **API, readiness** | Blackbox exporter probing `/ready` every 30 s | Database, Redis, storage and key service, as the API sees them |
| **Background workers** | `celery-exporter`, reading the task events the worker already sends (`worker_send_task_events`) | Tasks run, failed and retried by name; time per task; workers alive; queue depth per queue |
| **Beat** | Alert when a scheduled task has not succeeded within its period, from the same exporter | The sweeps stopping (rights, breach duties, retention, consent links, audit chain) |
| **Key service** (DKMS) | A new `/metrics` on its port (5.2), plus a probe of `/health` | Calls, batch sizes, refusals, latency; up or down |
| **Collector** (relay, inside) | A new `/metrics` (5.3) | Messages taken from SQS, refused by the allowlist, replies sent, age of the oldest message |
| **PostgreSQL** | `postgres_exporter`, with a read-only monitoring role | Connections, locks, transaction rate, replication lag, database size, long queries |
| **Redis** | `redis_exporter` | Memory against `maxmemory` (Redis runs `noeviction`), clients, keys per database |
| **Servers** | Alloy's node exporter | CPU, memory, disk, the upload volume filling |
| **Consoles** (Next.js) | Probe of the sign-in page | Up, and how long it takes |
| **Email and SMS** | From the logs (section 6) | Refusals and failures by transport |

### 4.1 The AWS side, in Grafana (decided)

The portal, the bridge and the relay's SQS queues and S3 bucket stay
monitored by CloudWatch, as their deployment documents say. Grafana reads
CloudWatch through its built-in CloudWatch data source, so one screen shows
both sides:

- **Read-only.** An IAM role allowed only `cloudwatch:GetMetricData`,
  `cloudwatch:ListMetrics`, `logs:StartQuery`, `logs:GetQueryResults`,
  `logs:DescribeLogGroups` and `tag:GetResources`, on this account and
  region.
- **No stored key.** The monitoring server takes the role through IAM Roles
  Anywhere with its own certificate, as the collector already does; the
  credential lasts an hour and renews itself.
- **Outbound only**, through the egress proxy, to the `monitoring`, `logs`
  and `tagging` endpoints of ap-south-1. Nothing on AWS connects in.
- **What it shows:** the load balancer's requests, errors and latency; the
  portal servers' CPU and memory; the synthetic sign-in check; the SQS queue
  depth and age of the oldest message; the portal's and bridge's logs. Alarms
  on the AWS side stay in CloudWatch, and also mail the same addresses.

About 2 days, added to phase 3.

## 5. Changes in the code

### 5.1 API metrics under gunicorn

Production runs `gunicorn cmp.main:app` with several uvicorn workers. Each
worker has its own counters, so a scrape today reads one worker at random.
Fix: `prometheus_client`'s multiprocess mode (`PROMETHEUS_MULTIPROC_DIR`, a
directory cleared at start, and a `child_exit` hook in a gunicorn config file
in the repository). Keep `should_ignore_untemplated` and the excluded
handlers: no token or address ever becomes a label.

Restrict `/metrics` to the monitoring server: a setting listing the
addresses allowed, answering 404 to everyone else, with a test.

### 5.2 Key service metrics

Counters and a histogram on the existing routes: calls by route and outcome,
values per batch, time per call. Never a value, a field name from a request,
or a key identifier as a label. Same address restriction.

### 5.3 Collector metrics

Counters for messages received, refused (by reason from the allowlist's
fixed list), forwarded, replied, and failed; a gauge for the age of the
oldest message seen. Exposed on a loopback port that Alloy scrapes and
forwards (`prometheus.remote_write`), so the collector opens no new
listening port.

### 5.4 Worker task names only

`celery-exporter` labels by task name and queue, which is safe: task
arguments are already withheld from the event stream
(`cmp.tasks.dispatch`). A test asserts the exporter's output for a
`send_login_code` run carries no argument.

### 5.5 Log fields for alerting

The alert list names log events (`sms.gateway_refused`,
`message.not_sent`, `dkms.unreachable`...). Check each event in section 8
is emitted with a stable `event` field, at a stable level, and add any that
are missing. Loki labels: `service`, `host`, `level` only; the event name
stays in the line, queried with LogQL, so labels stay few.

### 5.6 Sign-in to Grafana through the console (decided)

Grafana's free edition accepts a signed token (its JWT sign-in). The console
issues one; Grafana trusts nothing else.

1. **Open monitoring**, on the console for the administrator role only.
2. The API (`POST /auth/monitoring-token`) checks the session: signed in,
   second factor passed, account active, role `admin`. Anyone else: 403.
3. It returns a token signed with a key of its own (RS256, not the session
   key), valid 60 seconds, for one use (its `jti` kept in Redis until
   expiry), carrying the email, the name and the role `Admin`; audience
   `grafana`.
4. The browser opens Grafana with it; Grafana checks it against the API's
   public key (`/auth/monitoring-jwks`, readable by the monitoring server
   only), creates the user on first use, and starts its own session.
5. Grafana's session lasts at most 12 hours, then the console is asked again.

Each token issued is on the audit trail (`auth.monitoring_token_issued`).
The signing key is a setting kept like the other secrets, with a rotation
note in the runbook: the JWKS lists the old and new key for a day.

**Leavers.** The administrator role is never asked about by VerifyEmail
(ADR 0046: so that an outage cannot lock the platform out). An administrator
who leaves loses Grafana when their console account is deactivated: no new
token is issued, and the Grafana session they hold ends within 12 hours. The
runbook's leaver step also removes the user in Grafana at once.

About 3-4 days, added to phase 2.

## 6. Logs

- Alloy reads journald for each unit (`cmp-api`, `cmp-worker`,
  `cmp-beat`, `cmp-dkms`, `cmp-collector`, the consoles), parses the JSON,
  and sends it to Loki.
- Before shipping, Alloy drops or masks any field outside an allowlist of
  field names for the platform's own services. A line that is not JSON is
  passed through only from the consoles, whose logs carry no record data.
- Retention 30 days, then deleted. The audit trail stays the record of who
  did what; Loki is for operations.
- Grafana's log view replaces "grep the journal" in the runbook; the
  `request_id` search stays as it is, now in one place across services.

## 7. Personal data and access

| Rule | How it is held |
|---|---|
| No personal data in a metric | Labels are route templates, task names, queue names, status codes and fixed reasons. A test scrapes each `/metrics` after a sign-in, a consent and a rights request, and fails on an email address, mobile number, token or UUID pattern |
| No personal data in a log | Already the logging rule (monitoring.md, "What is deliberately not logged"). The Alloy allowlist is a second barrier, and a check runs the same patterns over a day of staging logs before go-live |
| Sign-in to Grafana | Through the console (decided, section 5.6). Grafana's login form, anonymous access and sign-up are off; one break-glass admin account kept sealed, for when the console is down |
| Who gets in | **The console's administrator role only** (decided), as Grafana Admin. Nobody else: not management, not the Privacy Office, whose figures are in the console |
| Network | Grafana, Prometheus, Loki and Alertmanager on the monitoring server only, behind TLS on the internal network. Exporters listen on loopback or accept the monitoring server only |
| Flower | Stays on loopback with basic auth; Grafana covers what the team used it for, so it becomes a debugging tool only |
| Licence | Grafana, Loki and Alloy are AGPLv3, Prometheus and the exporters Apache 2.0. Used unmodified, inside, as tools; allowed (section 11) |

## 8. Alerts

Mapped from monitoring.md. **Page** means the pages address is mailed at
once; **ticket** means email to the team, worked the same day.

| Alert | Source | Level |
|---|---|---|
| Audit chain check reported a break, or did not run in 26 h | Logs / task | Page |
| Key service down (`/health`) or API `/ready` failing on `encryption` | Probe | Page |
| API `/ready` failing (database, Redis, storage) for 2 min | Probe | Page |
| API 5xx above 2% for 5 min | Metrics | Page |
| `alert-breach-duties` not succeeded in 15 min | Task | Page |
| `escalate-incident-reports` not succeeded in 5 min | Task | Page |
| `high_priority` queue deeper than 50, or oldest message older than 60 s (sign-in codes waiting) | Metrics | Page |
| `sms.not_configured` (any) | Logs | Page |
| Redis memory above 85% of `maxmemory` | Metrics | Page |
| Collector: oldest SQS message older than 2 min (public requests not collected) | Metrics | Page |
| `sweep-rights-requests`, `retention-reviews`, `apply-retention-lapse`, `expire-consent-links` not succeeded in 26 h | Task | Ticket |
| `auth.login_locked_out` or `auth.access_denied` rate above baseline | Logs | Ticket |
| `sms.gateway_refused`, `sms.gateway_tls_failed`, a steady `sms.gateway_busy/timeout/unreachable` | Logs | Ticket |
| `message.not_sent`, `notification.batch_partial`, `after_commit.hook_failed`, `task.dispatch_failed` | Logs | Ticket |
| `dkms.refused`, `dkms.error` | Logs | Ticket |
| `rights.erasure_failed` repeating for the same request | Logs | Ticket |
| `breach.notice_failed`, `breach.report_unrecorded` streams, `breach_settings.nobody_to_tell` | Logs | Ticket |
| `upload.path_escape` (any) | Logs | Ticket, to security |
| Disk above 80% on any server, or the upload volume | Metrics | Ticket |
| Postgres connections above 80% of the limit, replication lag above 60 s | Metrics | Ticket |
| Any scrape target down for 5 min | Metrics | Ticket |

Each alert links to its runbook entry. Thresholds are first guesses, tuned
in phase 4 against two weeks of real traffic.

Signals in monitoring.md that are record-level (breach duties overdue,
breach tickets past their date, reports nobody claimed) stay on the
officers' dashboards. They would become alerts only with option B.

## 9. Dashboards

Kept as JSON in the repository (`ops/grafana/dashboards/`), loaded by
Grafana's file provisioning, so a change is reviewed like code. Five to
start:

1. **Platform overview**: each service up or down, request rate, errors,
   latency, queue depths, alerts firing.
2. **API**: by route, status, latency percentiles; slowest routes.
3. **Background work**: tasks per name, failures, retries, run time;
   each scheduled task's last success against its period.
4. **Key service and relay**: DKMS calls and latency; collector throughput,
   refusals, message age.
5. **Data stores and servers**: Postgres, Redis, disk, CPU, memory.

Plus a log explorer view with saved searches for each alert's event.

## 10. Phases

| Phase | What | Estimate |
|---|---|---|
| **0. Decide** | Monitoring server requested; alert email addresses and the SMTP relay agreed | 1 week (elapsed, mostly waiting) |
| **1. Stack** | Install Prometheus, Alertmanager, Loki, Grafana on the monitoring server, Alloy on each server, exporters; Grafana JWT sign-in settings; TLS; systemd units and configuration in `ops/` | 4-5 days |
| **2. Code** | 5.1-5.6 with tests; `/metrics` restricted; personal-data scan tests; the console sign-in to Grafana | 7-9 days |
| **3. Dashboards and alerts** | The five dashboards; the alert rules of section 8 as files; email routes; runbook links; the CloudWatch data source and an AWS dashboard (4.1) | 5-6 days |
| **4. Tune and hand over** | Two weeks on staging, then production: thresholds tuned, false alarms removed, a fire drill (stop the key service, stop beat), operations docs and runbook updated, an ADR | 2 weeks elapsed, about 3 days of work |

Total: about 4 weeks of work, 5-6 weeks elapsed with the waiting.

## 11. Decisions (2026-12-01)

| # | Question | Decision |
|---|---|---|
| 1 | Where it runs | **A new monitoring server** inside the network |
| 2 | Paging | **Email.** Two addresses: one for pages, one for tickets, with `[PAGE]` / `[TICKET]` in the subject so a phone's mail rule can ring for pages. Alertmanager repeats an unresolved page every 30 min. Sent through the organisation's SMTP relay, not the platform's own mail settings, so a platform mail failure does not silence its own alert. A dead-man's alert (always firing) mails once a day: if it stops, the monitoring itself is down |
| 3 | Sign-in to Grafana | **Through the console**, for the **administrator role only**, as Grafana Admin (5.6). Grafana's own accounts were considered and set aside: no second factor, no leaver check |
| 4 | Retention | **30 days** for metrics and logs |
| 5 | AWS side | **Shown in Grafana** through the CloudWatch data source (4.1) |
| 6 | Licence | **Allowed**; another team already runs it |

## 12. Later: option B, if wanted

A handful of compliance counts published on the API's `/metrics` as gauges
by office only (breach duties overdue, rights requests overdue, breach
tickets past their date, public reports unclaimed, erasures stuck), so the
statutory clocks can page someone. About a week on top of this plan. The
console stays where the figures are read and reported.

## 13. Documents to update when done

- `docs/operations/monitoring.md`: the stack, where each signal now alerts.
- `docs/operations/runbook.md`: each alert's entry, Grafana links.
- `docs/deployment/README.md`: the monitoring server.
- `docs/operations/configuration.md`: the new settings (metrics allowlist,
  multiprocess directory).
- A new ADR: technical monitoring with Prometheus, Loki and Grafana; no
  personal data in it; compliance figures stay in the console.

## 14. As built (2026-12-02)

What the implementation changed from the plan above, and why:

- **Alloy scrapes everything, on loopback.** Prometheus does not scrape the
  servers; Alloy on each server scrapes its own services and writes to
  Prometheus. So no service listens beyond 127.0.0.1 for metrics, and
  `METRICS_ALLOWED_IPS` stays at its default. The PostgreSQL, Redis, node and
  blackbox exporters are Alloy's built-in ones, not separate binaries.
- **Our own task exporter instead of `celery-exporter`.** The workers count each
  task's ending into Redis by name (`cmp.tasks.monitoring`), and
  `python -m cmp.tasks.monitoring` serves the counts. The counts survive restarts,
  every worker shares them, and nothing third-party is installed. The scheduled
  sweeps' alerts read `cmp_task_last_success_timestamp_seconds`.
- **The token is valid for 60 seconds, not "one use".** Grafana's JWT sign-in
  cannot mark a token spent. Its id is on the audit trail instead.
- **The sign-in path is `/monitoring/token` and `/monitoring/jwks`**, not
  `/auth/...`. Grafana reads the public key from a file
  (`python -m cmp.infrastructure.monitoring_token`), so it needs no network path
  to the API. The endpoint remains for a deployment that prefers it.
- **The token names nobody.** The Grafana login is the account's uuid; there is no
  email or name in it.
- **The SQS queue's oldest message** is a CloudWatch alarm on the AWS side, shown on
  the Portal on AWS dashboard. Prometheus cannot read CloudWatch.
- **42 alert rules:** 31 on metrics and 11 on log events. Seven dashboards: the plan's
  five, plus the Portal on AWS and Logs.
- **What was checked here:**
  - every Prometheus rule and the Prometheus config, with `promtool` (unit tests
    included);
  - the Alertmanager config, with `amtool`;
  - the Alloy files, with Alloy's parser;
  - every dashboard query, with `promtool`;
  - the LogQL rules, with Loki's parser.

  Not run here: the stack itself on servers (phase 1), and real alerts (phase 4).
