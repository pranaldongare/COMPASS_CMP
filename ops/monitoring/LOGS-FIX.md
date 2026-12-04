# SPARC monitoring: getting logs into Grafana

**For:** the engineer who installed the monitoring.
**What you'll do:** apply three configuration fixes, then check that logs flow.
**Time:** about 30 minutes.
**Branch:** `feature/monitoring-grafana`, commit `97c0c668` or later. All files
named here are under `ops/monitoring/` in that branch; below that folder is
written `$OPS`.

No new SPARC release is needed: nothing in the application changed. The API
already writes a log line for every request, a refused one included. For
example, a call without a session writes:

```
{"endpoint": "/users", "method": "GET", "status": 401, "error_code": "unauthenticated", "event": "request.failed", "level": "warning", ...}
```

---

## 1. What was wrong

| # | Problem | Effect |
|---|---|---|
| 1 | The `alloy` user was added only to `systemd-journal`. Alloy also needs `adm` | Alloy starts without an error and reads **no** logs |
| 2 | Alloy kept only services named `cmp-*` or `compass-*` | Services named `sparc-*`, or anything else, were dropped without an error |
| 3 | The dashboards looked for the relay collector as `cmp-collector` | Its logs never showed; the service is `cmp-relay-collector` |
| 4 | Nothing alerted when logs stopped | Nobody noticed |

---

## 2. Before you start

**Pull the branch:**

```bash
git fetch origin feature/monitoring-grafana && git checkout feature/monitoring-grafana
export OPS=$(pwd)/ops/monitoring
```

**Note the SPARC services' names** on each application server:

```bash
systemctl list-units --type=service | grep -Ei 'cmp-|compass-|sparc-'
```

**Check what the API writes**, using its real unit name:

```bash
journalctl -u cmp-api -n 5 --no-pager
```

You should see JSON lines like the one above. If you see nothing:
- the API is not running under systemd (for example under `nohup`, screen or a
  container), and Alloy has nothing to read;
- run it under systemd first, using `$OPS/systemd/cmp-api.service.example`.

---

## 3. On every application server

1. **Add the `alloy` user to both groups**, then restart Alloy:

   ```bash
   sudo usermod -aG adm,systemd-journal alloy
   id alloy                     # must list adm and systemd-journal
   ```

2. **Install the updated agent configuration.** It keeps your `/etc/default/alloy`
   as it is.

   ```bash
   sudo cp $OPS/alloy/app-server.alloy /etc/alloy/config.alloy
   ```

   Then delete the `prometheus.scrape` blocks for services that do not run on
   this server, as before. The blocks are `cmp_api`, `cmp_tasks`, `cmp_dkms` and
   `cmp_collector`.

3. **Only if your SPARC services are not named `cmp-*`, `compass-*` or `sparc-*`.**
   Add their names to `/etc/default/alloy` as a regular expression, for example:

   ```bash
   SPARC_LOG_UNITS=(api|worker|beat|dkms|relay-collector)\.service
   ```

   Services named `cmp-*`, `compass-*` or `sparc-*` all show in Grafana as
   `cmp-<name>`; for example `sparc-api` becomes `cmp-api`. The alerts and
   dashboards look for those names. Any other names appear as they are, so
   renaming the units to `cmp-*` is better than this setting.

4. **Restart Alloy and check it:**

   ```bash
   sudo systemctl restart alloy
   journalctl -u alloy -n 50 --no-pager | grep -iE 'error|x509|refused|permission'
   ```

   The grep should show nothing.

## 4. On the database server

1. Add the `alloy` user to both groups:

   ```bash
   sudo usermod -aG adm,systemd-journal alloy
   ```

2. Install the updated configuration:

   ```bash
   sudo cp $OPS/alloy/database-server.alloy /etc/alloy/config.alloy
   ```

3. Restart Alloy:

   ```bash
   sudo systemctl restart alloy
   ```

## 5. On the monitoring server

1. **Update Alloy:**

   ```bash
   sudo cp $OPS/alloy/monitoring-server.alloy /etc/alloy/config.alloy
   ```

   Then put back your values for the two `CHANGE-ME` addresses, the API's and
   the console's.

2. **Update the alert rules:**

   ```bash
   sudo cp $OPS/prometheus/rules/*.yml /etc/prometheus/rules/
   sudo cp $OPS/loki/rules/fake/cmp-logs.yml /etc/loki/rules/fake/
   promtool check rules /etc/prometheus/rules/*.yml
   ```

3. **Update the dashboards:**

   ```bash
   sudo cp $OPS/grafana/dashboards/*.json /var/lib/grafana/dashboards/sparc/
   ```

4. **Restart and reload the services:**

   ```bash
   sudo systemctl restart alloy
   sudo systemctl reload prometheus
   sudo systemctl restart loki grafana-server
   ```

---

## 6. Check that it works

| # | Check | Expected |
|---|---|---|
| 1 | On the monitoring server: `curl --cacert /etc/prometheus/tls/ca.pem https://monitoring.internal:3100/loki/api/v1/label/service/values` | Lists `cmp-api`, `cmp-worker` and the other services |
| 2 | Grafana, **Explore**, Loki: `{service="cmp-api"}` | API log lines from the last minutes |
| 3 | From any machine: `curl -s -o /dev/null -w '%{http_code}' https://<api address>/users` | `401` |
| 4 | Grafana, **Dashboards > SPARC > Logs**, top row | That 401 under **Refused requests** within a minute |
| 5 | Grafana, **Explore**, Prometheus: `loki_write_sent_entries_total` | Rising on every server |
| 6 | Same, with `loki_write_dropped_entries_total` | Stays at 0 |

---

## 7. What now alerts if logs stop again

| Alert | Fires when | Mail |
|---|---|---|
| **NoApiLogs** | No API log line has reached Loki for an hour | `[TICKET]` |
| **LogsDropped** | Alloy on a server cannot deliver to Loki | `[TICKET]` |
| **TargetDown** | Alloy on a server stopped reporting (now included) | `[TICKET]` |
| **RefusedRequestsSpike** | More than 200 requests were refused (401/403) in 15 minutes | `[TICKET]` |

---

## 8. If check 2 still shows nothing

Work through these in order and stop at the first that fails:

1. **The API writes JSON to journald.** Check with `journalctl -u <api unit>`.
2. **Alloy's groups.** `id alloy` lists both `adm` and `systemd-journal`. Restart
   Alloy after changing them.
3. **The service names.** They match `cmp-*`, `compass-*` or `sparc-*`, or
   `SPARC_LOG_UNITS` names them.
4. **Alloy reaches Loki.** `journalctl -u alloy` shows no `x509` or `refused`
   errors. If it does, check `/etc/alloy/monitoring-ca.pem` and
   `MONITORING_HOST`.
5. **Loki has the service names.** Check 1 above lists them.

Requests refused at the portal on AWS never reach the organisation's network.
That includes the bridge's allow-list, which answers 404 to any route not on it.
They are in CloudWatch on AWS, not in Loki.

The full installation guide is `ops/monitoring/INSTALL.md`. Its troubleshooting
section has the same check.
