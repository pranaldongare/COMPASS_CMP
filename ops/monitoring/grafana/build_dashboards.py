"""Write the SPARC Grafana dashboards (2026-12-02).

    python3 ops/monitoring/grafana/build_dashboards.py

The JSON files in dashboards/ are generated from this file and committed, so
a change to a dashboard is a reviewed change here. Grafana loads them by file
provisioning (provisioning/dashboards/cmp.yml) and does not let them be
edited in the browser.

Standard library only.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

OUT = Path(__file__).resolve().parent / "dashboards"
PROM = {"type": "prometheus", "uid": "cmp-prometheus"}
LOKI = {"type": "loki", "uid": "cmp-loki"}
CW = {"type": "cloudwatch", "uid": "cmp-cloudwatch"}

NAVY, TEAL, AMBER, RUST, GREY = "#132A4A", "#0E7C7B", "#E8963A", "#B5483A", "#6C7A89"


class Layout:
    """Places panels left to right on a 24-column grid."""

    def __init__(self) -> None:
        self.x = 0
        self.y = 0
        self.row_h = 0
        self.next_id = 1

    def place(self, w: int, h: int) -> dict[str, int]:
        if self.x + w > 24:
            self.x, self.y, self.row_h = 0, self.y + self.row_h, 0
        pos = {"x": self.x, "y": self.y, "w": w, "h": h}
        self.x += w
        self.row_h = max(self.row_h, h)
        return pos

    def newline(self) -> None:
        if self.x:
            self.x, self.y, self.row_h = 0, self.y + self.row_h, 0

    def pid(self) -> int:
        self.next_id += 1
        return self.next_id


def row(layout: Layout, title: str) -> dict[str, Any]:
    layout.newline()
    pos = {"x": 0, "y": layout.y, "w": 24, "h": 1}
    layout.y += 1
    return {"type": "row", "title": title, "id": layout.pid(), "gridPos": pos, "collapsed": False}


def target(expr: str, legend: str = "", ref: str = "A") -> dict[str, Any]:
    return {"datasource": PROM, "expr": expr, "legendFormat": legend, "refId": ref}


def stat(
    layout: Layout,
    title: str,
    exprs: list[tuple[str, str]],
    *,
    unit: str = "short",
    w: int = 4,
    h: int = 4,
    thresholds: list[tuple[float | None, str]] | None = None,
    mappings: list[dict[str, Any]] | None = None,
    description: str = "",
) -> dict[str, Any]:
    steps = [{"value": v, "color": c} for v, c in (thresholds or [(None, TEAL)])]
    return {
        "type": "stat",
        "title": title,
        "description": description,
        "id": layout.pid(),
        "gridPos": layout.place(w, h),
        "datasource": PROM,
        "targets": [target(e, lg, chr(65 + i)) for i, (e, lg) in enumerate(exprs)],
        "fieldConfig": {
            "defaults": {
                "unit": unit,
                "thresholds": {"mode": "absolute", "steps": steps},
                "mappings": mappings or [],
                "color": {"mode": "thresholds"},
            },
            "overrides": [],
        },
        "options": {
            "reduceOptions": {"calcs": ["lastNotNull"], "fields": "", "values": False},
            "colorMode": "background",
            "graphMode": "none",
            "textMode": "auto",
            "justifyMode": "center",
        },
    }


def series(
    layout: Layout,
    title: str,
    exprs: list[tuple[str, str]],
    *,
    unit: str = "short",
    w: int = 12,
    h: int = 8,
    stack: bool = False,
    description: str = "",
) -> dict[str, Any]:
    return {
        "type": "timeseries",
        "title": title,
        "description": description,
        "id": layout.pid(),
        "gridPos": layout.place(w, h),
        "datasource": PROM,
        "targets": [target(e, lg, chr(65 + i)) for i, (e, lg) in enumerate(exprs)],
        "fieldConfig": {
            "defaults": {
                "unit": unit,
                "custom": {
                    "lineWidth": 2,
                    "fillOpacity": 12 if stack else 6,
                    "stacking": {"mode": "normal" if stack else "none"},
                    "showPoints": "never",
                },
                "color": {"mode": "palette-classic"},
            },
            "overrides": [],
        },
        "options": {
            "legend": {"displayMode": "list", "placement": "bottom", "showLegend": True},
            "tooltip": {"mode": "multi", "sort": "desc"},
        },
    }


def table(
    layout: Layout, title: str, expr: str, *, w: int = 12, h: int = 8, unit: str = "short"
) -> dict[str, Any]:
    return {
        "type": "table",
        "title": title,
        "id": layout.pid(),
        "gridPos": layout.place(w, h),
        "datasource": PROM,
        "targets": [{**target(expr), "format": "table", "instant": True}],
        "fieldConfig": {"defaults": {"unit": unit}, "overrides": []},
        "transformations": [{"id": "organize", "options": {"excludeByName": {"Time": True}}}],
        "options": {"showHeader": True},
    }


def logs(layout: Layout, title: str, expr: str, *, w: int = 24, h: int = 10) -> dict[str, Any]:
    return {
        "type": "logs",
        "title": title,
        "id": layout.pid(),
        "gridPos": layout.place(w, h),
        "datasource": LOKI,
        "targets": [{"datasource": LOKI, "expr": expr, "refId": "A"}],
        "options": {"showTime": True, "wrapLogMessage": True, "sortOrder": "Descending"},
    }


def log_series(
    layout: Layout, title: str, expr: str, legend: str, *, w: int = 12, h: int = 8
) -> dict[str, Any]:
    """A count over time from the logs (LogQL metric query)."""
    panel = series(layout, title, [], w=w, h=h)
    panel["datasource"] = LOKI
    panel["targets"] = [{"datasource": LOKI, "expr": expr, "legendFormat": legend, "refId": "A"}]
    return panel


UP_DOWN = [
    {"type": "value", "options": {"0": {"text": "DOWN", "color": RUST}}},
    {"type": "value", "options": {"1": {"text": "UP", "color": TEAL}}},
]
RED_AT_0 = [(None, RUST), (1, TEAL)]


def dashboard(uid: str, title: str, panels: list[dict[str, Any]], **extra: Any) -> dict[str, Any]:
    return {
        "uid": uid,
        "title": title,
        "tags": ["sparc"],
        "timezone": "browser",
        "schemaVersion": 39,
        "version": 1,
        "editable": False,
        "graphTooltip": 1,
        "refresh": "1m",
        "time": {"from": "now-6h", "to": "now"},
        "links": [
            {
                "type": "dashboards",
                "tags": ["sparc"],
                "asDropdown": True,
                "title": "SPARC",
                "includeVars": False,
                "keepTime": True,
            }
        ],
        "templating": {"list": extra.pop("variables", [])},
        "annotations": {"list": []},
        "panels": panels,
        **extra,
    }


# --------------------------------------------------------------------- 1


def overview() -> dict[str, Any]:
    L = Layout()
    p: list[dict[str, Any]] = [row(L, "Is everything answering")]
    for title, expr in (
        ("API ready", 'max(probe_success{probe="api-ready"})'),
        ("Key service", 'max(up{job="cmp-dkms"})'),
        ("Workers answering", "max(cmp_workers_answering)"),
        ("Broker", "max(cmp_broker_up)"),
        ("PostgreSQL", "max(pg_up)"),
        ("Redis", "max(redis_up)"),
    ):
        mappings = UP_DOWN if title != "Workers answering" else []
        p.append(stat(L, title, [(expr, "")], thresholds=RED_AT_0, mappings=mappings))
    p.append(row(L, "Right now"))
    p += [
        stat(L, "Requests / s", [('sum(rate(http_requests_total{job="cmp-api"}[5m]))', "")],
             unit="reqps", w=6),
        stat(L, "Errors (5xx)",
             [('sum(rate(http_requests_total{job="cmp-api",status=~"5.."}[5m])) '
               '/ clamp_min(sum(rate(http_requests_total{job="cmp-api"}[5m])), 0.001)', "")],
             unit="percentunit", w=6, thresholds=[(None, TEAL), (0.01, AMBER), (0.02, RUST)]),
        stat(L, "Sign-in codes waiting", [('max(cmp_queue_depth{queue="high_priority"})', "")],
             w=6, thresholds=[(None, TEAL), (10, AMBER), (50, RUST)]),
        stat(L, "Alerts firing", [('count(ALERTS{alertstate="firing",alertname!="Watchdog"}) or vector(0)', "")],
             w=6, thresholds=[(None, TEAL), (1, RUST)]),
    ]
    p.append(row(L, "Over time"))
    p += [
        series(L, "API requests by status class",
               [('sum by (status) (rate(http_requests_total{job="cmp-api"}[5m]))', "{{status}}")],
               unit="reqps", stack=True),
        series(L, "API latency",
               [('histogram_quantile(0.5, sum by (le) (rate(http_request_duration_seconds_bucket{job="cmp-api"}[5m])))', "p50"),
                ('histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{job="cmp-api"}[5m])))', "p95")],
               unit="s"),
        series(L, "Queue depths", [("max by (queue) (cmp_queue_depth)", "{{queue}}")]),
        series(L, "Task failures", [('sum by (task) (increase(cmp_task_runs_total{state="failed"}[15m]))', "{{task}}")]),
    ]
    p.append(row(L, "Alerts"))
    p.append({
        "type": "alertlist", "title": "Firing now", "id": L.pid(), "gridPos": L.place(24, 8),
        "options": {"showOptions": "current", "maxItems": 50, "sortOrder": 3,
                    "stateFilter": {"firing": True, "pending": True},
                    "alertInstanceLabelFilter": "", "datasource": "Alertmanager"},
    })
    return dashboard("cmp-overview", "SPARC · Platform overview", p)


# --------------------------------------------------------------------- 2


def api() -> dict[str, Any]:
    L = Layout()
    job = 'job="cmp-api"'
    p = [
        row(L, "Traffic"),
        series(L, "Requests by route (top 10)",
               [(f"topk(10, sum by (handler) (rate(http_requests_total{{{job}}}[5m])))", "{{handler}}")],
               unit="reqps", w=24, h=9),
        series(L, "Responses by status",
               [(f"sum by (status) (rate(http_requests_total{{{job}}}[5m]))", "{{status}}")],
               unit="reqps", stack=True),
        series(L, "Refused (401 / 403 / 429)",
               [(f'sum by (status) (rate(http_requests_total{{{job},status=~"401|403|429"}}[5m]))', "{{status}}")],
               unit="reqps"),
        row(L, "Speed"),
        series(L, "Latency percentiles",
               [(f"histogram_quantile({q}, sum by (le) (rate(http_request_duration_seconds_bucket{{{job}}}[5m])))", f"p{int(q*100)}")
                for q in (0.5, 0.9, 0.99)], unit="s"),
        table(L, "Slowest routes (p95, last hour)",
              f"topk(15, histogram_quantile(0.95, sum by (le, handler) (rate(http_request_duration_seconds_bucket{{{job}}}[1h]))))",
              unit="s"),
        row(L, "Errors"),
        table(L, "Routes answering 5xx (last hour)",
              f'sort_desc(sum by (handler, status) (increase(http_requests_total{{{job},status=~"5.."}}[1h])) > 0)', w=24),
        logs(L, "API errors and warnings", '{service="cmp-api", level=~"error|warning"}'),
    ]
    return dashboard("cmp-api", "SPARC · API", p)


# --------------------------------------------------------------------- 3

SCHEDULED = (
    ("Breach duty alerts", "cmp.maintenance.alert_breach_duties", 900),
    ("Incident escalation", "cmp.maintenance.escalate_incident_reports", 300),
    ("Consent links expired", "cmp.maintenance.expire_consent_links", 3600),
    ("DataVault consent changes", "cmp.datavault.deliver_consent_changes", 900),
    ("Rights sweep", "cmp.maintenance.sweep_rights_requests", 26 * 3600),
    ("Retention reviews", "cmp.maintenance.retention_reviews", 26 * 3600),
    ("Retention lapse", "cmp.maintenance.apply_retention_lapse", 26 * 3600),
    ("Audit chain check", "cmp.maintenance.verify_audit_chain", 26 * 3600),
    ("Scheduled reports", "cmp.reports.run_schedules", 3 * 3600),
    ("Unmapped assets check", "cmp.maintenance.flag_unmapped_assets", 7 * 3600),
    ("DataVault consent lapses", "cmp.datavault.queue_consent_lapses", 26 * 3600),
)


def background() -> dict[str, Any]:
    L = Layout()
    p = [row(L, "Scheduled sweeps: time since last success (red past its period)")]
    for title, task, period in SCHEDULED:
        p.append(stat(
            L, title,
            [(f'time() - max(cmp_task_last_success_timestamp_seconds{{task="{task}"}})', "")],
            unit="s", w=8, h=3,
            thresholds=[(None, TEAL), (period * 0.8, AMBER), (period, RUST)],
            description=f"{task}: expected at least every {period // 60} minutes.",
        ))
    p += [
        row(L, "Queues and workers"),
        series(L, "Queue depths", [("max by (queue) (cmp_queue_depth)", "{{queue}}")]),
        series(L, "Workers answering", [("max(cmp_workers_answering)", "workers")]),
        row(L, "Tasks"),
        series(L, "Tasks ended per minute",
               [("sum by (state) (rate(cmp_task_runs_total[5m])) * 60", "{{state}}")], stack=True),
        series(L, "Failures and retries by task",
               [('sum by (task, state) (increase(cmp_task_runs_total{state=~"failed|retried"}[15m]))', "{{task}} {{state}}")]),
        table(L, "Average run time (last hour)",
              "sort_desc(sum by (task) (increase(cmp_task_seconds_total[1h])) "
              '/ clamp_min(sum by (task) (increase(cmp_task_runs_total{state="succeeded"}[1h])), 1))',
              unit="s", w=24),
        logs(L, "Worker errors and warnings", '{service=~"cmp-(worker|beat)", level=~"error|warning"}'),
    ]
    return dashboard("cmp-background", "SPARC · Background work", p)


# --------------------------------------------------------------------- 4


def keyservice_relay() -> dict[str, Any]:
    L = Layout()
    p = [
        row(L, "Key service (DKMS)"),
        stat(L, "Up", [('max(up{job="cmp-dkms"})', "")], thresholds=RED_AT_0, mappings=UP_DOWN),
        stat(L, "Calls / s", [("sum(rate(dkms_requests_total[5m]))", "")], unit="reqps"),
        stat(L, "Refused or failed (1h)", [('sum(increase(dkms_requests_total{status=~"4..|5.."}[1h]))', "")],
             thresholds=[(None, TEAL), (1, AMBER), (10, RUST)]),
        stat(L, "p95 latency", [('histogram_quantile(0.95, sum by (le) (rate(dkms_request_duration_seconds_bucket[5m])))', "")],
             unit="s", thresholds=[(None, TEAL), (0.5, AMBER), (2, RUST)]),
        series(L, "Calls by route", [("sum by (route) (rate(dkms_requests_total[5m]))", "{{route}}")], unit="reqps"),
        series(L, "Records per batch (p95)",
               [("histogram_quantile(0.95, sum by (le, route) (rate(dkms_batch_records_bucket[15m])))", "{{route}}")]),
        row(L, "Relay collector (public requests from the portal)"),
        stat(L, "Up", [('max(up{job="cmp-collector"})', "")], thresholds=RED_AT_0, mappings=UP_DOWN),
        stat(L, "Messages / min", [("sum(rate(relay_collector_messages_total[5m])) * 60", "")]),
        stat(L, "Receive failures (15m)", [("sum(increase(relay_collector_receive_failures_total[15m]))", "")],
             thresholds=[(None, TEAL), (1, AMBER), (10, RUST)]),
        stat(L, "Last message", [("time() - max(relay_collector_last_message_timestamp_seconds)", "")], unit="s"),
        series(L, "How messages ended",
               [("sum by (outcome) (rate(relay_collector_messages_total[5m])) * 60", "{{outcome}}")], stack=True),
        series(L, "Refused or dropped, by reason",
               [('sum by (reason) (increase(relay_collector_messages_total{outcome=~"refused|dropped"}[15m]))', "{{reason}}")]),
        series(L, "Time on the queue (p50 / p95)",
               [("histogram_quantile(0.5, sum by (le) (rate(relay_collector_queued_seconds_bucket[5m])))", "p50"),
                ("histogram_quantile(0.95, sum by (le) (rate(relay_collector_queued_seconds_bucket[5m])))", "p95")],
               unit="s"),
        series(L, "Clock offset against AWS", [("max(relay_collector_clock_offset_seconds)", "offset")], unit="s"),
        logs(L, "Collector warnings", '{service="cmp-relay-collector", level=~"error|warning"}'),
    ]
    return dashboard("cmp-keyservice-relay", "SPARC · Key service and relay", p)


# --------------------------------------------------------------------- 5


def stores_servers() -> dict[str, Any]:
    L = Layout()
    p = [
        row(L, "PostgreSQL"),
        stat(L, "Up", [("max(pg_up)", "")], thresholds=RED_AT_0, mappings=UP_DOWN),
        stat(L, "Connections used",
             [("sum(pg_stat_activity_count) / max(pg_settings_max_connections)", "")],
             unit="percentunit", thresholds=[(None, TEAL), (0.7, AMBER), (0.8, RUST)]),
        stat(L, "Database size", [('max(pg_database_size_bytes{datname="cmp"})', "")], unit="bytes"),
        stat(L, "Replication lag", [("max(pg_replication_lag_seconds)", "")], unit="s",
             thresholds=[(None, TEAL), (30, AMBER), (60, RUST)]),
        series(L, "Transactions / s",
               [('sum(rate(pg_stat_database_xact_commit{datname="cmp"}[5m]))', "commit"),
                ('sum(rate(pg_stat_database_xact_rollback{datname="cmp"}[5m]))', "rollback")]),
        series(L, "Connections by state", [("sum by (state) (pg_stat_activity_count)", "{{state}}")], stack=True),
        row(L, "Redis"),
        stat(L, "Up", [("max(redis_up)", "")], thresholds=RED_AT_0, mappings=UP_DOWN),
        stat(L, "Memory of maxmemory", [("max(redis_memory_used_bytes / (redis_memory_max_bytes > 0))", "")],
             unit="percentunit", thresholds=[(None, TEAL), (0.75, AMBER), (0.85, RUST)],
             description="Redis runs noeviction: at the limit sign-in fails with 503."),
        stat(L, "Clients", [("sum(redis_connected_clients)", "")]),
        stat(L, "Keys", [("sum(redis_db_keys)", "")]),
        series(L, "Memory", [("max(redis_memory_used_bytes)", "used"), ("max(redis_memory_max_bytes)", "max")], unit="bytes"),
        series(L, "Commands / s", [("sum(rate(redis_commands_processed_total[5m]))", "commands")]),
        row(L, "Servers"),
        series(L, "CPU busy", [('1 - avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m]))', "{{instance}}")],
               unit="percentunit"),
        series(L, "Memory used", [("1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes", "{{instance}}")],
               unit="percentunit"),
        table(L, "Disks: space used",
              '1 - node_filesystem_avail_bytes{fstype!~"tmpfs|overlay|squashfs"} '
              '/ node_filesystem_size_bytes{fstype!~"tmpfs|overlay|squashfs"}',
              unit="percentunit", w=24),
    ]
    return dashboard("cmp-stores-servers", "SPARC · Data stores and servers", p)


# --------------------------------------------------------------------- 6


def cw(namespace: str, metric: str, dims: dict[str, str], stat_: str = "Average",
       ref: str = "A", label: str = "") -> dict[str, Any]:
    return {
        "datasource": CW, "refId": ref, "region": "default", "namespace": namespace,
        "metricName": metric, "dimensions": dims, "statistic": stat_, "period": "",
        "matchExact": False, "queryMode": "Metrics", "metricQueryType": 0,
        "metricEditorMode": 0, "label": label, "id": "",
    }


def cw_series(layout: Layout, title: str, targets: list[dict[str, Any]], unit: str = "short") -> dict[str, Any]:
    panel = series(layout, title, [], unit=unit)
    panel["datasource"] = CW
    panel["targets"] = targets
    return panel


def aws() -> dict[str, Any]:
    L = Layout()
    variables = [
        {"type": "textbox", "name": "alb", "label": "Load balancer (app/...)", "query": "app/CHANGE-ME"},
        {"type": "textbox", "name": "request_queue", "label": "Request queue", "query": "cmp-relay-requests"},
    ]
    p = [
        row(L, "Portal load balancer"),
        cw_series(L, "Requests", [cw("AWS/ApplicationELB", "RequestCount", {"LoadBalancer": "$alb"}, "Sum")]),
        cw_series(L, "Errors (4xx / 5xx)", [
            cw("AWS/ApplicationELB", "HTTPCode_Target_5XX_Count", {"LoadBalancer": "$alb"}, "Sum", "A", "5xx"),
            cw("AWS/ApplicationELB", "HTTPCode_Target_4XX_Count", {"LoadBalancer": "$alb"}, "Sum", "B", "4xx"),
        ]),
        cw_series(L, "Response time", [cw("AWS/ApplicationELB", "TargetResponseTime", {"LoadBalancer": "$alb"}, "p95")], unit="s"),
        cw_series(L, "Healthy portal servers", [cw("AWS/ApplicationELB", "HealthyHostCount", {"LoadBalancer": "$alb"}, "Minimum")]),
        row(L, "Relay queue (portal to inside)"),
        cw_series(L, "Age of the oldest request", [cw("AWS/SQS", "ApproximateAgeOfOldestMessage", {"QueueName": "$request_queue"}, "Maximum")], unit="s"),
        cw_series(L, "Requests waiting", [cw("AWS/SQS", "ApproximateNumberOfMessagesVisible", {"QueueName": "$request_queue"}, "Maximum")]),
        row(L, "Sign-in check (synthetic canary)"),
        cw_series(L, "Canary success", [cw("CloudWatchSynthetics", "SuccessPercent", {"CanaryName": "*"}, "Average")], unit="percent"),
        cw_series(L, "Portal servers CPU", [cw("AWS/EC2", "CPUUtilization", {"AutoScalingGroupName": "*"}, "Average")], unit="percent"),
    ]
    return dashboard("cmp-aws", "SPARC · Portal on AWS", p, variables=variables)


def logs_explorer() -> dict[str, Any]:
    L = Layout()
    services = {
        "type": "custom", "name": "service", "label": "Service", "multi": True, "includeAll": True,
        "query": "cmp-api,cmp-worker,cmp-beat,cmp-dkms,cmp-relay-collector,cmp-task-exporter,cmp-console,cmp-portal",
        "current": {"text": "All", "value": "$__all"},
    }
    search = {"type": "textbox", "name": "search", "label": "Contains (event name, request_id)", "query": ""}
    refused = '{service="cmp-api"} |= "request.failed" | json | status=~"401|403|429"'
    p = [
        row(L, "Refused requests: not signed in (401), not allowed (403), too many (429)"),
        log_series(
            L,
            "Refused requests by status",
            'sum by (status) (count_over_time(' + refused + ' [5m]))',
            "{{status}}",
        ),
        log_series(
            L,
            "Refused requests by endpoint (top 10)",
            'topk(10, sum by (endpoint) (count_over_time(' + refused + ' [15m])))',
            "{{endpoint}}",
        ),
        logs(L, "Refused requests", refused + ' | line_format "{{.status}} {{.method}} {{.endpoint}} {{.error_code}}"', h=8),
        row(L, "Saved searches: the events that alert"),
        logs(L, "Alerting events",
             '{service=~"cmp-.*"} |~ "audit.chain_broken|sms.not_configured|sms.gateway_refused|message.not_sent|'
             'dkms.refused|dkms.error|rights.erasure_failed|breach.notice_failed|breach.report_unrecorded|'
             'upload.path_escape|after_commit.hook_failed|task.dispatch_failed"', h=10),
        row(L, "Security lines (kept a year: sign-in, codes, sessions, refusals, limits)"),
        logs(L, "Security", '{category="security", service=~"$service"} |= "$search"', h=10),
        row(L, "One request, everywhere (paste the X-Request-ID a person quotes)"),
        logs(L, "Request", '{service=~"cmp-.*"} |= "$request_id" | json | request_id="$request_id"', h=8),
        row(L, "Search"),
        logs(L, "Lines", '{service=~"$service"} |= "$search"', h=16),
    ]
    request_id = {"type": "textbox", "name": "request_id", "label": "Request ID", "query": "none"}
    return dashboard("cmp-logs", "SPARC · Logs", p, variables=[services, search, request_id])


# --------------------------------------------------------------------- 8


def bars(
    layout: Layout, title: str, expr: str, legend: str, *, w: int = 8, h: int = 8,
    unit: str = "short", description: str = "",
) -> dict[str, Any]:
    """Horizontal bars over the dashboard's time range: shares at a glance."""
    return {
        "type": "bargauge",
        "title": title,
        "description": description,
        "id": layout.pid(),
        "gridPos": layout.place(w, h),
        "datasource": PROM,
        "targets": [{**target(expr, legend), "instant": True}],
        "fieldConfig": {
            "defaults": {
                "unit": unit,
                "min": 0,
                "color": {"mode": "fixed", "fixedColor": TEAL},
                "thresholds": {"mode": "absolute", "steps": [{"value": None, "color": TEAL}]},
            },
            "overrides": [],
        },
        "options": {
            "orientation": "horizontal",
            "displayMode": "basic",
            "showUnfilled": True,
            "reduceOptions": {"calcs": ["lastNotNull"], "fields": "", "values": False},
            "valueMode": "color",
            "namePlacement": "left",
            "sizing": "auto",
        },
    }


def daily(
    layout: Layout, title: str, exprs: list[tuple[str, str]], *, w: int = 12, h: int = 8,
    description: str = "",
) -> dict[str, Any]:
    """One bar a day: the day's last figure."""
    panel = series(layout, title, exprs, w=w, h=h, description=description)
    panel["interval"] = "1d"
    panel["fieldConfig"]["defaults"]["custom"].update(
        {"drawStyle": "bars", "fillOpacity": 70, "lineWidth": 1}
    )
    return panel


def cw_logs(
    layout: Layout, title: str, query: str, *, w: int = 12, h: int = 8, kind: str = "table"
) -> dict[str, Any]:
    """A CloudWatch Logs Insights query over the portal's log group."""
    return {
        "type": kind,
        "title": title,
        "id": layout.pid(),
        "gridPos": layout.place(w, h),
        "datasource": CW,
        "targets": [{
            "datasource": CW, "refId": "A", "region": "default", "queryMode": "Logs",
            "logGroupNames": ["$portal_log_group"], "expression": query, "id": "",
            "statsGroups": [],
        }],
        "options": {"showHeader": True} if kind == "table" else {},
    }


API = 'job="cmp-api"'
HUMAN = 'device!="bot"'


def web_traffic() -> dict[str, Any]:
    """Who uses the console and the portal, from what, and how much (ADR 0051).

    Counts and families only. No address, account, User-Agent, token or
    Referer exists anywhere this dashboard reads - by construction, not by
    filtering.
    """
    L = Layout()
    variables = [
        {
            "type": "custom", "name": "app", "label": "App", "multi": True, "includeAll": True,
            "query": "console,portal,other", "current": {"text": "All", "value": "$__all"},
        },
        {
            "type": "textbox", "name": "portal_log_group", "label": "Portal log group",
            "query": "/compass/production/portal",
        },
    ]
    by_client = f'cmp_http_requests_by_client_total{{app=~"$app"}}'
    p = [
        row(L, "Now"),
        stat(L, "Staff signed in", [('sum(cmp_traffic_signed_in{kind="staff", period="10m"})', "")],
             description="Different members of staff with a request in the last 10 minutes."),
        stat(L, "Principals signed in", [('sum(cmp_traffic_signed_in{kind="principal", period="10m"})', "")],
             description="Different data principals with a request in the last 10 minutes."),
        stat(L, "Visitors today: console", [('sum(cmp_traffic_visitors{app="console", period="today"})', "")],
             description="Different browsers today (India time), signed in or not, bots left out. An estimate: about 1% either way."),
        stat(L, "Visitors today: portal", [('sum(cmp_traffic_visitors{app="portal", period="today"})', "")]),
        stat(L, "Requests a minute", [(f"sum(rate(http_requests_total{{{API}}}[5m])) * 60", "")]),
        stat(L, "Scripts and crawlers", [(
            f'sum(rate({by_client.replace("}", ", device=\"bot\"}")}[1h])) / clamp_min(sum(rate({by_client}[1h])), 0.001)', "")],
            unit="percentunit", thresholds=[(None, TEAL), (0.3, AMBER), (0.6, RUST)],
            description="Share of the last hour's API requests from something that is not a browser."),
        row(L, "Over time"),
        series(L, "Requests by app", [(f"sum by (app) (rate({by_client}[$__rate_interval])) * 60", "{{app}}")],
               unit="reqpm", stack=True),
        series(L, "Responses by status class", [
            (f'sum(rate(http_requests_total{{{API}, status=~"2.."}}[$__rate_interval])) * 60', "2xx"),
            (f'sum(rate(http_requests_total{{{API}, status=~"3.."}}[$__rate_interval])) * 60', "3xx"),
            (f'sum(rate(http_requests_total{{{API}, status=~"4.."}}[$__rate_interval])) * 60', "4xx"),
            (f'sum(rate(http_requests_total{{{API}, status=~"5.."}}[$__rate_interval])) * 60', "5xx"),
        ], unit="reqpm"),
        daily(L, "Visitors a day", [
            ('max by (app) (max_over_time(cmp_traffic_visitors{period="today", app=~"$app"}[1d]))', "{{app}}"),
        ], description="Each day's last count. Visitors cannot be added across days: the salt that tells them apart is gone at midnight."),
        daily(L, "Signed-in people a day", [
            ('max by (kind) (max_over_time(cmp_traffic_signed_in{period="today"}[1d]))', "{{kind}}"),
        ]),
        series(L, "Signed-in people this month", [
            ('max by (kind) (cmp_traffic_signed_in{period="month"})', "{{kind}}"),
        ], description="Different people signed in since the 1st (India time)."),
        series(L, "Requests compared with last week", [
            (f"sum(rate(http_requests_total{{{API}}}[30m])) * 60", "now"),
            (f"sum(rate(http_requests_total{{{API}}}[30m] offset 1w)) * 60", "a week ago"),
        ], unit="reqpm", description="TrafficSpike and TrafficDrop compare these two lines."),
        row(L, "Clients (browsers only, over the time range)"),
        bars(L, "Browser", f"sort_desc(sum by (browser) (increase({by_client.replace('}', ', ' + HUMAN + '}')}[$__range])))", "{{browser}}"),
        bars(L, "Operating system", f"sort_desc(sum by (os) (increase({by_client.replace('}', ', ' + HUMAN + '}')}[$__range])))", "{{os}}"),
        bars(L, "Device", f"sort_desc(sum by (device) (increase({by_client}[$__range])))", "{{device}}"),
        row(L, "Endpoints (route patterns, never a token)"),
        bars(L, "Busiest endpoints", f"topk(10, sum by (handler) (increase(http_requests_total{{{API}}}[$__range])))",
             "{{handler}}", w=12, h=10),
        bars(L, "Slowest endpoints (p95)", f"topk(10, histogram_quantile(0.95, sum by (le, handler) (rate(http_request_duration_seconds_bucket{{{API}}}[$__range]))))",
             "{{handler}}", w=12, h=10, unit="s"),
        bars(L, "Most refused endpoints (4xx)", f'topk(10, sum by (handler) (increase(http_requests_total{{{API}, status=~"4.."}}[$__range])))',
             "{{handler}}", w=12, h=10),
        bars(L, "Most failing endpoints (5xx)", f'topk(10, sum by (handler) (increase(http_requests_total{{{API}, status=~"5.."}}[$__range])))',
             "{{handler}}", w=12, h=10),
        row(L, "Pages: console (from its page.view lines)"),
        log_series(L, "Console page loads", 'sum by (outcome) (count_over_time({service="cmp-console"} |= "page.view" | json [$__interval]))', "{{outcome}}"),
        {**log_series(L, "Console: most opened pages", 'topk(10, sum by (route) (count_over_time({service="cmp-console"} |= "page.view" | json [$__range])))', "{{route}}"),
         "type": "bargauge", "options": {"orientation": "horizontal", "displayMode": "basic", "reduceOptions": {"calcs": ["lastNotNull"], "values": False}}},
        row(L, "Pages: portal (CloudWatch Logs, its page.view lines)"),
        cw_logs(L, "Portal: most opened pages",
                "fields @timestamp | filter event = 'page.view' | stats count() as loads by route | sort loads desc | limit 10"),
        cw_logs(L, "Portal: how people arrive",
                "fields @timestamp | filter event = 'page.view' | stats count() as loads by referrer | sort loads desc"),
        row(L, "Refused and limited (security)"),
        series(L, "Not signed in, not allowed, too many", [
            (f'sum(rate(http_requests_total{{{API}, status="401"}}[$__rate_interval])) * 60', "401"),
            (f'sum(rate(http_requests_total{{{API}, status="403"}}[$__rate_interval])) * 60', "403"),
            (f'sum(rate(http_requests_total{{{API}, status="429"}}[$__rate_interval])) * 60', "429"),
        ], unit="reqpm"),
        log_series(L, "Security lines by event", 'topk(10, sum by (event) (count_over_time({category="security"} | json [$__interval])))', "{{event}}"),
    ]
    return dashboard("cmp-traffic", "SPARC · Web traffic", p, variables=variables,
                     time={"from": "now-7d", "to": "now"})


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    built = {
        "01-platform-overview.json": overview(),
        "02-api.json": api(),
        "03-background-work.json": background(),
        "04-key-service-and-relay.json": keyservice_relay(),
        "05-data-stores-and-servers.json": stores_servers(),
        "06-portal-on-aws.json": aws(),
        "07-logs.json": logs_explorer(),
        "08-web-traffic.json": web_traffic(),
    }
    for name, body in built.items():
        (OUT / name).write_text(json.dumps(body, indent=2) + "\n")
        print(f"wrote {name}: {sum(1 for p in body['panels'] if p['type'] != 'row')} panels")


if __name__ == "__main__":
    main()
