"""Asking the audit trail a question, the way the console now can.

By whom it concerns, by what it was about (named by its public uuid), by
the kind of thing that happened, by a term in the recorded detail; the
summary and the export over the same rows; and the pickers that turn a few
letters of a name into the record to filter on.
"""

from __future__ import annotations

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

import pytest

from cmp.core.pagination import Cursor, PageRequest
from cmp.db.repositories import audit as repo
from cmp.db.repositories import audit_lookup
from cmp.db.sql import fetch_one
from cmp.domain.audit import service as audit
from cmp.domain.audit.service import Event
from tests.conftest import hashed

pytestmark = pytest.mark.integration


async def _name(conn: Any, user_id: int) -> str:
    row = await (
        await conn.execute("SELECT full_name FROM auth_user WHERE id = %s", (user_id,))
    ).fetchone()
    assert row is not None
    return str(row["full_name"])


def _page(limit: int = 50) -> PageRequest:
    return PageRequest(limit=limit, cursor=None, sort_field="occurred_at", descending=True)


async def _write_some(conn: Any, seeded: dict[str, Any]) -> None:
    """A handful of rows about the seeded world, so filters have something to divide."""
    subject = seeded["subject"]["id"]
    dpo = seeded["users"]["dpo"]["id"]
    project = seeded["project"]["project_id"]
    await audit.record(
        conn,
        event=Event.CONSENT_GIVEN,
        entity_type="consent_artefact",
        entity_id=999_999,
        subject_user_id=subject,
        actor_user_id=subject,
        detail={"notice": "n", "granted": ["gait"]},
    )
    await audit.record(
        conn,
        event=Event.PROJECT_UPDATED,
        entity_type="project",
        entity_id=project,
        actor_user_id=dpo,
        detail={"reason": "Renamed for the Pune campus"},
    )
    await audit.record(
        conn,
        event=Event.LOGIN_SUCCEEDED,
        entity_type="auth_user",
        entity_id=dpo,
        actor_user_id=dpo,
    )


class TestFilters:
    async def test_by_entity_uuid_resolves_to_the_trails_id(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        await _write_some(conn, seeded)
        project = seeded["project"]
        resolved = await audit_lookup.id_for_uuid(conn, "project", str(project["project_uuid"]))
        assert resolved == project["project_id"]

        items, _, total = await repo.search(
            conn, _page(), repo.AuditFilters(entity_type="project", entity_id=resolved)
        )
        assert total >= 1
        assert all(r["entity_type"] == "project" and r["entity_id"] == resolved for r in items)

    async def test_an_unknown_uuid_resolves_to_nothing(self, conn: Any) -> None:
        assert (
            await audit_lookup.id_for_uuid(conn, "project", "00000000-0000-4000-8000-000000000000")
            is None
        )
        assert await audit_lookup.id_for_uuid(conn, "no_such_table", "x") is None

    async def test_by_subject_and_by_actor_role(self, conn: Any, seeded: dict[str, Any]) -> None:
        await _write_some(conn, seeded)
        items, _, _ = await repo.search(
            conn, _page(), repo.AuditFilters(subject_uuid=str(seeded["subject"]["uuid"]))
        )
        assert items and all(
            str(r["subject_uuid"]) == str(seeded["subject"]["uuid"]) for r in items
        )

        items, _, _ = await repo.search(conn, _page(), repo.AuditFilters(actor_role="dpo"))
        assert items and all(r["actor_role"] == "dpo" for r in items)

    async def test_by_event_group(self, conn: Any, seeded: dict[str, Any]) -> None:
        await _write_some(conn, seeded)
        items, _, _ = await repo.search(conn, _page(), repo.AuditFilters(event_group="consent"))
        assert items and all(r["event_type"].startswith("consent.") for r in items)

    async def test_free_text_reaches_the_detail_but_not_the_names(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        """Names and addresses are sealed, so the search does not look at them.

        The seeded subject is written with a plaintext name by the fixture, so
        a pattern *would* match it if the clause were still there; that it
        finds nothing is the assertion that the clause is gone. A person is
        found through `audit_lookup`, by the whole contact.
        """
        await _write_some(conn, seeded)
        items, _, _ = await repo.search(conn, _page(), repo.AuditFilters(q="pune campus"))
        assert any(r["event_type"] == "project.updated" for r in items)
        name = await _name(conn, seeded["subject"]["id"])
        items, _, _ = await repo.search(conn, _page(), repo.AuditFilters(q=name[:6]))
        assert items == []

    async def test_a_wildcard_in_the_term_is_literal(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        await _write_some(conn, seeded)
        items, _, total = await repo.search(conn, _page(), repo.AuditFilters(q="%"))
        assert total == 0 and items == []

    async def test_dates_bound_the_answer(self, conn: Any, seeded: dict[str, Any]) -> None:
        await _write_some(conn, seeded)
        tomorrow = datetime.now(UTC) + timedelta(days=1)
        _, _, total = await repo.search(conn, _page(), repo.AuditFilters(date_from=tomorrow))
        assert total == 0

    async def test_paging_keeps_the_filter(self, conn: Any, seeded: dict[str, Any]) -> None:
        await _write_some(conn, seeded)
        first, cursor, total = await repo.search(
            conn, _page(limit=1), repo.AuditFilters(actor_uuid=str(seeded["users"]["dpo"]["uuid"]))
        )
        assert len(first) == 1 and total >= 2 and cursor
        req = PageRequest(
            limit=1, cursor=Cursor.decode(cursor), sort_field="occurred_at", descending=True
        )
        second, _, _ = await repo.search(
            conn, req, repo.AuditFilters(actor_uuid=str(seeded["users"]["dpo"]["uuid"]))
        )
        assert second and second[0]["log_uuid"] != first[0]["log_uuid"]
        assert str(second[0]["actor_uuid"]) == str(seeded["users"]["dpo"]["uuid"])


class TestSummaryAndExport:
    async def test_summary_counts_the_same_rows_as_the_list(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        await _write_some(conn, seeded)
        filters = repo.AuditFilters(actor_uuid=str(seeded["users"]["dpo"]["uuid"]))
        _, _, total = await repo.search(conn, _page(), filters)
        s = await repo.summary(conn, filters, days=7)
        assert s["total"] == total
        assert sum(c["count"] for c in s["by_group"]) == total
        assert sum(c["count"] for c in s["by_actor_role"]) == total
        assert s["by_actor_role"][0]["key"] == "dpo"
        assert s["first_at"] is not None and s["last_at"] is not None
        assert s["by_day"] and s["by_day"][-1]["count"] >= 1

    async def test_export_rows_are_newest_first_and_bounded(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        await _write_some(conn, seeded)
        rows = await repo.export_rows(conn, repo.AuditFilters(), limit=2)
        assert len(rows) == 2
        assert rows[0]["occurred_at"] >= rows[1]["occurred_at"]


class TestLookup:
    async def test_a_data_principal_by_exact_contact(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        """Found by the contact typed in full, through the blind index.

        Names and contacts are sealed in the database, so a few letters of a
        name find nobody - there is no plaintext for them to match. What finds
        a person is the whole email or mobile, as the person would give it,
        with the label and hint coming back sealed for the console to open.
        """
        unique = f"Zzq{uuid4().hex[:10]}"
        email = f"{unique.lower()}@test.local"
        mobile = f"+9198765{uuid4().int % 100000:05d}"
        row = await fetch_one(
            conn,
            """INSERT INTO auth_user (full_name, email, email_hash, mobile, mobile_hash,
                                      role, status)
               VALUES (%s, %s, %s, %s, %s, 'data_subject', 'active')
               RETURNING uuid""",
            (
                f"{unique} Principal",
                email,
                hashed("email", email),
                mobile,
                hashed("mobile", mobile),
            ),
        )

        by_email = await audit_lookup.lookup(conn, "data_subject", email.upper())
        by_mobile = await audit_lookup.lookup(conn, "data_subject", mobile)
        by_name = await audit_lookup.lookup(conn, "data_subject", unique)

        assert [h["uuid"] for h in by_email] == [str(row["uuid"])]
        assert [h["uuid"] for h in by_mobile] == [str(row["uuid"])]
        assert by_name == [], "a fragment of a sealed name matches nothing"
        assert all(h["filter"] == "subject" and h["entity_type"] == "auth_user" for h in by_email)

    async def test_staff_by_exact_email_feed_the_actor_filter(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        hits = await audit_lookup.lookup(conn, "staff", "dpo@test.local")
        assert hits and hits[0]["filter"] == "actor"
        assert await audit_lookup.lookup(conn, "staff", "dpo@test") == []

    async def test_records_by_kind(self, conn: Any, seeded: dict[str, Any]) -> None:
        """Every kind the audit filter offers finds its own records.

        The seeded world carries a project, a notice, a processor and a site but
        no data source, so this used to pass only where one already existed -
        which is every developer's database and no clean one. It makes the
        missing row itself rather than hoping for it.
        """
        await conn.execute(
            """INSERT INTO data_source
                 (source_code, name, source_role, exchange_mode, processor_id, status)
               VALUES ('SRC-LOOKUP-1', 'Lookup Rig', 'collection', 'file_import', %s, 'active')""",
            (seeded["processors"]["external"]["processor_id"],),
        )

        for kind, expected_type in (
            ("project", "project"),
            ("notice", "notice"),
            ("processor", "processor"),
            ("data_source", "data_source"),
            ("site", "project_site"),
        ):
            hits = await audit_lookup.lookup(conn, kind, "")
            assert hits, kind
            assert all(h["entity_type"] == expected_type and h["filter"] == "entity" for h in hits)

    async def test_an_unknown_kind_finds_nothing(self, conn: Any) -> None:
        assert await audit_lookup.lookup(conn, "planet", "x") == []

    async def test_the_term_is_matched_literally(self, conn: Any, seeded: dict[str, Any]) -> None:
        assert await audit_lookup.lookup(conn, "project", "%%%zzz") == []


class TestReviewFixes:
    """Fixes from the platform review (2026-12-17)."""

    async def test_the_system_role_reads_the_rows_no_account_did(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        await _write_some(conn, seeded)
        await audit.record(conn, event=Event.AUDIT_VERIFIED, entity_type="audit_log", entity_id=0)
        filters = repo.AuditFilters(actor_role=repo.SYSTEM_ACTOR, event_type="audit.verified")
        items, _, total = await repo.search(conn, _page(), filters)
        assert total >= 1 and all(r["actor_role"] is None for r in items)
        s = await repo.summary(conn, filters)
        assert [c["key"] for c in s["by_actor_role"]] == [repo.SYSTEM_ACTOR]

    async def test_a_periods_end_is_left_out_and_the_trails_to_kept_in(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        await _write_some(conn, seeded)
        row = await fetch_one(conn, "SELECT max(occurred_at) AS at FROM audit_log")
        assert row is not None
        at = row["at"]
        kept = repo.AuditFilters(date_from=at, date_to=at)
        _, _, inclusive = await repo.search(conn, _page(), kept)
        assert inclusive >= 1
        _, _, exclusive = await repo.search(
            conn, _page(), repo.AuditFilters(date_from=at, date_before=at)
        )
        assert exclusive == 0

    async def test_the_days_are_indias_and_end_where_the_period_ends(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        from cmp.domain.analytics.periods import IST

        await _write_some(conn, seeded)
        now = datetime.now(UTC)
        dpo = repo.AuditFilters(actor_uuid=str(seeded["users"]["dpo"]["uuid"]))
        row = await fetch_one(conn, "SELECT now() AS at")
        assert row is not None
        today = row["at"].astimezone(IST).date()
        s = await repo.summary(
            conn,
            replace(dpo, date_from=now - timedelta(days=1), date_before=now + timedelta(hours=1)),
        )
        assert s["by_day"][-1]["day"] == today, "the day is India's, not UTC's"
        # A period that ended later than its last `days`: the days counted
        # are those before its end, not before now.
        later = replace(dpo, date_before=now + timedelta(days=3))
        assert (await repo.summary(conn, later, days=1))["by_day"] == []
        assert (await repo.summary(conn, later, days=5))["by_day"]

    async def test_the_nightly_walk_is_not_held_to_a_requests_limit(
        self, conn: Any, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        import psycopg

        # Stands in for a trail too long to walk within the pool's limit.
        monkeypatch.setattr(
            audit,
            "_VERIFY",
            "SELECT x FROM (SELECT pg_sleep(0.3)::text AS x, %s::int AS f OFFSET 0) s"
            " WHERE x = 'never'",
        )
        monkeypatch.setattr(audit, "_COUNT", "SELECT 0 AS n, NULL::bigint AS last_id")
        await conn.execute("SET LOCAL statement_timeout = 100")
        with pytest.raises(psycopg.errors.QueryCanceled):
            await audit.verify_chain(conn)
        result = await audit.verify_chain(conn, statement_timeout_ms=0)
        assert result["intact"]
        row = await fetch_one(conn, "SELECT current_setting('statement_timeout') AS t")
        assert row is not None and row["t"] == "100ms", "the limit is back after the walk"
