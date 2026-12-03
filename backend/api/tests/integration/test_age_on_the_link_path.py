"""A consent link's registration asks the person to confirm they are 18 or
over, like sign-up does (0078, 2026-12-03; until then a date of birth).

`POST /c/{token}/register` once created every account without an age, which is
why many accounts on the register have none. A path that creates an account is
a path that has to ask.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest

from cmp.core.errors import ValidationFailed
from cmp.core.security import new_token, token_fingerprint
from cmp.db.repositories import users as user_repo
from cmp.domain.consent import service as consent_service

pytestmark = pytest.mark.integration


def _years_ago(n: int) -> str:
    today = datetime.now(UTC).date()
    return (today - timedelta(days=365 * n + n // 4)).isoformat()


async def _link(conn: Any, seeded: dict[str, Any]) -> str:
    raw = new_token()
    await conn.execute(
        """INSERT INTO consent_link (notice_id, site_id, token, expires_at, created_by)
           VALUES (%s, %s, %s, now() + interval '1 day', %s)""",
        (
            seeded["notice"]["notice_id"],
            seeded["site"]["site_id"],
            token_fingerprint(raw)[:64],
            seeded["users"]["dco"]["id"],
        ),
    )
    return raw


async def _uses(conn: Any, token: str) -> int:
    row = await (
        await conn.execute(
            "SELECT use_count FROM consent_link WHERE token = %s",
            (token_fingerprint(token)[:64],),
        )
    ).fetchone()
    return int(row["use_count"])


async def test_a_new_account_through_a_link_carries_the_confirmation(
    conn: Any, seeded: dict[str, Any]
) -> None:
    token = await _link(conn, seeded)
    result = await consent_service.register_subject(
        conn,
        token=token,
        full_name="Ravi Link",
        mobile="+915550000071",
        email=None,
        adult_confirmed=True,
    )

    assert result["created"] is True
    user = await user_repo.by_contact(conn, "+915550000071")
    assert user["is_minor"] is False
    assert user["adult_confirmed_at"] is not None
    row = await (
        await conn.execute("SELECT dob, minor_until FROM auth_user WHERE id = %s", (user["id"],))
    ).fetchone()
    assert row["dob"] is None and row["minor_until"] is None, "no date of birth is asked"
    trail = await (
        await conn.execute(
            "SELECT detail_json FROM audit_log WHERE event_type = 'user.adult_confirmed' "
            "AND entity_id = %s",
            (user["id"],),
        )
    ).fetchone()
    assert trail is not None and trail["detail_json"]["where"] == "consent_link"


async def test_without_the_confirmation_nothing_is_created_and_no_use_is_spent(
    conn: Any, seeded: dict[str, Any]
) -> None:
    token = await _link(conn, seeded)
    used = await _uses(conn, token)

    with pytest.raises(ValidationFailed) as raised:
        await consent_service.register_subject(
            conn,
            token=token,
            full_name="Unconfirmed Link",
            mobile="+915550000072",
            email=None,
            adult_confirmed=False,
        )

    assert raised.value.code == "adult_confirmation_required"
    assert raised.value.field == "adult_confirmed"
    assert await user_repo.by_contact(conn, "+915550000072") is None
    assert await _uses(conn, token) == used, "a refused registration spends no use"


async def test_an_existing_account_is_not_rewritten_by_an_unauthenticated_caller(
    conn: Any, seeded: dict[str, Any]
) -> None:
    """Knowing somebody's number is not being them. The confirmation given here
    is not written to an account that already exists; she is asked once signed in."""
    token = await _link(conn, seeded)
    result = await consent_service.register_subject(
        conn,
        token=token,
        full_name="Test Subject",
        mobile="+915550000001",  # the seeded subject
        email=None,
        adult_confirmed=True,
    )

    assert result["created"] is False
    row = await (
        await conn.execute(
            "SELECT dob, minor_until FROM auth_user WHERE id = %s", (seeded["subject"]["id"],)
        )
    ).fetchone()
    assert row["dob"] is None
