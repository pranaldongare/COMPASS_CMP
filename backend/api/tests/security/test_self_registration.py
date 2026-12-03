"""Data-subject self-registration, and the date of birth it captures.

Sign-up is the only endpoint on this platform that creates an account without an
authenticated caller, which makes it the one place two failures are cheap to
introduce and expensive to find.

**Role escalation.** A body that carries a role, on an unauthenticated endpoint,
is how a sign-up form mints a DPO. The service writes the role itself; these
tests assert that a caller cannot influence it.

**Account enumeration.** A consent register's user list is close to "who is in
this study", and a sign-up that answers differently for a known contact is an
oracle for it. The product accepts that cost - the form names the field that
is taken so it can be corrected - and the rate limits are what remain. What
these tests hold is the line that must not move: a taken contact creates no
account, and changes nothing on the account that holds it.

The date of birth is not a profile field here. Section 9 of the DPDP Act treats
a person under eighteen as a child and requires verifiable parental consent, so
`dob` is the input to a statutory test - and `is_minor` being NULL for an unknown
date, rather than False, is the difference between "we do not know" and "we
checked and they are an adult".
"""

from __future__ import annotations

# `redis_conn` is requested by the tests that reach the rate limiter. It is
# function-scoped because a redis-py connection belongs to the event loop it was
# created on, and the limiter fails closed rather than open - so without it these
# tests fail with ServiceUnavailable rather than silently skipping the check.
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest

from cmp.auth.authentication import service as auth_service
from cmp.core.errors import CmpError, ValidationFailed
from cmp.db.redis import K_RATE
from cmp.db.redis import key as rkey
from cmp.db.repositories import users as user_repo
from tests.conftest import office_of, plain

# Deliberately *not* marked `anyio`. Every other module here runs under
# pytest-asyncio's auto mode, and mixing the two plugins in one module had
# pytest-asyncio build `redis_conn` on one event loop while anyio ran the test
# body on another - which redis-py reports as "attached to a different loop"
# from inside the rate limiter, and which failed closed as ServiceUnavailable.


@pytest.fixture(autouse=True)
async def _unthrottled(redis_conn: Any) -> None:
    """Registration is limited per contact per hour, and this file registers the
    same contacts on every run. The limiter is not what is under test here."""
    async for key in redis_conn.scan_iter(match=rkey(K_RATE, "subject_register", "*")):
        await redis_conn.delete(key)


def _years_ago(n: int) -> str:
    today = datetime.now(UTC).date()
    return (today - timedelta(days=365 * n + n // 4)).isoformat()


async def _count(conn: Any) -> int:
    cur = await conn.execute("SELECT count(*) AS n FROM auth_user")
    return int((await cur.fetchone())["n"])


# --------------------------------------------------------------- the happy path


async def test_registration_creates_a_pending_data_subject(
    conn: Any, seeded: dict[str, Any], redis_conn: Any
) -> None:
    await auth_service.register_data_subject(
        conn,
        full_name="Asha Menon",
        email="asha.menon@example.org",
        adult_confirmed=True,
        # Deliberately outside any range the seed uses: `auth_user.mobile` is
        # UNIQUE, and a collision here would look like a registration bug.
        mobile="+915550000042",
    )

    user = await user_repo.by_contact(conn, "asha.menon@example.org")
    assert user is not None
    assert user["role"] == "data_subject"
    # Pending, not active: the account is not usable until the code is verified.
    assert user["status"] == "pending"
    # Her confirmation of being 18 or over is what s.9 reads (0078).
    assert user["is_minor"] is False
    assert user["adult_confirmed_at"] is not None and user["dob"] is None


async def test_without_the_confirmation_nothing_is_kept(
    conn: Any, seeded: dict[str, Any], redis_conn: Any
) -> None:
    """Section 9. Until the guardian route exists there is no lawful way to hold
    a child's account, so sign-up is allowed only with "I confirm I am over 18
    years" (0078) - and the refusal names the box without offering a route that
    does not exist."""
    before = await _count(conn)

    with pytest.raises(ValidationFailed) as raised:
        await auth_service.register_data_subject(
            conn,
            full_name="Unconfirmed Account",
            mobile="+915550000012",
            email="unconfirmed@example.org",
            adult_confirmed=False,
        )

    assert raised.value.code == "adult_confirmation_required"
    assert raised.value.field == "adult_confirmed"
    assert "guardian" not in raised.value.message.lower()
    assert await _count(conn) == before
    assert await user_repo.by_contact(conn, "unconfirmed@example.org") is None


async def test_a_date_of_birth_on_record_decides_before_the_confirmation(conn: Any) -> None:
    """`cmp_person_is_minor` (0078): a date of birth, where held, decides - a
    child's date is a child whatever box was ticked; else the confirmation;
    else unknown, which is not adult."""
    today = datetime.now(UTC).date()
    child_until = (today + timedelta(days=400)).isoformat()
    adult_until = (today - timedelta(days=400)).isoformat()
    cur = await conn.execute(
        """SELECT cmp_person_is_minor(%s::date, now()) AS child_who_ticked,
                  cmp_person_is_minor(%s::date, NULL) AS adult_by_date,
                  cmp_person_is_minor(NULL, now()) AS confirmed,
                  cmp_person_is_minor(NULL, NULL) AS unknown""",
        (child_until, adult_until),
    )
    row = await cur.fetchone()
    assert row["child_who_ticked"] is True
    assert row["adult_by_date"] is False
    assert row["confirmed"] is False
    assert row["unknown"] is None


async def test_someone_who_turns_eighteen_is_no_longer_a_minor(conn: Any) -> None:
    """The boundary, from both sides, computed by the database.

    Written against `cmp_is_minor` directly because the interesting property is
    that the answer changes with the date rather than with the row - a person
    becomes an adult without anything being written. Since 0028 the function
    takes `minor_until` - the birthday plus eighteen years, the one date about
    a birth kept in the clear - so a day short of eighteen is a `minor_until`
    of tomorrow, and a day past is yesterday.
    """
    today = datetime.now(UTC).date()

    cur = await conn.execute(
        "SELECT cmp_is_minor(%s::date) AS a, cmp_is_minor(%s::date) AS b",
        (
            (today + timedelta(days=1)).isoformat(),  # stops being a child tomorrow
            (today - timedelta(days=1)).isoformat(),  # stopped yesterday
        ),
    )
    row = await cur.fetchone()
    assert row["a"] is True, "one day short of eighteen is still a child"
    assert row["b"] is False, "one day past eighteen is not"


async def test_an_unknown_date_of_birth_is_not_an_adult(conn: Any, seeded: dict[str, Any]) -> None:
    """NULL means unknown. Rendering it as False would assert a check nobody ran."""
    existing = await user_repo.by_id(conn, seeded["users"]["dpo"]["id"])

    assert existing["dob"] is None
    assert existing["is_minor"] is None, "unknown must not collapse to False"


# ------------------------------------------------------------------- the guards


async def test_registration_cannot_choose_its_own_role(
    conn: Any, seeded: dict[str, Any], redis_conn: Any
) -> None:
    """The one that matters.

    `register_data_subject` takes no role parameter at all, which is the point -
    there is no field for a caller to influence. Asserted by signature so that
    adding one later fails here rather than in production.
    """
    import inspect

    params = set(inspect.signature(auth_service.register_data_subject).parameters)
    assert "role" not in params
    assert "status" not in params
    assert "person_type" not in params

    await auth_service.register_data_subject(
        conn,
        full_name="Not A DPO",
        mobile="+915550000040",
        email="notadpo@example.org",
        adult_confirmed=True,
    )
    assert (await user_repo.by_contact(conn, "notadpo@example.org"))["role"] == "data_subject"


async def test_registering_a_taken_contact_is_refused_and_names_the_field(
    conn: Any, seeded: dict[str, Any], redis_conn: Any
) -> None:
    """A contact on an active account is refused, on the field that has to change.

    A product decision, taken knowing it makes sign-up an oracle for "is this
    person registered" - see `register_data_subject`. What it must still never
    do is create a second account or touch the existing one.
    """
    from cmp.core.errors import Conflict

    before = await _count(conn)

    with pytest.raises(Conflict) as taken_email:
        await auth_service.register_data_subject(
            conn,
            full_name="Impostor",
            mobile="+915550000033",
            email="dpo@test.local",
            adult_confirmed=True,
        )
    assert taken_email.value.code == "contact_taken"
    assert taken_email.value.field == "email"

    with pytest.raises(Conflict) as taken_mobile:
        await auth_service.register_data_subject(
            conn,
            full_name="Impostor",
            mobile="+915550000001",  # the seeded data subject's
            email="someone.new@example.org",
            adult_confirmed=True,
        )
    assert taken_mobile.value.field == "mobile"

    assert await _count(conn) == before, "no account created for an existing contact"
    # And the existing account is untouched - not renamed, not demoted.
    dpo = await user_repo.by_contact(conn, "dpo@test.local")
    assert dpo["role"] == "dpo"
    assert dpo["full_name"] != "Impostor"


REGISTRATION = "cmp.notifications.send_registration_code"


@pytest.fixture
def queued(monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, tuple[Any, ...]]]:
    """Every task the code under test queues, captured instead of sent."""
    from cmp.tasks import dispatch as dispatch_mod

    kept: list[tuple[str, tuple[Any, ...]]] = []

    def capture(task: Any, *args: Any, **kwargs: Any) -> str:
        kept.append((task.name, args))
        return "queued-in-a-test"

    monkeypatch.setattr(dispatch_mod, "dispatch_optional", capture)
    monkeypatch.setattr(dispatch_mod, "dispatch_required", capture)
    return kept


def _fresh_mobile() -> str:
    """A mobile nobody holds: this file runs on a database other suites commit to."""
    return f"+9194{uuid.uuid4().int % 10**8:08d}"


def _fresh_email(tag: str) -> str:
    return f"{tag}.{uuid.uuid4().hex[:10]}@example.org"


async def _account(conn: Any, *, role: str, status: str) -> dict[str, Any]:
    """An account with an email and a mobile of its own, in `role` and `status`."""
    return dict(
        await user_repo.create(
            conn,
            full_name="Already Here",
            email=_fresh_email(role),
            mobile=_fresh_mobile(),
            role=role,
            person_type="external" if role == "data_subject" else "employee",
            status=status,
            office=office_of(role),
        )
    )


async def test_a_missing_confirmation_is_one_answer_whoever_holds_the_contact(
    conn: Any, redis_conn: Any, queued: list[tuple[str, tuple[Any, ...]]]
) -> None:
    """The age was once checked only after the lookup had found nobody, so it
    sorted every contact: 422 for one nobody holds, 409 for an account, and 202
    - the codes sent again - for a sign-up never finished. It is checked before
    the lookup, and is the one 422 for all three (0078: the confirmation of
    being 18 or over, in place of the date of birth)."""
    unfinished = await _account(conn, role="data_subject", status="pending")
    active = await _account(conn, role="data_subject", status="active")

    async def outcome(mobile: str, email: str | None = None) -> tuple[str, ...]:
        try:
            await auth_service.register_data_subject(
                conn, full_name="Young Person", mobile=mobile, email=email, adult_confirmed=False
            )
        except CmpError as refused:
            return (type(refused).__name__, refused.code, refused.message, str(refused.field))
        return ("accepted",)

    new = await outcome(_fresh_mobile())
    assert new[:2] == ("ValidationFailed", "adult_confirmation_required")
    assert new[3] == "adult_confirmed"
    for person in (unfinished, active):
        assert await outcome(plain(person["mobile"])) == new
        assert await outcome(_fresh_mobile(), plain(person["email"])) == new
    assert queued == [], "no confirmation sends nothing, to anybody"
    still = await user_repo.by_id(conn, unfinished["id"])
    assert still is not None and still["status"] == "pending"


async def test_only_a_data_principal_s_unfinished_sign_up_is_sent_its_codes_again(
    conn: Any, redis_conn: Any, queued: list[tuple[str, tuple[Any, ...]]]
) -> None:
    """Any pending account counted as a sign-up never finished, so a stranger
    could have sign-up codes sent to a member of staff who had not yet set a
    password, or to a breach holder's login - codes that could never finish
    anything, to people who never asked. Those are accounts, and are refused
    as any account is, naming the field; nothing is sent. A data principal's
    unfinished sign-up still gets its codes again."""
    from cmp.core.errors import Conflict

    for role in ("dco", "breach_holder"):
        held = await _account(conn, role=role, status="pending")
        before = await _count(conn)
        for field, mobile, email in (
            ("mobile", plain(held["mobile"]), None),
            ("email", _fresh_mobile(), plain(held["email"])),
        ):
            with pytest.raises(Conflict) as taken:
                await auth_service.register_data_subject(
                    conn, full_name="X Y", mobile=mobile, email=email, adult_confirmed=True
                )
            assert (taken.value.code, taken.value.field) == ("contact_taken", field), role
        assert await _count(conn) == before, "no account made beside it"
        still = await user_repo.by_id(conn, held["id"])
        assert still is not None and (still["role"], still["status"]) == (role, "pending")
    assert queued == [], "no code to a pending account that is not a sign-up"

    unfinished = await _account(conn, role="data_subject", status="pending")
    await auth_service.register_data_subject(
        conn, full_name="X Y", mobile=plain(unfinished["mobile"]), adult_confirmed=True
    )
    sent = sorted((str(args[0]), plain(args[1])) for name, args in queued if name == REGISTRATION)
    assert sent == sorted(
        (str(unfinished["uuid"]), plain(unfinished[medium])) for medium in ("mobile", "email")
    )


async def test_an_implausible_date_is_refused_by_the_database(
    conn: Any, seeded: dict[str, Any]
) -> None:
    """The API rejects these first; this asserts the floor underneath it.

    A validator can be bypassed by a future caller that does not use the schema.
    The CHECK cannot.
    """
    import psycopg

    with pytest.raises(psycopg.errors.CheckViolation):
        await user_repo.create(
            conn,
            full_name="Time Traveller",
            email="future@example.org",
            role="data_subject",
            dob=(datetime.now(UTC).date() + timedelta(days=1)).isoformat(),
        )


async def test_a_date_of_birth_can_be_corrected_later(conn: Any, seeded: dict[str, Any]) -> None:
    """Accounts made through a consent link were never asked, so it must be
    fillable afterwards - otherwise the section 9 test has no input for exactly
    the people the platform registered itself."""
    subject_id = seeded["subject"]["id"]
    assert (await user_repo.by_id(conn, subject_id))["dob"] is None

    updated = await user_repo.update_profile(conn, subject_id, dob=_years_ago(15))

    assert plain(updated["dob"]) == _years_ago(15)
    assert updated["is_minor"] is True


async def test_omitting_the_date_on_a_profile_update_leaves_it_alone(
    conn: Any, seeded: dict[str, Any]
) -> None:
    """COALESCE semantics: a partial update must not blank a field it did not
    mention, least of all this one."""
    subject_id = seeded["subject"]["id"]
    await user_repo.update_profile(conn, subject_id, dob=_years_ago(20))

    after = await user_repo.update_profile(conn, subject_id, full_name="Renamed Only")

    assert plain(after["full_name"]) == "Renamed Only"
    assert after["dob"] is not None, "an unmentioned date of birth must survive"


async def test_a_mobile_only_principal_survives_the_response_models(
    conn: Any, seeded: dict[str, Any], redis_conn: Any
) -> None:
    """Since 0015 the mobile is what she must have and the email is optional,
    but the response models still said `email: str`. Her first "who am I"
    after signing in was a 500, which the console read as sign-in failing;
    the administrator's register would have broken the same way once she
    existed. The models are validated here against a row with no email."""
    from datetime import UTC, datetime, timedelta

    from cmp.api.routers.v1.auth import MeResponse
    from cmp.api.routers.v1.me import MeProfile
    from cmp.api.routers.v1.users import UserOut

    await auth_service.register_data_subject(
        conn, full_name="Mobile Only", mobile="+915550000099", email=None, adult_confirmed=True
    )
    user = await user_repo.by_contact(conn, "+915550000099")
    assert user is not None and user["email"] is None

    row = dict(user)
    assert UserOut.model_validate(row).email is None
    assert MeProfile.model_validate(row).email is None
    me = MeResponse.model_validate(
        {
            **row,
            # What the session acts as and what the row says; the same for her.
            "account_role": row["role"],
            "mfa_verified": True,
            "session_expires_at": datetime.now(UTC) + timedelta(hours=8),
            "nav": ["consents", "requests", "notifications", "profile"],
        }
    )
    assert me.email is None and me.role == "data_subject"
