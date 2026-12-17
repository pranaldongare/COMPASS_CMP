"""Accounts and sign-in: fixes from the platform review (2026-12-17).

* **Cover outlived the role it was arranged in.** Cover is same-role only, but
  `cmp_delegators_of` reads the arrangement, not the roles: a DCO delegate
  made an RCO kept writing the DCO's projects, and a delegator whose staff
  access ended kept a colleague reading rows nobody was accountable for. A
  role change, an ended staff access and a deactivation now end every
  arrangement the account is party to, each one audited.
* **Changing a password signed its own session out**, though the answer
  says "other sessions have been signed out".
* **The second factor's guesses reset on every password sign-in**: a fresh
  code came with a fresh budget, so anyone holding the password could sign
  in, guess, and sign in again without end. Wrong codes now count against
  the account's lockout, which a correct password does not clear.
"""

from __future__ import annotations

from typing import Any

import pytest

from cmp.auth.authentication import service as auth_service
from cmp.auth.rate_limit import service as ratelimit
from cmp.auth.sessions import service as sessions
from cmp.core.config import settings
from cmp.core.context import RequestContext, use_context
from cmp.core.errors import BadRequest, RateLimited
from cmp.core.security import new_token
from cmp.db.repositories import projects as project_repo
from cmp.db.sql import fetch_all, fetch_one
from cmp.domain.delegations import service as delegations
from cmp.domain.users import service as users
from tests.conftest import hashed

pytestmark = pytest.mark.integration

PASSWORD = "TestPassw0rd!123"


@pytest.fixture
def queued(monkeypatch: pytest.MonkeyPatch) -> list[Any]:
    from cmp.tasks import dispatch as dispatch_mod

    sent: list[Any] = []

    def capture(task: Any, *args: Any, **kwargs: Any) -> str:
        sent.append((task.name, args))
        return "queued-in-a-test"

    monkeypatch.setattr(dispatch_mod, "dispatch_required", capture)
    monkeypatch.setattr(dispatch_mod, "dispatch_optional", capture)
    return sent


async def _second_dco(conn: Any) -> dict[str, Any]:
    email = f"cover-{new_token(4).lower()}@test.local"
    row = await fetch_one(
        conn,
        """INSERT INTO auth_user (full_name, email, email_hash, role, status, office_id)
           VALUES ('Second DCO', %s, %s, 'dco', 'active',
                   (SELECT office_id FROM office WHERE office_code = 'rnd'))
           RETURNING id, uuid""",
        (email, hashed("email", email)),
    )
    assert row is not None
    return dict(row)


async def _cover(conn: Any, seeded: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    delegator = seeded["users"]["dco"]
    delegate = await _second_dco(conn)
    await delegations.grant(
        conn,
        delegator_uuid=str(delegator["uuid"]),
        delegate_uuid=str(delegate["uuid"]),
        reason=None,
        starts_at=None,
        ends_at=None,
        actor_id=int(delegator["id"]),
        actor_role="dco",
    )
    return delegator, delegate


async def _live(conn: Any, user_id: int) -> list[Any]:
    return await fetch_all(
        conn,
        """SELECT delegation_id FROM delegation
            WHERE (delegator_user_id = %s OR delegate_user_id = %s) AND revoked_at IS NULL""",
        (user_id, user_id),
    )


async def _revocations(conn: Any, user_id: int) -> list[Any]:
    return await fetch_all(
        conn,
        """SELECT detail_json FROM audit_log
            WHERE event_type = 'delegation.revoked' AND subject_user_id = %s""",
        (user_id,),
    )


class TestCoverEndsWithTheRole:
    async def test_a_delegate_made_an_rco_loses_the_cover(
        self, conn: Any, seeded: dict[str, Any], request_context: Any, queued: list[Any]
    ) -> None:
        _, delegate = await _cover(conn, seeded)
        admin = seeded["users"]["admin"]
        await users.change_role(
            conn, str(delegate["uuid"]), role="rco", reason=None, actor_id=int(admin["id"])
        )
        assert await _live(conn, int(delegate["id"])) == []
        [revoked] = await _revocations(conn, int(delegate["id"]))
        assert "role changed" in str(revoked["detail_json"])
        pred, params = project_repo._role_scope("rco", int(delegate["id"]), write=True)
        rows = await fetch_all(conn, f"SELECT p.project_id FROM project p WHERE {pred}", params)
        assert all(r["project_id"] != seeded["project"]["project_id"] for r in rows)

    async def test_a_delegator_whose_staff_access_ends_takes_the_cover_with_them(
        self, conn: Any, seeded: dict[str, Any], request_context: Any, queued: list[Any]
    ) -> None:
        delegator, delegate = await _cover(conn, seeded)
        admin = seeded["users"]["admin"]
        await users.deactivate(conn, str(delegator["uuid"]), actor_id=int(admin["id"]))
        assert await _live(conn, int(delegator["id"])) == []
        [revoked] = await _revocations(conn, int(delegate["id"]))
        assert "staff access ended" in str(revoked["detail_json"])

    async def test_cover_between_others_is_left_alone(
        self, conn: Any, seeded: dict[str, Any], request_context: Any, queued: list[Any]
    ) -> None:
        _, delegate = await _cover(conn, seeded)
        bystander = await _second_dco(conn)
        admin = seeded["users"]["admin"]
        await users.change_role(
            conn, str(bystander["uuid"]), role="rco", reason=None, actor_id=int(admin["id"])
        )
        assert len(await _live(conn, int(delegate["id"]))) == 1


async def test_a_password_change_keeps_the_session_that_made_it(
    conn: Any, seeded: dict[str, Any], request_context: Any, queued: list[Any]
) -> None:
    dpo = seeded["users"]["dpo"]

    async def session() -> tuple[str, Any]:
        return await sessions.create(
            user_id=dpo["id"],
            user_uuid=str(dpo["uuid"]),
            role="dpo",
            ip_address=None,
            user_agent=None,
            mfa_verified=True,
            office="rnd",
        )

    here, current = await session()
    elsewhere, _ = await session()
    await auth_service.change_password(
        conn,
        user_id=dpo["id"],
        current_password=PASSWORD,
        new_password="AnotherPassw0rd!456",
        current_sid=current.sid,
    )
    assert await sessions.load(here) is not None, "the session that changed it stays"
    assert await sessions.load(elsewhere) is None, "every other one ends"
    assert [s.sid for s in await sessions.list_for_user(int(dpo["id"]))] == [current.sid]
    await sessions.revoke_all(int(dpo["id"]))


async def test_second_factor_guesses_outlive_a_fresh_sign_in(
    conn: Any, seeded: dict[str, Any], queued: list[Any]
) -> None:
    dpo = seeded["users"]["dpo"]
    account = ratelimit.account_key(str(dpo["uuid"]))
    await ratelimit.clear_login_failures(account)
    await ratelimit.clear_mfa_failures(account)
    try:
        with use_context(RequestContext(request_id="t", ip_address=f"10.8.{new_token(1)}.1")):
            guesses = 0
            while guesses < settings.login_max_attempts:
                # Each sign-in issues a fresh code with a fresh budget of its own.
                signed = await auth_service.authenticate(
                    conn,
                    login="dpo@test.local",
                    password=PASSWORD,
                    ip_address=None,
                    user_agent=None,
                )
                assert signed["mfa_required"]
                for _ in range(2):
                    guesses += 1
                    expected = RateLimited if guesses >= settings.login_max_attempts else BadRequest
                    with pytest.raises(expected):
                        await auth_service.verify_mfa(
                            conn, user_uuid=str(dpo["uuid"]), code="000000", token=signed["token"]
                        )
                    if guesses >= settings.login_max_attempts:
                        break
            # Locked: the password is refused, and so is any further code.
            with pytest.raises(RateLimited):
                await auth_service.authenticate(
                    conn,
                    login="dpo@test.local",
                    password=PASSWORD,
                    ip_address=None,
                    user_agent=None,
                )
            with pytest.raises(RateLimited):
                await auth_service.verify_mfa(
                    conn, user_uuid=str(dpo["uuid"]), code="000000", token="whatever"
                )
            locked = await fetch_one(
                conn,
                """SELECT detail_json FROM audit_log
                    WHERE event_type = 'auth.login_locked_out' AND subject_user_id = %s
                    ORDER BY log_id DESC LIMIT 1""",
                (dpo["id"],),
            )
            assert locked is not None and "mfa" in str(locked["detail_json"])
    finally:
        await ratelimit.clear_login_failures(account)
        await ratelimit.clear_mfa_failures(account)
