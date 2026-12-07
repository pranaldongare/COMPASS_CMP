"""A member of staff on the portal is a data principal like anybody else
(2026-12-07).

Three things that read otherwise until now:

- a request she made on the public form with her own address was joined to no
  account, because only a data principal's account was matched - so it, and
  its refusal, never reached her "My requests";
- one made that way before the fix is joined to her account when she next
  signs in with a code to that address;
- the history she reads names nobody's office role, carries none of the
  office's working in its detail, and says nothing of DataVault.
"""

from __future__ import annotations

from typing import Any

import pytest

from cmp.core.permissions import Role
from cmp.db.repositories import audit as audit_repo
from cmp.db.repositories import rights as repo
from cmp.domain.rights import service
from tests.integration.test_rights_flows import _unthrottle

pytestmark = pytest.mark.integration

STAFF_EMAIL = "dco@test.local"


async def test_her_public_form_request_is_hers_and_so_is_its_refusal(
    conn: Any, seeded: dict[str, Any], redis_conn: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(service, "_dispatch", lambda *a: None)
    await _unthrottle(redis_conn, STAFF_EMAIL)
    staff = int(seeded["users"]["dco"]["id"])

    result = await service.submit_public(
        conn,
        request_type="access",
        contact=STAFF_EMAIL,
        name="Test dco",
        request_text="What do you hold about me?",
        ip_address="127.0.0.1",
    )
    row = await repo.by_reference(conn, result["reference"])
    assert row is not None and row["subject_user_id"] == staff

    row = await service.refuse(
        conn,
        row,
        reason="Not a request we can act on.",
        role=Role.DPO,
        actor_id=int(seeded["users"]["dpo"]["id"]),
    )
    mine = {r["reference"]: r for r in await repo.for_subject(conn, staff)}
    assert mine[row["reference"]]["outcome"] == "refused"
    assert mine[row["reference"]]["refusal_reason"]


async def test_a_request_made_before_is_joined_at_her_next_sign_in(
    conn: Any, seeded: dict[str, Any]
) -> None:
    staff = int(seeded["users"]["dco"]["id"])
    row = await service.create(
        conn,
        request_type="access",
        channel="public_form",
        request_text="Made before the fix",
        submitted_contact=STAFF_EMAIL,
        submitted_name="Test dco",
        subject_user_id=None,
    )
    assert row["reference"] not in {r["reference"] for r in await repo.for_subject(conn, staff)}

    assert await service.adopt_for_account(conn, user_id=staff, contact="DCO@test.local ") == 1
    assert row["reference"] in {r["reference"] for r in await repo.for_subject(conn, staff)}
    trail = await audit_repo.for_reference(conn, row["reference"])
    assert "rights.account_linked" in {t["event_type"] for t in trail}

    # Once only; somebody else's address joins nothing.
    assert await service.adopt_for_account(conn, user_id=staff, contact=STAFF_EMAIL) == 0
    assert await service.adopt_for_account(conn, user_id=staff, contact="x@example.org") == 0


def test_her_view_of_the_history() -> None:
    rows: list[dict[str, Any]] = [
        {
            "event_type": "rights.status_changed",
            "actor_role": "dpo",
            "actor_name": "Kavitha Raman",
            "detail": {
                "reference": "RR-1",
                "office": "dpo",
                "ip": "10.0.0.1",
                "request_id": "abc",
                "cause": "The ticket for Acme archive was sent back",
                "datavault_assets": 3,
                "holders": ["Acme"],
                "from": "in_progress",
                "to": "collating",
            },
        },
        {"event_type": "datavault.consent_change_queued", "actor_role": None, "detail": {}},
        {"event_type": "datavault.checked", "actor_role": "dpo", "detail": {}},
    ]
    [seen] = audit_repo.for_subject_reader(rows)
    assert seen["actor_role"] is None
    assert seen["actor_name"] == "Kavitha Raman"
    assert seen["detail"] == {"reference": "RR-1", "from": "in_progress", "to": "collating"}
    # The trail itself is untouched.
    assert rows[0]["actor_role"] == "dpo"
