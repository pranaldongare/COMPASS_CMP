# SPARC monitoring: installation guide

**For:** the engineer installing the monitoring for SPARC.
**What you are installing:** Prometheus, Alertmanager, Loki, Grafana and Grafana Alloy.
**Where:** inside the organisation's network only.
**Configuration:** every file this guide installs is in the repository, under
`ops/monitoring/` on the branch `feature/monitoring-grafana`. Copy those files;
do not write your own.
**Background:** [ADR 0048](../../docs/decisions/0048-technical-monitoring-with-prometheus-loki-and-grafana.md)
says why it is built this way, and [README.md](README.md) shows how the parts fit.

Work through the steps in order. Each step ends with a check: do not move on
until it passes.

---

## 0. Before you start

### 0.1 Servers

| Server | What runs on it | Size |
|---|---|---|
| **Monitoring server** (new) | Prometheus, Alertmanager, Loki, Grafana, Alloy | 4 vCPU, 8 GB RAM, 200 GB disk, Linux with systemd |
| **Application server(s)** | Already run the SPARC API, worker, beat, key service (DKMS), relay collector and consoles. Add: Alloy, the task exporter | as today |
| **Database server** | Already runs PostgreSQL and Redis. Add: Alloy | as today |

There is no Docker anywhere (ADR 0018). Everything is a binary or an OS
package, run by systemd.

### 0.2 What you need from other teams

| From | What | Used in |
|---|---|---|
| Network team | A DNS name for the monitoring server (written `monitoring.internal` below) and one for Grafana (often the same host) | Steps 1, 5 |
| Network team | The firewall openings in 0.4 | Step 1 |
| PKI team | A TLS certificate and key for the monitoring server from the internal CA, with both DNS names in it, and the CA certificate | Steps 1-5, 7, 8 |
| Mail team | The SMTP relay's host and port; an account if it needs one; a sender address | Step 3 |
| Product owner | Two mailboxes, one for **pages** (urgent, ring a phone) and one for **tickets** (same day) | Step 3 |
| DBA | Permission to create one read-only PostgreSQL role | Step 8 |
| AWS admin | An IAM role and IAM Roles Anywhere profile (only for the AWS dashboard) | Step 10 |

### 0.3 Software versions

Use the current stable release of each, and write the versions down. Step 12
asks you to record them.

| Software | Where to get it | Install as |
|---|---|---|
| Prometheus (includes `promtool`) | https://prometheus.io/download/ | release archive, `/usr/local/bin` |
| Alertmanager (includes `amtool`) | https://prometheus.io/download/ | release archive, `/usr/local/bin` |
| Loki | https://github.com/grafana/loki/releases | release archive, `/usr/local/bin` |
| Grafana OSS | https://apt.grafana.com or https://rpm.grafana.com | OS package `grafana` |
| Grafana Alloy | https://apt.grafana.com or https://rpm.grafana.com | OS package `alloy` |

If the servers cannot reach the internet:
1. Download the files on a machine that can.
2. Check each file against the SHA-256 checksum published next to it.
3. Copy the files across.

### 0.4 Firewall openings

Ports not listed here stay closed. Every connection starts inside the
organisation; nothing on AWS connects in.

| From | To | Port | Why |
|---|---|---|---|
| Application and database servers (Alloy) | Monitoring server | 9090/tcp (HTTPS) | Metrics, remote write into Prometheus |
| Application and database servers (Alloy) | Monitoring server | 3100/tcp (HTTPS) | Logs into Loki |
| Administrators' network / VPN | Monitoring server | 3000/tcp (HTTPS) | Grafana in the browser |
| Monitoring server | SMTP relay | 587/tcp (or the relay's port) | Alert emails |
| Monitoring server | API's internal address, staff console | 443/tcp | Probes of `/ready` and the sign-in page |
| Monitoring server | Egress proxy, then AWS (`monitoring`, `logs` and `tagging` in ap-south-1, and Roles Anywhere) | 443/tcp | Only for the AWS dashboard (step 10) |

Nothing needs to reach the application servers for metrics. Alloy on each
server reads its own services over `127.0.0.1`.

### 0.5 The placeholders

Every value that belongs to your deployment is written `CHANGE-ME-...` in the
files. To list them all:

```bash
grep -rn CHANGE-ME ops/monitoring --include='*.yml' --include='*.ini' --include='*.alloy' --include='*.sql'
```

| Placeholder | Replace with |
|---|---|
| `CHANGE-ME-monitoring.internal` | The monitoring server's DNS name (the name in its certificate) |
| `CHANGE-ME-grafana.internal` | Grafana's DNS name |
| `CHANGE-ME-smtp-relay.internal:587` | The SMTP relay's host and port |
| `CHANGE-ME-cmp-monitoring@...` | The sender address for alert email |
| `CHANGE-ME-cmp-pages@...` / `CHANGE-ME-cmp-tickets@...` | The two alert mailboxes |
| `CHANGE-ME-api.internal` | The API's address inside the network, as the console reaches it |
| `CHANGE-ME-console.internal` | The staff console's address |
| `'CHANGE-ME'` in `postgres-monitoring-role.sql` | A new long random password |
| `app/CHANGE-ME` in the AWS dashboard | The portal's load balancer name (set in Grafana, step 10) |

---

## 1. Prepare the monitoring server

```bash
# Users that own each service (Grafana and Alloy create their own).
sudo useradd --system --no-create-home --shell /usr/sbin/nologin prometheus
sudo useradd --system --no-create-home --shell /usr/sbin/nologin alertmanager
sudo useradd --system --no-create-home --shell /usr/sbin/nologin loki

# Configuration and data directories.
sudo mkdir -p /etc/prometheus/rules /etc/prometheus/tls /var/lib/prometheus
sudo mkdir -p /etc/alertmanager/templates /var/lib/alertmanager
sudo mkdir -p /etc/loki/rules/fake /etc/loki/tls /var/lib/loki
sudo chown prometheus:prometheus /var/lib/prometheus
sudo chown alertmanager:alertmanager /var/lib/alertmanager
sudo chown loki:loki /var/lib/loki
```

Put the certificate in place. Each service gets its own copy, readable by its
own user only:

```bash
# monitoring.crt, monitoring.key: the server's certificate and key; ca.pem: the internal CA.
sudo install -o prometheus -g prometheus -m 0644 monitoring.crt /etc/prometheus/tls/prometheus.crt
sudo install -o prometheus -g prometheus -m 0600 monitoring.key /etc/prometheus/tls/prometheus.key
sudo install -o prometheus -g prometheus -m 0644 ca.pem         /etc/prometheus/tls/ca.pem
sudo install -o loki -g loki -m 0644 monitoring.crt /etc/loki/tls/loki.crt
sudo install -o loki -g loki -m 0600 monitoring.key /etc/loki/tls/loki.key
```

Get the configuration: a checkout of the repository at the branch
`feature/monitoring-grafana`, or a copy of its `ops/monitoring` folder. Below,
`$OPS` is that folder:

```bash
export OPS=/path/to/checkout/ops/monitoring
```

**Check:** `openssl x509 -in /etc/prometheus/tls/prometheus.crt -noout -subject -ext subjectAltName`
shows the monitoring server's DNS name.

---

## 2. Prometheus

1. Unpack the release and install the binaries:

   ```bash
   tar xzf prometheus-*.linux-amd64.tar.gz
   sudo install -m 0755 prometheus-*/prometheus prometheus-*/promtool /usr/local/bin/
   ```

2. Install the configuration and rules, then replace `CHANGE-ME-monitoring.internal`
   in `prometheus.yml`:

   ```bash
   sudo cp $OPS/prometheus/prometheus.yml $OPS/prometheus/web-config.yml /etc/prometheus/
   sudo cp $OPS/prometheus/rules/*.yml /etc/prometheus/rules/
   sudo sed -i 's/CHANGE-ME-monitoring.internal/monitoring.internal/g' /etc/prometheus/prometheus.yml
   sudo chown -R prometheus:prometheus /etc/prometheus
   ```

   In `prometheus.yml`, change `environment: production` to `staging` on a
   staging server.

3. Check the configuration, then run the alert tests:

   ```bash
   promtool check config /etc/prometheus/prometheus.yml
   promtool check web-config /etc/prometheus/web-config.yml
   (cd $OPS && promtool test rules prometheus/tests/rules.test.yml)
   ```

4. Install the service and start it:

   ```bash
   sudo cp $OPS/systemd/prometheus.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now prometheus
   ```

**Check:** `curl --cacert /etc/prometheus/tls/ca.pem https://monitoring.internal:9090/-/ready`
answers `Prometheus Server is Ready.`. The service unit starts Prometheus with
the remote-write receiver on, TLS, and 400 days of retention capped at 60 GB
(decided 2026-12-07: traffic figures for 13 months, so this month can be
compared with the same month last year). Give `/var/lib/prometheus` at least
80 GB. If the cap is reached, the oldest data goes first.

---

## 3. Alertmanager

1. Install the binaries:

   ```bash
   tar xzf alertmanager-*.linux-amd64.tar.gz
   sudo install -m 0755 alertmanager-*/alertmanager alertmanager-*/amtool /usr/local/bin/
   ```

2. Install the configuration and the email template:

   ```bash
   sudo cp $OPS/alertmanager/alertmanager.yml /etc/alertmanager/
   sudo cp $OPS/alertmanager/templates/cmp.tmpl /etc/alertmanager/templates/
   ```

3. Edit `/etc/alertmanager/alertmanager.yml` and replace:
   - `smtp_smarthost`: the relay, for example `smtp-relay.internal:587`;
   - `smtp_from`: the sender address;
   - the `to:` of the `pages` receiver and of the `tickets` receiver.

   If the relay needs a login:
   - uncomment `smtp_auth_username` and `smtp_auth_password_file`;
   - put the password in `/etc/alertmanager/smtp_password` (owner
     `alertmanager`, mode `0600`).

   Never put the password in the YAML.

4. Check, install the service and start it:

   ```bash
   sudo chown -R alertmanager:alertmanager /etc/alertmanager
   amtool check-config /etc/alertmanager/alertmanager.yml
   sudo cp $OPS/systemd/alertmanager.service /etc/systemd/system/
   sudo systemctl daemon-reload && sudo systemctl enable --now alertmanager
   ```

**Check:** send a test alert and see the mail arrive in the pages mailbox, with
a subject starting `[PAGE]`:

```bash
amtool alert add InstallTest severity=page --annotation=summary="Installation test" \
  --alertmanager.url=http://127.0.0.1:9093
```

It may take up to a minute. The test alert clears by itself after 5 minutes,
and a RESOLVED mail follows.

---

## 4. Loki

1. Install the binary. The archive holds a single file named `loki-linux-amd64`:

   ```bash
   unzip loki-linux-amd64.zip
   sudo install -m 0755 loki-linux-amd64 /usr/local/bin/loki
   ```

2. Install the configuration and the log alert rules:

   ```bash
   sudo cp $OPS/loki/loki.yml /etc/loki/
   sudo cp $OPS/loki/rules/fake/cmp-logs.yml /etc/loki/rules/fake/
   sudo chown -R loki:loki /etc/loki
   ```

   `fake` is the folder name Loki uses for its rules when it runs without
   tenants. Keep it.

3. Check, install the service and start it:

   ```bash
   sudo -u loki loki -config.file=/etc/loki/loki.yml -verify-config
   sudo cp $OPS/systemd/loki.service /etc/systemd/system/
   sudo systemctl daemon-reload && sudo systemctl enable --now loki
   ```

Loki keeps log lines 30 days, and lines labelled `category="security"`
(sign-in, codes, sessions, permission refusals, rate limits, the relay's key,
and any request refused 401, 403 or 429) for a year. The application servers'
Alloy sets that label (step 7.1). Give `/var/lib/loki` room for a year of
those lines; on a normal day they are a small share of the total.

**Check:** `curl --cacert /etc/prometheus/tls/ca.pem https://monitoring.internal:3100/ready`
answers `ready`. Allow up to a minute after start. Prometheus now shows the
`loki` target as up (step 2's check URL, then `/targets`).

---

## 5. Grafana

1. Install the package from Grafana's repository, or a downloaded `.deb` or
   `.rpm`. On Debian or Ubuntu:

   ```bash
   sudo apt-get install -y grafana
   ```

2. Install the configuration, provisioning and dashboards:

   ```bash
   sudo cp $OPS/grafana/grafana.ini /etc/grafana/grafana.ini
   sudo cp $OPS/grafana/provisioning/datasources/cmp.yml /etc/grafana/provisioning/datasources/
   sudo cp $OPS/grafana/provisioning/dashboards/cmp.yml  /etc/grafana/provisioning/dashboards/
   sudo mkdir -p /var/lib/grafana/dashboards/sparc /etc/grafana/tls
   sudo cp $OPS/grafana/dashboards/*.json /var/lib/grafana/dashboards/sparc/
   ```

3. Give Grafana the certificate, and the CA it uses to reach Prometheus and
   Loki:

   ```bash
   sudo install -o grafana -g grafana -m 0644 monitoring.crt /etc/grafana/tls/grafana.crt
   sudo install -o grafana -g grafana -m 0600 monitoring.key /etc/grafana/tls/grafana.key
   sudo install -o grafana -g grafana -m 0644 ca.pem         /etc/grafana/tls/ca.pem
   ```

4. Replace the placeholders:
   - `CHANGE-ME-grafana.internal` in `/etc/grafana/grafana.ini` (`domain`, and
     `root_url`, which keeps `:3000` unless a reverse proxy serves Grafana on
     443);
   - `CHANGE-ME-monitoring.internal` in
     `/etc/grafana/provisioning/datasources/cmp.yml`.

5. **Do not start Grafana yet.** Its sign-in needs the SPARC public key from
   step 9.
   - Grafana reads it from `/etc/grafana/cmp-jwks.json`.
   - Until step 9, create that file with an empty key list, so Grafana starts and
     you can check the rest:

   ```bash
   echo '{"keys": []}' | sudo tee /etc/grafana/cmp-jwks.json
   sudo chown -R grafana:grafana /etc/grafana /var/lib/grafana/dashboards
   sudo systemctl enable --now grafana-server
   ```

6. Set the break-glass administrator password. This is the only account with a
   password; nobody uses it day to day:

   ```bash
   sudo grafana cli admin reset-admin-password '<a long random password>'
   ```

   Seal the password where the organisation keeps such secrets.

**Check:**
- `curl --cacert /etc/grafana/tls/ca.pem https://grafana.internal:3000/api/health`
  answers `"database": "ok"`.
- The login page shows no username and password form. Sign-in comes from the
  SPARC console (step 9).
- **To look around before step 9, use break glass:**
  1. Set `GF_AUTH_DISABLE_LOGIN_FORM=false` with
     `sudo systemctl edit grafana-server`, adding an `[Service]`
     `Environment=GF_AUTH_DISABLE_LOGIN_FORM=false` line.
  2. Restart Grafana and sign in as `admin`.
  3. Remove the setting afterwards.

**What to see once signed in:**
- **Connections > Data sources:** Prometheus, Loki and Alertmanager show
  "working" when tested. CloudWatch fails until step 10.
- **Dashboards > SPARC:** eight dashboards.

---

## 6. Alloy on the monitoring server (probes)

This Alloy checks, from inside the network, that the API is ready and the
console's sign-in page loads.

1. Install the package and its configuration:

   ```bash
   sudo apt-get install -y alloy
   sudo cp $OPS/alloy/monitoring-server.alloy /etc/alloy/config.alloy
   sudo cp /etc/prometheus/tls/ca.pem /etc/alloy/monitoring-ca.pem
   ```

2. In `/etc/alloy/config.alloy`, replace `CHANGE-ME-api.internal` and
   `CHANGE-ME-console.internal`.

3. In `/etc/default/alloy`, add the two environment values the config reads:

   ```bash
   MONITORING_HOST=monitoring.internal
   ENVIRONMENT=production
   ```

4. Format-check the config, then restart Alloy:

   ```bash
   alloy fmt /etc/alloy/config.alloy > /dev/null && echo syntax ok
   sudo systemctl restart alloy
   ```

**Check:** in Grafana's **Explore** with Prometheus,
`probe_success{probe="api-ready"}` returns `1`.

---

## 7. Each application server

Repeat this step on every server that runs SPARC services.

### 7.1 Alloy

1. Install the package and its configuration:

   ```bash
   sudo apt-get install -y alloy
   sudo cp $OPS/alloy/app-server.alloy /etc/alloy/config.alloy
   sudo install -m 0644 ca.pem /etc/alloy/monitoring-ca.pem
   # Both groups: without them Alloy starts without an error and reads no logs.
   sudo usermod -aG adm,systemd-journal alloy
   ```

2. In `/etc/default/alloy`:

   ```bash
   MONITORING_HOST=monitoring.internal
   ENVIRONMENT=production
   ```

   Alloy ships the logs of the units named `cmp-*`, `compass-*` or `sparc-*`.
   List the SPARC units on this server with
   `systemctl list-units --type=service 'cmp-*' 'compass-*' 'sparc-*'`.
   If they have other names, add a line naming them, for example
   `SPARC_LOG_UNITS=(api|worker|beat|dkms)\.service`. Keep the names
   `cmp-api`, `cmp-worker` and so on if you can: the alert rules and
   dashboards look for those service names.

3. In `/etc/alloy/config.alloy`, delete the `prometheus.scrape` block of any
   service that does **not** run on this server. Otherwise it shows as down. The
   blocks are:
   - `cmp_api`, port 8000;
   - `cmp_tasks`, port 9808;
   - `cmp_dkms`, port 32688;
   - `cmp_collector`, port 9464.

4. Restart Alloy:

   ```bash
   alloy fmt /etc/alloy/config.alloy > /dev/null && sudo systemctl restart alloy
   ```

Alloy masks anything that looks like an email address, a mobile number, a token
or ciphertext in the logs before they leave this server. It ships the logs of
units named `cmp-*` and `compass-*` only.

### 7.2 The API: count every worker

Add the two lines marked `MONITORING` in `$OPS/systemd/cmp-api.service.example`
to the API's own service unit:
- the `PROMETHEUS_MULTIPROC_DIR` environment line and `RuntimeDirectory=cmp-api`;
- start through `gunicorn -c gunicorn.conf.py cmp.main:app`.

Then:

```bash
sudo systemctl daemon-reload && sudo systemctl restart cmp-api
```

Leave `METRICS_ALLOWED_IPS` at its default (`127.0.0.1,::1`). Alloy on this same
machine is the only reader.

**Check:** `curl -s 127.0.0.1:8000/metrics | grep -c http_requests_total` is more
than 0. The same request through the reverse proxy, from anywhere else, answers
404.

### 7.3 The task exporter (on one worker server only)

```bash
sudo cp $OPS/systemd/cmp-task-exporter.service /etc/systemd/system/
# Edit WorkingDirectory/ExecStart if SPARC is not installed in /opt/compass.
sudo systemctl daemon-reload && sudo systemctl enable --now cmp-task-exporter
```

**Check:** `curl -s 127.0.0.1:9808/metrics | grep cmp_workers_answering` shows a
number of 1 or more.

### 7.4 The key service and the relay collector

- **Key service (DKMS):** nothing to install. Its `/metrics` is on by default,
  on loopback only (`DKMS_METRICS_ALLOWED_IPS`).
- **Relay collector:** its service unit in the repository already sets
  `RELAY_METRICS_PORT=9464`. Re-install it from
  `backend/relay/collector/deploy/cmp-relay-collector.service`, or add that
  line, then restart.

**Check:** in Grafana's **Explore** with Prometheus, `up{job=~"cmp-.*"}` returns
`1` for each service on this server.

---

## 8. The database server

1. **The read-only PostgreSQL role.** It reads statistics only, never a table's
   rows.
   1. Replace `'CHANGE-ME'` in `$OPS/postgres-monitoring-role.sql` with a new
      password.
   2. Run it as a superuser:

      ```bash
      sudo -u postgres psql -f postgres-monitoring-role.sql
      ```

2. **Alloy and its two secrets:**

   ```bash
   sudo apt-get install -y alloy
   sudo cp $OPS/alloy/database-server.alloy /etc/alloy/config.alloy
   sudo install -m 0644 ca.pem /etc/alloy/monitoring-ca.pem
   echo 'postgresql://cmp_monitoring:<password>@127.0.0.1:5432/cmp?sslmode=disable' \
     | sudo install -o alloy -g alloy -m 0600 /dev/stdin /etc/alloy/postgres.dsn
   echo '<the redis password, empty if none>' \
     | sudo install -o alloy -g alloy -m 0600 /dev/stdin /etc/alloy/redis.password
   sudo usermod -aG adm,systemd-journal alloy
   ```

3. Set `MONITORING_HOST` and `ENVIRONMENT` in `/etc/default/alloy` as in step 7,
   then restart Alloy:

   ```bash
   sudo systemctl restart alloy
   ```

**Check:** in Grafana, the **Data stores and servers** dashboard shows
PostgreSQL and Redis as **UP**.

---

## 9. Sign-in to Grafana through the SPARC console

Only the console's administrator role can open Grafana. The console vouches for
them with a token valid for one minute, and Grafana trusts the public key you
install here.

1. **Make the signing key.** Do this once, and keep the key like the platform's
   other secrets:

   ```bash
   openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out monitoring-token.pem
   ```

2. **Give it to the API.** In the API's `.env`, on every API server:
   - set `MONITORING_TOKEN_PRIVATE_KEY` to the key itself, in double quotes,
     newlines kept;
   - set `GRAFANA_URL` to Grafana's address. It must be `https`, with no
     trailing slash.

   ```bash
   MONITORING_TOKEN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----
   ...the lines of the key...
   -----END PRIVATE KEY-----"
   GRAFANA_URL=https://grafana.internal:3000
   ```

   Then restart the API. A key that does not load stops the API at startup, with
   the reason.

3. **Publish the public key to Grafana.** On an API server:

   ```bash
   cd /opt/compass/backend/api
   .venv/bin/python -m cmp.infrastructure.monitoring_token > cmp-jwks.json
   ```

   Then copy `cmp-jwks.json` to the monitoring server, and on the monitoring
   server run:

   ```bash
   sudo install -o grafana -g grafana -m 0644 cmp-jwks.json /etc/grafana/cmp-jwks.json
   sudo systemctl restart grafana-server
   ```

   The file holds only the public key; it is not a secret.

**Check:**
1. Sign in to the SPARC console as an administrator and open **Monitoring**.
2. Click **Open monitoring**. Grafana opens in a new tab, signed in.
3. Sign in to the console as anyone else. They have no Monitoring menu.
4. In the console's audit trail, *Monitoring (Grafana) opened* is listed.

---

## 10. The AWS side in Grafana (CloudWatch)

Optional. It shows the portal on AWS on the **Portal on AWS** dashboard. Without
it, everything else works.

1. **The AWS admin creates an IAM role** with only these permissions, and a Roles
   Anywhere profile trusting the monitoring server's certificate (as for the
   relay collector):
   - `cloudwatch:GetMetricData`
   - `cloudwatch:ListMetrics`
   - `logs:StartQuery`
   - `logs:GetQueryResults`
   - `logs:DescribeLogGroups`
   - `tag:GetResources`
2. **On the monitoring server:**
   1. Install AWS's `aws_signing_helper`.
   2. In `/usr/share/grafana/.aws/config` (the grafana user's home), set a
      `credential_process` that runs it with the certificate, the key, the trust
      anchor, the profile and the role ARNs.
   3. Add `HTTPS_PROXY=http://<egress proxy>:<port>` to grafana-server's
      environment (`systemctl edit grafana-server`), then restart it.
3. **In Grafana,** open **Portal on AWS** and set:
   - the load balancer (`app/...`);
   - the request queue name.
4. **In AWS,** create one CloudWatch alarm:
   - the relay request queue's `ApproximateAgeOfOldestMessage` above 120 seconds,
     for 2 periods;
   - send it to an SNS topic that emails the **pages** mailbox.

**Check:** the CloudWatch data source tests as working, and the **Portal on AWS**
dashboard shows requests.

---

### 10.1 Portal page views (CloudWatch Logs Insights)

The portal writes one `page.view` line per page load to its journal, which
the CloudWatch agent already ships to `/compass/<env>/portal`. The **Web
traffic** dashboard queries it with Logs Insights; set its **Portal log group**
box to that name. The permissions above (`logs:StartQuery`,
`logs:GetQueryResults`) are all it needs. Set the log group's retention to 30
days in CloudWatch, the same as Loki's.

---

## 11. Prove it works

Do each of these once, on staging first:

| Test | Expected |
|---|---|
| Open **Monitoring** in the console as administrator | Grafana opens signed in |
| **Platform overview** dashboard | Every service **UP**, no alerts firing |
| Stop the key service: `sudo systemctl stop cmp-dkms` for 3 minutes, then start it | A `[PAGE]` mail **KeyServiceDown**, then a RESOLVED mail |
| Stop beat: `sudo systemctl stop cmp-beat` for 25 minutes, then start it | A `[PAGE]` mail **BreachDutyAlertsNotRunning** |
| The next morning | The daily **Watchdog** mail in the tickets mailbox |
| **Logs** dashboard | Lines from `cmp-api` and `cmp-worker`, with no email addresses or mobile numbers in them |
| Sign in to the console, then open **Web traffic** | **Staff signed in** is at least 1; **Browser** shows yours; no address or User-Agent string anywhere |
| Sign in with a wrong password three times, then open **Logs > Security** | The refusals are there, labelled `category="security"` |
| Paste an `X-Request-ID` from a browser's network tab into **Logs > Request ID** | Every line of that request, across services |

If the Watchdog mail ever stops arriving, Prometheus, Alertmanager or the mail
relay is down. Until it is fixed, nothing alerts.

---

## 12. After installation

- **Record the versions** you installed in `docs/operations/monitoring.md`.
- **Tune for two weeks.**
  - Change thresholds in `$OPS/prometheus/rules/*.yml` in the repository, then
    copy them to the server and reload with
    `sudo systemctl reload prometheus`.
  - Check every change first with `promtool check rules` and
    `promtool test rules`.
- **Change a dashboard** in `$OPS/grafana/build_dashboards.py` only, not in the
  browser. Run it, commit the JSON, copy it to
  `/var/lib/grafana/dashboards/sparc/`, and Grafana picks it up within a minute.
- **An administrator leaves.**
  1. Deactivate their SPARC console account.
  2. Delete their user in Grafana (**Administration > Users**).
  3. A session they still hold ends within 12 hours.
- **Rotate the signing key** (yearly, or if it may have leaked):
  1. Make a new key.
  2. Set the old key's public half as `MONITORING_TOKEN_PREVIOUS_PUBLIC_KEY`.
     Get it with
     `openssl pkey -in old.pem -pubout`.
  3. Set the new key as `MONITORING_TOKEN_PRIVATE_KEY`, and restart the API.
  4. Re-publish `cmp-jwks.json` (step 9.3).
  5. After a day, clear the previous key and re-publish again.
- **Back up** `/etc/prometheus`, `/etc/alertmanager`, `/etc/loki`, `/etc/grafana`
  and `/etc/alloy`. Metrics (400 days) and logs (30 days; security lines a year)
  need no backup; they can be lost without losing any record. The SPARC audit
  trail is the record.
- **Switch on the ticket system** when it exists: in `alertmanager.yml`,
  uncomment the `ticket-system` route, set the receiver's URL, put its token in
  `/etc/alertmanager/ticket_system_token` (mode 0600, owner `alertmanager`),
  run `amtool check-config`, and reload. Email keeps going.

---

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Console says **Monitoring is not set up** | `GRAFANA_URL` or `MONITORING_TOKEN_PRIVATE_KEY` is empty on the API (step 9.2) |
| Grafana says **invalid JWT** after Open monitoring | `/etc/grafana/cmp-jwks.json` does not hold the current public key: redo step 9.3. Or the two servers' clocks differ by more than a few seconds: check NTP |
| A target is **down** in Prometheus | Alloy on that server: `journalctl -u alloy -n 50`. A service that does not run there: delete its scrape block (step 7.1.3) |
| Alloy logs `x509` or `certificate` errors | `/etc/alloy/monitoring-ca.pem` is not the CA that signed the monitoring server's certificate, or `MONITORING_HOST` is not a name in that certificate |
| `/metrics` answers **404** | The request came from another machine or through a proxy, which is by design. Alloy on the same machine reads it over `127.0.0.1` |
| No logs in Loki | Work through **No logs in Grafana** below |
| No alert mail | Check that `amtool check-config` passes, and run the test in step 3. Then `journalctl -u alertmanager` shows the relay's answer |
| PostgreSQL or Redis **DOWN** on the dashboard | `/etc/alloy/postgres.dsn` or `redis.password`: the owner must be `alloy` and the mode `0600`, and the password must be right (step 8) |

### No logs in Grafana

Go through these in order, on the application server unless stated. Stop at the
first one that fails.

1. **Does the API write its log to journald?**
   Run `journalctl -u cmp-api -n 5 --no-pager`, using the API's real unit name.
   You should see JSON lines such as `{"method": "GET", "endpoint": ..., "event": "request.completed", ...}`.
   If the API is not run by systemd, for example under `nohup`, screen or a
   container, nothing reaches journald and Alloy has nothing to read. Run it
   under systemd (`systemd/cmp-api.service.example`).
2. **Can Alloy read journald?**
   Run `id alloy`. It must list both `adm` and `systemd-journal`. If it does
   not, run `sudo usermod -aG adm,systemd-journal alloy` and then
   `sudo systemctl restart alloy`. Without both groups Alloy starts without an
   error and reads nothing.
3. **Does Alloy keep the units?**
   Run `systemctl list-units --type=service | grep -Ei 'cmp-|compass-|sparc-'`.
   If the SPARC units are named otherwise, set `SPARC_LOG_UNITS` (step 7.1.2),
   then restart Alloy.
4. **Does Alloy reach Loki?**
   Run `journalctl -u alloy -n 50 --no-pager | grep -iE 'error|x509|refused'`.
   Certificate errors mean `/etc/alloy/monitoring-ca.pem` or `MONITORING_HOST`
   is wrong (step 7.1). In Grafana, **Explore** with Prometheus, the query
   `loki_write_sent_entries_total` should rise on each server, and
   `loki_write_dropped_entries_total` should stay at 0.
5. **Does Loki hold them?**
   On the monitoring server, run
   `curl --cacert /etc/prometheus/tls/ca.pem https://monitoring.internal:3100/loki/api/v1/label/service/values`.
   It should list `cmp-api` and the others. In Grafana, **Explore** with Loki,
   `{service="cmp-api"}` shows the lines.
6. **Where were the requests refused?**
   - **The API:** a request it refuses is logged by `cmp-api` as
     `request.failed`, with its status: 401 for not signed in, 403 for not
     allowed, 429 for too many. The **Logs** dashboard shows these first.
   - **The portal on AWS:** a request refused there never reaches the
     organisation's network. That includes the bridge's allow-list, which answers
     404 to any route not on it. Those requests are in CloudWatch on AWS, not in
     Loki.

Once logs flow, two alerts catch it if they stop again: **NoApiLogs** (no API
line for an hour) and **LogsDropped** (Alloy cannot deliver to Loki).

Questions about the platform side go to the SPARC team. The design is ADR 0048,
and the alert meanings are in `docs/operations/monitoring.md`.
