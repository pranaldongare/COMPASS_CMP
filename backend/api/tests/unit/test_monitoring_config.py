"""The monitoring's configuration stays true to the code (2026-12-02, ADR 0048).

An alert on a log event the code no longer writes is an alert that can never
fire - silence that looks like health. So every event a Loki rule or a saved
search watches must still be logged somewhere in the platform; every task a
scheduled-sweep rule watches must still be a task; and the dashboards in the
repository are exactly what their generator writes.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

import yaml

from cmp.tasks.app import celery_app

ROOT = Path(__file__).resolve().parents[4]
OPS = ROOT / "ops" / "monitoring"
SRC = ROOT / "backend" / "api" / "src" / "cmp"
EVENT = re.compile(r"\b([a-z_]+\.[a-z_]+)\b")


def _source() -> str:
    return "\n".join(p.read_text() for p in SRC.rglob("*.py"))


def _watched_events() -> set[str]:
    texts = [
        r["expr"]
        for g in yaml.safe_load((OPS / "loki/rules/fake/cmp-logs.yml").read_text())["groups"]
        for r in g["rules"]
    ]
    logs = json.loads((OPS / "grafana/dashboards/07-logs.json").read_text())
    texts += [t["expr"] for p in logs["panels"] for t in p.get("targets", [])]
    events: set[str] = set()
    for text in texts:
        for quoted in re.findall(r'(?:\|=|\|~) "([^"]+)"', text):
            for name in re.split(r"[|()]", quoted):
                name = name.replace("\\\\", "")
                # `sms.gateway_` is the head of an alternation, expanded below.
                if EVENT.fullmatch(name) and not name.endswith("_"):
                    events.add(name)
        # sms.gateway_(busy|timeout|unreachable): expand the alternation
        for prefix, alts in re.findall(r"([a-z_]+\.[a-z_]+?)\(([a-z_|]+)\)", text):
            events.update(prefix + a for a in alts.split("|"))
    return events


def test_every_watched_log_event_is_still_logged() -> None:
    source = _source()
    events = _watched_events()
    assert len(events) >= 15, sorted(events)
    missing = sorted(e for e in events if f'"{e}"' not in source)
    assert not missing, f"alerts watch events nothing logs any more: {missing}"


def test_every_scheduled_sweep_rule_names_a_real_task() -> None:
    text = (OPS / "prometheus/rules/scheduled-tasks.yml").read_text()
    text += (OPS / "grafana/build_dashboards.py").read_text()
    names = set(re.findall(r"cmp\.(?:maintenance|datavault|reports)\.[a-z_]+", text))
    names |= {
        f"cmp.maintenance.{n}"
        for group in re.findall(r"cmp\.maintenance\.\(([a-z_|]+)\)", text)
        for n in group.split("|")
    }
    unknown = sorted(n for n in names if n not in celery_app.tasks)
    assert names and not unknown, unknown
    scheduled = {entry["task"] for entry in celery_app.conf.beat_schedule.values()}
    unwatched = sorted(scheduled - names)
    assert not unwatched, f"scheduled tasks no alert watches: {unwatched}"


def test_the_dashboards_are_what_the_generator_writes(tmp_path: Path) -> None:
    script = (OPS / "grafana/build_dashboards.py").read_text()
    copy = tmp_path / "build_dashboards.py"
    copy.write_text(script)
    subprocess.run([sys.executable, str(copy)], check=True, capture_output=True)  # noqa: S603
    built = sorted((tmp_path / "dashboards").glob("*.json"))
    committed = OPS / "grafana/dashboards"
    assert [p.name for p in built] == sorted(p.name for p in committed.glob("*.json"))
    for p in built:
        assert p.read_text() == (committed / p.name).read_text(), (
            f"{p.name} differs: run python3 ops/monitoring/grafana/build_dashboards.py"
        )
