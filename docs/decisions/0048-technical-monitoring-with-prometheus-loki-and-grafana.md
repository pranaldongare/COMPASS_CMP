# 0048: Technical monitoring with Prometheus, Loki and Grafana

- Status: accepted
- Date: 2026-12-02
- Plan: [observability-grafana-plan.md](../plans/observability-grafana-plan.md)
- Related: [0018](0018-pip-and-a-virtualenv-no-containers.md) (no containers),
  [0035](0035-a-public-request-reaches-the-inside-only-when-the-inside-collects-it.md)
  (connections start inside), [0045](0045-analytics-are-figures-counted-from-the-record.md)
  (compliance figures), [0046](0046-an-employee-is-checked-with-verifyemail-at-sign-in.md)
  (who is checked at sign-in)

## Context

[monitoring.md](../operations/monitoring.md) listed about thirty signals to alert on,
and nothing watched for them. The API exposed Prometheus metrics that nothing
collected, and under gunicorn each scrape read one worker at random. Logs were read by
hand, and Flower ran on a loopback port. Nobody would have been told if the audit
chain broke, the key service went away, SMS stopped, or the breach-duty sweep stopped
running.

The product owner chose option A on 2026-12-01: technical monitoring with Grafana and
its stack, beside the console's Analytics and not replacing it. Their answers:

1. A new monitoring server.
2. Alerts by email.
3. Grafana for the administrator role only, signed in through the console.
4. 30 days of metrics and logs.
5. The AWS side shown in Grafana.
6. The licences are allowed; another team runs the same stack.

## Decision

1. **The stack.**
   - **Components:** Prometheus, Alertmanager, Loki and Grafana (OSS) on one
     monitoring server. Grafana Alloy runs on every server.
   - **Running:** all are plain processes under systemd. The configuration is in
     the repository ([ops/monitoring](../../ops/monitoring/README.md)).
2. **Nothing listens beyond loopback for metrics.**
   - Alloy scrapes the services on its own machine and writes them to Prometheus
     over TLS.
   - `/metrics` on the API and the key service answer `METRICS_ALLOWED_IPS` and
     `DKMS_METRICS_ALLOWED_IPS` (default loopback), from the socket.
   - A request that came through a proxy is refused whatever its socket, because a
     proxy on the same machine would look like loopback. Everyone else gets 404.
   - The relay collector serves on `127.0.0.1` only.
3. **The API counts every worker.** Prometheus's multiprocess mode is set up in
   `gunicorn.conf.py`, with `PROMETHEUS_MULTIPROC_DIR` emptied at start and dead
   workers marked.
4. **The background work counts itself.**
   - Celery's signals in every worker count how each task ended, how long it ran,
     and its last success, into Redis (`mon:*`). The counts are by task name only,
     never an argument.
   - A small exporter (`python -m cmp.tasks.monitoring`) serves them with the queue
     depths and the workers answering.
   - This replaces the third-party `celery-exporter` in the plan:
     - the counts survive restarts and are shared by every worker;
     - only the platform's own task names become labels;
     - there is nothing more to install.
5. **No personal data in the monitoring.**
   - **Labels:** route templates, task, queue and route names, status classes, and
     the collector's fixed list of reasons. Anything else is `other`.
   - **Tests:** they scrape after requests that carry addresses, a uuid in the path
     and a capability token, and fail if any of them appears.
   - **Logs:** nothing personal is logged in the first place. As a second barrier,
     Alloy masks anything shaped like an email, a mobile number, a token or
     ciphertext before the line leaves the server.
6. **Alerts.**
   - **Sources:** Prometheus rules on metrics, and Loki rules on the log events the
     code already writes (`audit.chain_broken`, `sms.not_configured`, ...). All go
     to one Alertmanager.
   - **Email to two addresses:**
     - `[PAGE]`: somebody now, repeated every 30 minutes until resolved;
     - `[TICKET]`: the same working day.
   - **Mail route:** through the organisation's relay, never the platform's own
     mail settings.
   - **Watchdog:** an alert that always fires mails once a day, so silence means
     the monitoring is down.
   - **Tests:** the key alerts have `promtool` unit tests.
7. **Grafana is opened from the console, by the administrator alone.**
   - **The token:** `POST /monitoring/token` returns a JWT signed with RS256 by the
     API's own key (`MONITORING_TOKEN_PRIVATE_KEY`). It lasts 60 seconds.
   - **What it carries:** the account's uuid as the login and the role `Admin`. It
     has no name and no email, so Grafana keeps nothing personal.
   - **Grafana's side:**
     - it accepts the token through its JWT sign-in;
     - it checks the token against the public key in `jwk_set_file`, written by
       `python -m cmp.infrastructure.monitoring_token`, or `/monitoring/jwks`;
     - it creates the user on first use and keeps its own session for at most
       12 hours;
     - it has no login form, no anonymous access and no sign-up.
   - **Audit:** each token issued is on the trail as `auth.monitoring_token_issued`,
     with the token's id and never the token, and in the security audit report.
   - **Break glass:** one sealed admin account, for when the console is down.
8. **The AWS side is shown through Grafana's CloudWatch data source.**
   - **Access:** a read-only role taken through IAM Roles Anywhere, as the
     collector does, outbound through the egress proxy.
   - **Alarms:** AWS's own alarms stay in CloudWatch and mail the same addresses.
9. **Analytics is unchanged.** The administrator's Health tab and the Platform health
   report stay. Grafana is the live, detailed view; the console stays the summary
   and the record.

## Consequences

- **Leavers.** VerifyEmail never checks the administrator (ADR 0046). An
  administrator who leaves loses Grafana when their console account is deactivated:
  no new token is issued, and the session they hold ends within 12 hours. The leaver
  step also deletes their Grafana user.
- **The token can be replayed for its 60 seconds.** Grafana's JWT sign-in cannot mark
  a token used, so a token copied from a browser in that minute can be replayed
  until it expires. It is never logged by the platform. Grafana's access log may
  hold the address it arrived in; that log stays on the monitoring server.
- **Untested alert thresholds.** The thresholds are first guesses, tuned after two
  weeks of real traffic.
- **Option B is the way to page on compliance figures.** Breach duties overdue and
  requests late stay on the officers' dashboards. Making them alerts is option B:
  gauges by office on `/metrics`.

## Not decided here

- Long-term metrics beyond 30 days (Thanos, Mimir), if audit ever asks for them.
- Grafana for anyone but the administrator.
