"""Notices and consent: fixes from the platform review (2026-12-17).

- a consent given under v1 can be withdrawn after v2 is published (0079);
- a renewed expired link serves the notice in force, not the one it was minted for;
- a published notice's language approval cannot be rewritten;
- an unknown language or action type is a 422, not a 500;
- New version keeps the Rule 3(b) narrowing, refuses a superseded source;
- the consent record lists what the notice said, overrides included;
- a re-import clears the approval of the other renditions.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest

from cmp.core.errors import Conflict, NoticeImmutable, ValidationFailed
from cmp.core.permissions import Role
from cmp.core.security import new_token, token_fingerprint
from cmp.db.repositories import consent as consent_repo
from cmp.db.repositories import notices as notice_repo
from cmp.db.sql import fetch_one
from cmp.domain.consent import service as consent_service
from cmp.domain.notices import service as notice_service

pytestmark = pytest.mark.integration


async def _link(conn: Any, seeded: dict[str, Any], *, expired: bool = False) -> tuple[str, Any]:
    raw = new_token()
    row = await fetch_one(
        conn,
        """INSERT INTO consent_link (notice_id, site_id, token, expires_at, created_by, status)
           VALUES (%s, %s, %s, now() + %s::interval, %s, %s)
           RETURNING link_id, link_uuid""",
        (
            seeded["notice"]["notice_id"],
            seeded["site"]["site_id"],
            token_fingerprint(raw)[:64],
            "-1 day" if expired else "1 day",
            seeded["users"]["dpo"]["id"],
            "expired" if expired else "active",
        ),
    )
    assert row
    return raw, row


async def _consent(conn: Any, seeded: dict[str, Any], raw: str) -> dict[str, Any]:
    await consent_service.serve_notice(
        conn, token=raw, language_code="english", user_id=seeded["subject"]["id"]
    )
    return await consent_service.capture(
        conn,
        token=raw,
        user_id=seeded["subject"]["id"],
        language_code="english",
        grants={str(seeded["purpose"]["purpose_uuid"]): True},
        action_type="checkbox_click",
        ip_address="127.0.0.1",
    )


async def _source(conn: Any, notice_id: int) -> dict[str, Any]:
    row = await fetch_one(
        conn,
        "SELECT n.*, p.project_uuid FROM notice n JOIN project p USING (project_id)"
        " WHERE notice_id = %s",
        (notice_id,),
    )
    assert row
    return dict(row)


async def _publish_v2(conn: Any, seeded: dict[str, Any]) -> dict[str, Any]:
    dpo = seeded["users"]["dpo"]["id"]
    nv = await notice_service.new_version(
        conn, source=await _source(conn, seeded["notice"]["notice_id"]), actor_id=dpo, role=Role.DPO
    )
    await notice_service.approve_language(
        conn, notice_id=nv["notice_id"], language_code="english", actor_id=dpo
    )
    await conn.execute(
        "UPDATE notice SET applicable_to = 'data_subject' WHERE notice_id = %s", (nv["notice_id"],)
    )
    await notice_service.publish(conn, notice_id=nv["notice_id"], actor_id=dpo)
    return nv


async def test_withdraw_after_a_new_version_is_published(conn: Any, seeded: dict[str, Any]) -> None:
    raw, _ = await _link(conn, seeded)
    given = await _consent(conn, seeded, raw)
    await _publish_v2(conn, seeded)

    out = await consent_service.withdraw(
        conn,
        consent_uuid=str(given["consent_uuid"]),
        user_id=seeded["subject"]["id"],
        purpose_uuids=None,
        withdraw_all=True,
        ip_address=None,
    )
    row = await fetch_one(
        conn,
        "SELECT notice_id, is_withdrawal FROM consent_artefact WHERE consent_uuid = %s",
        (out["consent_uuid"],),
    )
    assert row and row["is_withdrawal"] and row["notice_id"] == seeded["notice"]["notice_id"]


async def test_a_new_artefact_on_a_moved_link_still_needs_its_notice(
    conn: Any, seeded: dict[str, Any]
) -> None:
    """The relaxation is for a continuation only: a fresh capture against the
    old notice through a link that has moved is still refused."""
    raw, link = await _link(conn, seeded)
    await _consent(conn, seeded, raw)
    await _publish_v2(conn, seeded)
    language = await notice_repo.language_row(
        conn, notice_id=seeded["notice"]["notice_id"], language_code="english"
    )
    assert language
    with pytest.raises(Exception, match="different notice"):
        async with conn.transaction():
            await consent_repo.create_artefact(
                conn,
                auth_user_id=seeded["subject"]["id"],
                notice_id=seeded["notice"]["notice_id"],
                notice_language_id=language["notice_language_id"],
                notice_content_hash=language["content_hash"],
                link_id=link["link_id"],
                served_at=datetime.now(UTC),
                affirmative_action_at=datetime.now(UTC),
                action_type="button_press",
                ip_address=None,
                is_withdrawal=False,
                supersedes_consent_id=None,
            )


async def test_a_renewed_link_serves_the_notice_in_force(conn: Any, seeded: dict[str, Any]) -> None:
    raw, link = await _link(conn, seeded, expired=True)
    v2 = await _publish_v2(conn, seeded)
    dpo = seeded["users"]["dpo"]["id"]
    await consent_service.change_link_terms(
        conn,
        str(link["link_uuid"]),
        expires_at=datetime.now(UTC) + timedelta(days=3),
        reason="renew",
        role=Role.DPO,
        actor_id=dpo,
    )
    got = await consent_service.resolve_link(conn, raw)
    assert got["notice_id"] == v2["notice_id"]


async def test_a_published_notice_keeps_its_approvals(conn: Any, seeded: dict[str, Any]) -> None:
    with pytest.raises(NoticeImmutable):
        async with conn.transaction():
            await notice_service.approve_language(
                conn,
                notice_id=seeded["notice"]["notice_id"],
                language_code="english",
                actor_id=seeded["users"]["admin"]["id"],
            )
    with pytest.raises(Exception, match="cannot be edited"):
        async with conn.transaction():
            await conn.execute(
                "UPDATE notice_language SET approved_at = now() + interval '1 hour'"
                " WHERE notice_id = %s",
                (seeded["notice"]["notice_id"],),
            )


async def test_unknown_language_or_action_is_a_422(conn: Any, seeded: dict[str, Any]) -> None:
    raw, _ = await _link(conn, seeded)
    with pytest.raises(ValidationFailed):
        await consent_service.serve_notice(
            conn, token=raw, language_code="klingon", user_id=seeded["subject"]["id"]
        )
    with pytest.raises(ValidationFailed):
        await consent_service.capture(
            conn,
            token=raw,
            user_id=seeded["subject"]["id"],
            language_code="english",
            grants={},
            action_type="telepathy",
            ip_address=None,
        )


async def test_new_version_keeps_the_narrowing_and_refuses_superseded(
    conn: Any, seeded: dict[str, Any]
) -> None:
    notice_id = seeded["notice"]["notice_id"]
    purpose_id = seeded["purpose"]["purpose_id"]
    cats = await fetch_one(
        conn, "SELECT data_categories FROM purpose WHERE purpose_id = %s", (purpose_id,)
    )
    assert cats and cats["data_categories"]
    narrowed = list(cats["data_categories"])[:1]
    await conn.execute(
        "UPDATE purpose SET data_categories = data_categories || ARRAY['email']"
        " WHERE purpose_id = %s",
        (purpose_id,),
    )
    # The freeze trigger guards a published notice's purposes; set the
    # narrowing as it would have been set while v1 was a draft.
    await conn.execute("ALTER TABLE notice_purpose DISABLE TRIGGER trg_notice_purpose_freeze")
    await conn.execute(
        """UPDATE notice_purpose SET data_categories_override = %s, overridden_by = %s,
                  overridden_at = now()
            WHERE notice_id = %s AND purpose_id = %s""",
        (narrowed, seeded["users"]["dpo"]["id"], notice_id, purpose_id),
    )
    await conn.execute("ALTER TABLE notice_purpose ENABLE TRIGGER trg_notice_purpose_freeze")

    v2 = await _publish_v2(conn, seeded)
    copied = await fetch_one(
        conn,
        "SELECT data_categories_override FROM notice_purpose WHERE notice_id = %s"
        " AND purpose_id = %s",
        (v2["notice_id"], purpose_id),
    )
    assert copied and list(copied["data_categories_override"]) == narrowed

    with pytest.raises(Conflict) as refused:
        await notice_service.new_version(
            conn,
            source=await _source(conn, notice_id),
            actor_id=seeded["users"]["dpo"]["id"],
            role=Role.DPO,
        )
    assert refused.value.code == "notice_superseded"


async def test_the_record_lists_what_the_notice_said(conn: Any, seeded: dict[str, Any]) -> None:
    notice_id = seeded["notice"]["notice_id"]
    purpose_id = seeded["purpose"]["purpose_id"]
    cats = await fetch_one(
        conn, "SELECT data_categories FROM purpose WHERE purpose_id = %s", (purpose_id,)
    )
    assert cats
    narrowed = list(cats["data_categories"])[:1]
    await conn.execute(
        "UPDATE purpose SET data_categories = data_categories || ARRAY['email']"
        " WHERE purpose_id = %s",
        (purpose_id,),
    )
    await conn.execute("ALTER TABLE notice_purpose DISABLE TRIGGER trg_notice_purpose_freeze")
    await conn.execute(
        """UPDATE notice_purpose SET data_categories_override = %s, overridden_by = %s,
                  overridden_at = now()
            WHERE notice_id = %s AND purpose_id = %s""",
        (narrowed, seeded["users"]["dpo"]["id"], notice_id, purpose_id),
    )
    await conn.execute("ALTER TABLE notice_purpose ENABLE TRIGGER trg_notice_purpose_freeze")
    raw, _ = await _link(conn, seeded)
    given = await _consent(conn, seeded, raw)
    row = await fetch_one(
        conn,
        "SELECT consent_id FROM consent_artefact WHERE consent_uuid = %s",
        (given["consent_uuid"],),
    )
    assert row
    grants = await consent_repo.grants_of(conn, row["consent_id"])
    assert [list(g["data_categories"]) for g in grants] == [narrowed]


async def test_unapprove_other_languages(conn: Any, seeded: dict[str, Any]) -> None:
    dpo = seeded["users"]["dpo"]["id"]
    nv = await notice_service.new_version(
        conn, source=await _source(conn, seeded["notice"]["notice_id"]), actor_id=dpo, role=Role.DPO
    )
    await notice_service.set_language(
        conn, notice_id=nv["notice_id"], language_code="hindi", rendered_text="हिंदी", actor_id=dpo
    )
    for code in ("english", "hindi"):
        await notice_service.approve_language(
            conn, notice_id=nv["notice_id"], language_code=code, actor_id=dpo
        )
    cleared = await notice_repo.unapprove_languages(
        conn, notice_id=nv["notice_id"], except_language="english"
    )
    assert cleared == 1
    rows = {
        r["language_code"]: r["approved_at"]
        for r in await notice_repo.languages_of(conn, nv["notice_id"])
    }
    assert rows["english"] is not None and rows["hindi"] is None
