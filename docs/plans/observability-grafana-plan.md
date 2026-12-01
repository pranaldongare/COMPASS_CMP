# Plan: technical monitoring with Grafana (option A)

- Status: proposed, not started (2026-12-01)
- Scope: the servers and services inside the organisation's network
- Not in scope: compliance figures (they stay in the console's Analytics,
  ADR 0045); the portal and bridge on AWS, which keep CloudWatch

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
  live, detailed view for operations; the console stays the record for the
  administrator, who will not have a Grafana login.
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
| **Alertmanager** | Groups, silences and routes alerts: email first, then the on-call channel the team chooses | Monitoring server |
| **Loki** | Stores the JSON logs, keeps them 30 days, evaluates log alert rules | Monitoring server |
| **Grafana Alloy** | On every server: reads journald and ships logs to Loki; runs the node exporter built in. (Promtail, the older agent, is deprecated in favour of Alloy) | Every application server |
| **Grafana (OSS)** | Dashboards and alert views; data sources Prometheus and Loki | Monitoring server |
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
| Sign-in to Grafana | The organisation's SSO (generic OAuth/OIDC, as the employee sign-in uses, ADR 0034). No anonymous access, no local accounts except one break-glass admin kept sealed |
| Who gets in | The operations team and the platform's developers on call, as Viewer; two named Editors who change dashboards; one Admin. Not management, not the Privacy Office: their figures are in the console |
| Network | Grafana, Prometheus, Loki and Alertmanager on the monitoring server only, behind TLS on the internal network. Exporters listen on loopback or accept the monitoring server only |
| Flower | Stays on loopback with basic auth; Grafana covers what the team used it for, so it becomes a debugging tool only |
| Licence | Grafana, Loki and Alloy are AGPLv3, Prometheus and the exporters Apache 2.0. Used unmodified, inside, as tools; Legal to confirm (section 11) |

## 8. Alerts

Mapped from monitoring.md. **Page** means the on-call person is reached at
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
| **0. Decide** | Section 11's questions answered; monitoring server and SSO client requested | 1 week (elapsed, mostly waiting) |
| **1. Stack** | Install Prometheus, Alertmanager, Loki, Grafana on the monitoring server, Alloy on each server, exporters; SSO; TLS; systemd units and configuration in `ops/` | 4-5 days |
| **2. Code** | 5.1-5.5 with tests; `/metrics` restricted; personal-data scan tests | 4-5 days |
| **3. Dashboards and alerts** | The five dashboards; the alert rules of section 8 as files; routes to email and the on-call channel; runbook links | 3-4 days |
| **4. Tune and hand over** | Two weeks on staging, then production: thresholds tuned, false alarms removed, a fire drill (stop the key service, stop beat), operations docs and runbook updated, an ADR | 2 weeks elapsed, about 3 days of work |

Total: about 3 weeks of work, 4-5 weeks elapsed with the waiting.

## 11. Questions to settle before starting

1. **Where it runs.** A new monitoring server inside the network, or a
   shared monitoring platform the organisation already runs (then we only
   add exporters, dashboards and rules)?
2. **Paging.** Which channel for pages: email only, or an on-call tool
   (PagerDuty, Opsgenie, Teams or Slack webhook)? Who is on call?
3. **SSO.** Which identity provider issues Grafana's client, and which
   groups map to Viewer, Editor and Admin?
4. **Retention.** 30 days for metrics and logs, or longer for logs (policy
   or audit may ask)? Longer means more disk, not more work.
5. **AWS side.** Leave the portal and bridge on CloudWatch only, or add
   Grafana's CloudWatch data source (read-only IAM role, outbound from the
   monitoring server) so one screen shows both?
6. **Licence.** Legal to confirm AGPLv3 tools used unmodified, inside, are
   acceptable.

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
