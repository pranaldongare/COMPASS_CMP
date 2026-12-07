# SPARC web traffic analytics: installation guide

| | |
|---|---|
| **For** | The engineers who deploy SPARC and run its monitoring |
| **What it installs** | Web traffic counting in the API, console and portal; the retention, alerts and dashboard that go with it |
| **Code** | Branch `feature/monitoring-grafana`, the commit that adds this guide or later |
| **Decision record** | [ADR 0051](../decisions/0051-web-traffic-is-counted-without-keeping-anybody.md) |
| **Time** | About half a day on staging, then 2 hours for production |
| **Downtime** | None for users. Each service restarts once |

Do every step on **staging first**, run the checks in step 11, and only then
repeat on production.

Each step ends with a **Check**. Do not move on until it passes.

---

## Contents

0. [What changes, and where](#0-what-changes-and-where)
1. [Before you start](#1-before-you-start)
2. [Back up what you will change](#2-back-up-what-you-will-change)
3. [Deploy the API, worker and task exporter](#3-deploy-the-api-worker-and-task-exporter)
4. [Deploy the staff console](#4-deploy-the-staff-console)
5. [Deploy the portal on AWS](#5-deploy-the-portal-on-aws)
6. [Prometheus: 13 months and the traffic alerts](#6-prometheus-13-months-and-the-traffic-alerts)
7. [Loki: security lines kept a year](#7-loki-security-lines-kept-a-year)
8. [Alloy on each application server: label the security lines](#8-alloy-on-each-application-server-label-the-security-lines)
9. [Alertmanager: the ticket-system webhook, not yet switched on](#9-alertmanager-the-ticket-system-webhook-not-yet-switched-on)
10. [Grafana: the Web traffic dashboard](#10-grafana-the-web-traffic-dashboard)
11. [Prove it works](#11-prove-it-works)
12. [Rolling back](#12-rolling-back)
13. [Later: switch on the ticket system](#13-later-switch-on-the-ticket-system)
14. [Troubleshooting](#14-troubleshooting)
15. [Sign-off](#15-sign-off)

---

## 0. What changes, and where

| Where | What changes | New software? |
|---|---|---|
| **Application server(s)** (inside) | API: classifies each request, counts visitors and signed-in people in Redis. Task exporter: serves those counts. Alloy: labels security log lines | No. No new Python package |
| **Staff console server** (inside) | Writes one `page.view` line per page load | No. No new npm package |
| **Portal on AWS** | The same `page.view` line, shipped to CloudWatch Logs | No |
| **Monitoring server** | Prometheus keeps 400 days; new alert rules; Loki keeps security lines a year; a webhook receiver in Alertmanager; dashboard 08 | No |
| **Redis** (API database) | New keys under `trf:*`, a few hundred KB in all, each expiring on its own | No |
| **Database (PostgreSQL)** | Nothing. No migration | No |

What is collected, and what never is:

| Collected | Never collected |
|---|---|
| App (console, portal, other), route pattern, status, time | IP address, city, country |
| Browser, OS and device family from a fixed list | The User-Agent string |
| Signed in or not | Name, email, mobile, account number |
| Daily visitor **count** and signed-in **counts** (estimates) | Cookies, tokens, query strings, the Referer beyond direct / internal / search / other |

---

## 1. Before you start

### 1.1 What must already be in place

The monitoring stack from `ops/monitoring/INSTALL.md` (Prometheus, Loki,
Alertmanager, Grafana, Alloy) must already be installed and working.

- **If it is:** follow this guide.
- **If it is not:** install it with `ops/monitoring/INSTALL.md` from this same
  commit. That guide already includes everything here. Then do steps 3, 4, 5
  and 11 of this guide only.

### 1.2 People and access

| Who | What they need | For step |
|---|---|---|
| Application engineer | `sudo` on the application and console servers | 3, 4, 8 |
| Cloud engineer | Rights to run the portal's CodeBuild / CodeDeploy pipeline, and CloudWatch Logs | 5 |
| Monitoring engineer | `sudo` on the monitoring server; Grafana administrator | 6, 7, 9, 10 |
| Product owner or DPO | Sign off the checks in step 11 | 15 |

### 1.3 Disk on the monitoring server

Metrics are now kept for 400 days instead of 30.

```bash
df -h /var/lib/prometheus /var/lib/loki
```

| Directory | Needs free |
|---|---|
| `/var/lib/prometheus` | **80 GB** (capped at 60 GB of data, plus room to work) |
| `/var/lib/loki` | 30 days of all logs, plus a year of security lines. On a normal day security lines are a small share. Allow at least **50 GB** |

If there is not enough room, extend the disk before step 6.

### 1.4 Get the code

On each machine where you copy files from, take the same commit:

```bash
cd /opt/compass            # or wherever your checkout lives
git fetch origin feature/monitoring-grafana
git checkout feature/monitoring-grafana
git pull --ff-only
git log --oneline -1       # write this down
ls docs/guides/SPARC-Web-Traffic-Installation-Guide.md   # must exist
export OPS=$PWD/ops/monitoring
```

### 1.5 Tools you will use

| Tool | Where | Comes with |
|---|---|---|
| `promtool` | Monitoring server | Prometheus |
| `amtool` | Monitoring server | Alertmanager |
| `alloy` | Each server with Alloy | Alloy |
| `redis-cli` | Application server | Redis |
| `aws` CLI | Your workstation or bastion | AWS |

---

## 2. Back up what you will change

On the **monitoring server**:

```bash
B=/root/backup-traffic-$(date +%F); sudo mkdir -p $B
sudo cp -a /etc/prometheus /etc/loki /etc/alertmanager /etc/grafana $B/
sudo cp -a /etc/systemd/system/prometheus.service $B/
sudo cp -a /var/lib/grafana/dashboards/sparc $B/dashboards
```

On **each application server**:

```bash
B=/root/backup-traffic-$(date +%F); sudo mkdir -p $B
sudo cp -a /etc/alloy/config.alloy /etc/default/alloy $B/
```

Write down the commit each server runs now (`git -C /opt/compass log --oneline -1`).
You need it if you roll back.

**Check:** `ls /root/backup-traffic-*` lists the copies on every server.

---

## 3. Deploy the API, worker and task exporter

On **each application server**, with your usual release steps. The change
adds no package, no migration and no setting.

1. Update the code to the commit from 1.4.
2. Install the requirements as usual (nothing new is downloaded, but this keeps
   the virtualenv honest):

   ```bash
   cd /opt/compass/backend/api
   sudo -u cmp .venv/bin/pip install -r requirements.txt
   ```

3. Restart the services:

   ```bash
   sudo systemctl restart cmp-api cmp-worker cmp-beat
   # On the one server that runs it:
   sudo systemctl restart cmp-task-exporter
   ```

   Use your unit names if they differ (`compass-api`, `sparc-api`...).

### Check 3.1: the new counter is served

Open the console in a browser and click around for a minute. Then, on the API
server:

```bash
curl -s 127.0.0.1:8000/metrics | grep '^cmp_http_requests_by_client_total' | head
```

You see lines such as
`cmp_http_requests_by_client_total{app="console",browser="edge",device="desktop",os="windows"} 42.0`.

### Check 3.2: the log line carries families, not identifiers

```bash
sudo journalctl -u cmp-api -o cat --since "-5 min" | grep request.completed | tail -3
```

Each line has `"app"`, `"browser"`, `"os"`, `"device"` and `"signed_in"`.
Then prove nothing identifying is there. This must print `0`:

```bash
sudo journalctl -u cmp-api -o cat --since "-5 min" | grep request.completed \
  | grep -cE 'Mozilla|Gecko|[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}'
```

### Check 3.3: the console's requests are labelled `console`

```bash
sudo journalctl -u cmp-api -o cat --since "-5 min" | grep request.completed \
  | grep -o '"app": "[a-z]*"' | sort | uniq -c
```

Most lines are `"app": "console"`. Both apps send no Referer, so the API
recognises the console by the `X-Forwarded-Host` header the console adds when
it passes `/api` calls on, compared with `CONSOLE_BASE_URL`. If most say
`other`, see section 14.

**Visitor counts need the browser's address.** The API reads it from
`X-Forwarded-For` in production, the same as the audit trail does. The console
does not add that header itself, so the reverse proxy in front of the console
must set it. Without it, every console visitor shares the console server's
address, and **Visitors today: console** counts only the different browser
versions in use.

### Check 3.4: the counts reach Redis

Use the API's Redis address (`REDIS_URL` in the API's environment file):

```bash
redis-cli -u "$REDIS_URL" --scan --pattern 'trf:*' | sort | head
```

You see keys such as `trf:uv:console:2026-12-08` and `trf:au:staff:d:2026-12-08`,
and one `trf:salt:d:...`. Dates are India time.

### Check 3.5: the task exporter serves the counts

```bash
curl -s 127.0.0.1:9808/metrics | grep -E '^cmp_traffic_'
```

You see `cmp_traffic_counts_up 1.0`, `cmp_traffic_visitors{app="console",period="today"}`
with a number of 1 or more, and `cmp_traffic_signed_in{kind="staff",period="10m"}`
with 1 or more.

---

## 4. Deploy the staff console

On the **console server**, with your usual release steps:

```bash
cd /opt/compass/frontend/console
npm ci
npm run build
sudo systemctl restart cmp-console      # your unit name
```

The line is written only when the console runs in production mode
(`next start`), which is how it runs on the server.

### Check 4.1: one line per page load

Open two or three console pages in a browser, then:

```bash
sudo journalctl -u cmp-console -o cat --since "-5 min" | grep page.view | tail -3
```

Each looks like:

```json
{"event":"page.view","app":"console","route":"/requests/[uuid]","referrer":"internal","browser":"edge","os":"windows","device":"desktop","signed_in":true,"outcome":"served"}
```

Note that the record's UUID is shown as `[uuid]`.

---

## 5. Deploy the portal on AWS

1. Run the portal's pipeline (CodeBuild, then CodeDeploy) on the commit from
   1.4, as for any release (`docs/deployment/portal-frontend-aws.md`,
   sections 7 to 9).
2. Set the portal log group's retention to **30 days**, as decided for request
   lines on 2026-12-07:

   ```bash
   aws logs put-retention-policy --region ap-south-1 \
     --log-group-name /compass/production/portal --retention-in-days 30
   ```

   The deployment document suggests 90 days. If the DPO wants that instead,
   use 90; the dashboard works either way.

### Check 5.1: the line reaches CloudWatch

Open a page of the portal, for example a consent link. Then in **CloudWatch >
Logs Insights**, choose the log group `/compass/production/portal` and run:

```
fields @timestamp, route, referrer, browser, device
| filter event = 'page.view'
| sort @timestamp desc
| limit 20
```

A consent link appears as `/c/[token]`, never with its token.

### Check 5.2: portal traffic is counted at the API

On the API server, after a few portal page loads:

```bash
curl -s 127.0.0.1:9808/metrics | grep 'cmp_traffic_visitors{app="portal",period="today"}'
```

The number is 1 or more. Portal requests reach the API through the relay; the
relay forwards the browser's User-Agent, and the API marks them `portal`.

---

## 6. Prometheus: 13 months and the traffic alerts

On the **monitoring server**.

1. Copy the new rule file and the updated tests:

   ```bash
   sudo cp $OPS/prometheus/rules/traffic.yml /etc/prometheus/rules/
   sudo chown prometheus:prometheus /etc/prometheus/rules/traffic.yml
   ```

2. Check the rules and run the alert tests:

   ```bash
   promtool check rules /etc/prometheus/rules/*.yml
   (cd $OPS && promtool test rules prometheus/tests/rules.test.yml)
   ```

   Both end with `SUCCESS`.

3. Change retention in the service unit. In
   `/etc/systemd/system/prometheus.service`, replace the line
   `--storage.tsdb.retention.time=30d \` with these two:

   ```
     --storage.tsdb.retention.time=400d \
     --storage.tsdb.retention.size=60GB \
   ```

   Or copy the unit from the repository if you never changed yours:

   ```bash
   diff $OPS/systemd/prometheus.service /etc/systemd/system/prometheus.service
   # Only the two retention lines should differ. If so:
   sudo cp $OPS/systemd/prometheus.service /etc/systemd/system/
   ```

4. Restart. Prometheus keeps the data it has:

   ```bash
   sudo systemctl daemon-reload
   sudo systemctl restart prometheus
   ```

### Check 6.1

```bash
curl -s --cacert /etc/prometheus/tls/ca.pem \
  https://monitoring.internal:9090/api/v1/status/flags | grep -o '"storage.tsdb.retention[^,]*'
```

shows `400d` and `60GB`. In Prometheus or Grafana, **Alerting > Alert rules**
lists the group `cmp-traffic` with five rules: TrafficSpike, TrafficDrop,
RateLimitedRising, BotTrafficHigh, TrafficCountsUnreadable.

TrafficSpike and TrafficDrop compare with the same time a week earlier. They
cannot fire until Prometheus has a week of data, which is intended.

---

## 7. Loki: security lines kept a year

On the **monitoring server**.

1. Add the `retention_stream` block to `/etc/loki/loki.yml`, under
   `limits_config`, below `retention_period`:

   ```yaml
   limits_config:
     retention_period: 720h           # 30 days (decided 2026-12-01)
     # Security lines a year (decided 2026-12-07, ADR 0051): Alloy labels
     # them category="security" on the app servers.
     retention_stream:
       - selector: '{category="security"}'
         priority: 1
         period: 8760h
   ```

   If your `loki.yml` is still the repository's own, copy it instead:

   ```bash
   diff $OPS/loki/loki.yml /etc/loki/loki.yml   # only the block above should differ
   sudo cp $OPS/loki/loki.yml /etc/loki/loki.yml
   ```

2. Check and restart:

   ```bash
   sudo chown loki:loki /etc/loki/loki.yml
   sudo -u loki loki -config.file=/etc/loki/loki.yml -verify-config
   sudo systemctl restart loki
   ```

`compactor.retention_enabled` must stay `true`. It already is in the
repository's file.

### Check 7.1

`curl --cacert /etc/prometheus/tls/ca.pem https://monitoring.internal:3100/ready`
answers `ready` within a minute.

---

## 8. Alloy on each application server: label the security lines

On **every application server** (where the API runs).

Your `/etc/alloy/config.alloy` was edited at install time (scrape blocks
removed for services that do not run there). So **do not copy the repository's
file over it**. Add the new blocks by hand.

1. Open `/etc/alloy/config.alloy`. Find the block `loki.process "mask"`. Inside
   it, after the `stage.labels { values = {level = ""} }` block and **before**
   `forward_to = [loki.write.monitoring.receiver]`, paste exactly:

   ```
     // Security lines are kept a year, the rest 30 days (ADR 0051): Loki's
     // retention_stream keys on this label. Sign-in, codes, sessions, SSO,
     // permission refusals, rate limits, the relay's key - and any request
     // refused 401, 403 or 429.
     stage.match {
       selector = `{service=~".+"} |~ "\"event\": ?\"(auth|authorization|otp|session|sso|ratelimit|relay)\\."`
       stage.static_labels {
         values = {category = "security"}
       }
     }
     stage.match {
       selector = `{service=~".+"} |= "request.completed" |~ "\"status\": ?(401|403|429)[,}]"`
       stage.static_labels {
         values = {category = "security"}
       }
     }
   ```

   The two selectors are between **backticks**, not quotes. Copy them exactly;
   the backslashes matter.

   To compare with the repository's version:
   `diff $OPS/alloy/app-server.alloy /etc/alloy/config.alloy`. After your
   edit, the only differences are your own install-time edits.

2. Check the syntax, then restart:

   ```bash
   alloy fmt /etc/alloy/config.alloy > /dev/null && echo "syntax ok"
   sudo systemctl restart alloy
   sudo systemctl status alloy --no-pager | head -5     # active (running)
   sudo journalctl -u alloy --since "-2 min" | grep -i error   # nothing
   ```

### Check 8.1

Sign in to the console once with a **wrong** password. Then in Grafana,
**Explore**, data source **Loki**, run:

```
{category="security"}
```

The refused sign-in is there, within a minute. Then run
`{service="cmp-api"} |= "request.completed" | json | status="200"`; those lines
must **not** carry `category="security"`.

---

## 9. Alertmanager: the ticket-system webhook, not yet switched on

On the **monitoring server**. Email stays as it is. This step only puts the
webhook in place, unused, so it is ready when the ticket system exists.

Your `/etc/alertmanager/alertmanager.yml` holds your real SMTP relay and
mailboxes. **Do not copy the repository's file over it.** Add two pieces by hand.

1. Under `route:`, `routes:`, add these lines as the **first** item, all
   commented out:

   ```yaml
     routes:
       # The internal ticket system (decided 2026-12-07, ADR 0051): provisioned,
       # not live - that system is not built yet. To switch it on, uncomment
       # this route (it must stay first: `continue` lets the email routes below
       # still match), fill in the receiver's URL and token file, and reload.
       # Email keeps going either way.
       #
       # - matchers: ['severity=~"page|ticket"']
       #   receiver: ticket-system
       #   continue: true
       - matchers: ['severity="page"']
         ...
   ```

2. At the end of `receivers:`, add:

   ```yaml
     # Not routed to yet (see the commented route above). Alertmanager's
     # standard webhook JSON: alert names, labels, annotations and times - the
     # same nothing-personal text as the email. The token is read from a file
     # (mode 0600), never written here.
     - name: ticket-system
       webhook_configs:
         - url: "https://CHANGE-ME-ticket-system.internal/api/alerts"
           send_resolved: true
           max_alerts: 20
           timeout: 10s
           http_config:
             authorization:
               type: Bearer
               credentials_file: /etc/alertmanager/ticket_system_token
             tls_config:
               insecure_skip_verify: false
   ```

3. Check and reload:

   ```bash
   amtool check-config /etc/alertmanager/alertmanager.yml
   sudo systemctl reload alertmanager
   ```

### Check 9.1

`amtool check-config` lists **3 receivers** and ends with `SUCCESS`. Then prove
alerts still go to email only:

```bash
amtool config routes test --config.file=/etc/alertmanager/alertmanager.yml severity=ticket
amtool config routes test --config.file=/etc/alertmanager/alertmanager.yml severity=page
```

They print `tickets` and `pages`, and never `ticket-system`.

---

## 10. Grafana: the Web traffic dashboard

On the **monitoring server**.

1. Copy the dashboards (08 is new; 07 gains the security lines and the request
   ID search):

   ```bash
   sudo cp $OPS/grafana/dashboards/07-logs.json \
           $OPS/grafana/dashboards/08-web-traffic.json \
           /var/lib/grafana/dashboards/sparc/
   sudo chown grafana:grafana /var/lib/grafana/dashboards/sparc/*.json
   ```

   Grafana picks them up within a minute. No restart.

2. Open **Dashboards > SPARC > SPARC · Web traffic**. The **Portal log group**
   box at the top defaults to `/compass/production/portal`. On staging, type
   `/compass/staging/portal` there.

   The dashboards are read-only, so the box goes back to its default when the
   page reloads. To change the default for a server, edit `"query":
   "/compass/production/portal"` in `build_dashboards.py`, run it, and copy the
   JSON again.

The CloudWatch data source must already work (INSTALL.md step 10) for the two
portal page panels. Its role needs `logs:StartQuery` and `logs:GetQueryResults`,
which INSTALL.md already lists.

### Check 10.1

| Panel | Shows |
|---|---|
| Staff signed in | 1 or more while you are signed in |
| Visitors today: console | 1 or more |
| Browser / Operating system / Device | Your own browser, OS and device |
| Busiest endpoints | Route patterns such as `/auth/me`, never a token |
| Console: most opened pages | The pages you opened in step 4 |
| Portal: most opened pages | The pages from step 5 |

**Logs** dashboard: paste an `X-Request-ID` into **Request ID** (take one from
your browser's developer tools, **Network**, any API call, response headers).
Every line of that request appears.

---

## 11. Prove it works

Do these once on staging, then once on production. Record the result of each.

| # | Do this | Expect |
|---|---|---|
| 1 | Sign in to the console on a desktop browser | **Staff signed in** goes up within a minute |
| 2 | Open the portal on a phone and sign in | **Principals signed in** goes up; **Device** shows `mobile` |
| 3 | From a server inside, `curl -s https://<console>/api/auth/me > /dev/null` five times | **Device** shows `bot`; **Visitors today** does **not** go up |
| 4 | Open a consent link | The portal pages panel shows `/c/[token]`; search CloudWatch for the token itself: **no** result |
| 5 | Sign in with a wrong password three times | Three lines in **Logs > Security** |
| 6 | Trigger many requests to one public form until it answers 429 (staging only) | Within about 20 minutes, a `[TICKET]` mail **RateLimitedRising** if more than 100 were refused in 10 minutes |
| 7 | Staging only: `sudo systemctl edit cmp-task-exporter`, add `[Service]` and `Environment=REDIS_URL=redis://127.0.0.1:1/0`, restart it, wait 20 minutes, then remove the override and restart | `[TICKET]` **TrafficCountsUnreadable**, then RESOLVED |
| 8 | Privacy check, on the API server: the command in Check 3.2 | `0` |
| 9 | Privacy check, in Grafana **Explore > Loki**: `{service=~"cmp-.*"} |~ "Mozilla"` over the last hour | No `request.completed` or `page.view` line |
| 10 | Next day, after midnight India time | **Visitors a day** shows yesterday's bar; `redis-cli -u "$REDIS_URL" --scan --pattern 'trf:salt:d:*'` shows only today's salt |

Tests 6 and 7 are optional on production.

---

## 12. Rolling back

Each part can be rolled back on its own. Users see no difference either way.

| Part | How |
|---|---|
| API, worker, exporter | Deploy the previous commit (written down in step 2) and restart. The `trf:*` keys in Redis expire on their own within 62 days, or delete them: `redis-cli -u "$REDIS_URL" --scan --pattern 'trf:*' \| xargs -r redis-cli -u "$REDIS_URL" del` |
| Console, portal | Deploy the previous release as usual (CodeDeploy rollback for the portal) |
| Prometheus | Restore `prometheus.service` from the backup, `daemon-reload`, restart; delete `/etc/prometheus/rules/traffic.yml`, `systemctl reload prometheus`. Data older than 30 days is dropped at the next compaction |
| Loki | Restore `loki.yml` from the backup and restart. Security lines older than 30 days are deleted by the compactor |
| Alloy | Restore `/etc/alloy/config.alloy` from the backup and restart |
| Alertmanager | Restore `alertmanager.yml` from the backup and reload |
| Grafana | Delete `08-web-traffic.json` and restore `07-logs.json` from the backup |

---

## 13. Later: switch on the ticket system

When the internal ticket system can receive alerts:

1. Ask its team for the receiving URL and a token. Tell them the body is
   Alertmanager's standard webhook JSON (version 4).
2. Put the token in a file only Alertmanager can read:

   ```bash
   echo -n '<token>' | sudo tee /etc/alertmanager/ticket_system_token > /dev/null
   sudo chown alertmanager:alertmanager /etc/alertmanager/ticket_system_token
   sudo chmod 0600 /etc/alertmanager/ticket_system_token
   ```

3. In `alertmanager.yml`, set the receiver's `url`, and uncomment the three route
   lines from step 9 (`- matchers`, `receiver`, `continue`). Keep that route
   first.
4. `amtool check-config /etc/alertmanager/alertmanager.yml`, then
   `sudo systemctl reload alertmanager`.
5. Send a test alert:

   ```bash
   amtool alert add TicketSystemTest severity=ticket \
     --annotation=summary="Ticket system test" --alertmanager.url=http://127.0.0.1:9093
   ```

   A ticket is created **and** the `[TICKET]` email still arrives.

---

## 14. Troubleshooting

| Symptom | Likely cause | What to do |
|---|---|---|
| No `cmp_http_requests_by_client_total` at `/metrics` | API not restarted, or no browser traffic yet | Restart `cmp-api`; open the console; check again |
| Every request is `app="other"` | The address people type differs from the API's `CONSOLE_BASE_URL` / `PUBLIC_BASE_URL` (or the `APP_BASE_URL` they are built from), or a reverse proxy in front of the console rewrites the `Host` header | Set those to the exact addresses people type (scheme, host and any port), keep the original `Host` at the reverse proxy, restart the API |
| Every portal request is `browser="other"`, `device="bot"` | The relay is not forwarding the User-Agent | Check the relay collector is on this commit or later; restart `cmp-relay-collector` |
| `cmp_traffic_counts_up 0` | The exporter cannot reach Redis | Check the exporter's environment has the same `REDIS_URL` as the API; `journalctl -u cmp-task-exporter` shows `monitoring.traffic_read_failed` |
| `traffic.count_lost` in the API log | Redis unreachable from the API | Fix Redis; the request itself is never affected, only the count |
| No `page.view` lines from the console | Running `next dev`, or a build from before this commit | Build and run with `npm run build` and `next start` |
| No `page.view` lines in CloudWatch | The CloudWatch agent does not ship the `compass-portal` unit | See `docs/deployment/portal-frontend-aws.md`, section 10 |
| `{category="security"}` returns nothing | Alloy block missing, or pasted with quotes instead of backticks | Repeat step 8; `alloy fmt` must pass; restart Alloy |
| Loki will not start after step 7 | Indentation of `retention_stream` | It sits under `limits_config`, two spaces in; run `-verify-config` |
| Prometheus disk filling | Retention size cap reached | Expected: the oldest data goes first. Extend the disk if you need the full 13 months |
| Web traffic dashboard empty, other dashboards fine | Data source names differ | The dashboards expect the data sources provisioned by `grafana/provisioning/datasources/cmp.yml` (uids `cmp-prometheus`, `cmp-loki`, `cmp-cloudwatch`) |
| TrafficSpike or TrafficDrop never fires | Less than a week of data | Expected for the first week |

---

## 15. Sign-off

| Item | Staging | Production |
|---|---|---|
| Step 3 checks pass (API, Redis, exporter) | ☐ | ☐ |
| Step 4 check passes (console lines) | ☐ | ☐ |
| Step 5 checks pass (portal lines, portal counted, retention set) | ☐ | ☐ |
| Step 6 check passes (400 days, 5 rules) | ☐ | ☐ |
| Step 7 check passes (Loki ready) | ☐ | ☐ |
| Step 8 check passes (security label) | ☐ | ☐ |
| Step 9 check passes (webhook defined, not routed) | ☐ | ☐ |
| Step 10 check passes (dashboard shows data) | ☐ | ☐ |
| Step 11 tests 1–5 and 8–10 pass | ☐ | ☐ |
| Versions and date recorded in `docs/operations/monitoring.md` | ☐ | ☐ |

| Role | Name | Date | Signature |
|---|---|---|---|
| Installed by | | | |
| Checked by | | | |
| Accepted by (product owner / DPO) | | | |
