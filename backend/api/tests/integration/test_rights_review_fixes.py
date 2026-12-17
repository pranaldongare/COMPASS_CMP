"""Rights requests: the gaps the platform review found (2026-12-17).

* A retained item is not erased on the strength of the holder's "kept until
  the floor" answer: the holder's copy counts only for an answer given after
  the floor passed.
* A request does not move on to collating, or close as complete, while a
  confirmed holder has not been sent its ticket.
* A request whose work has started cannot change kind - that would skip the
  erasure-or-withdrawal question, or the independent reviewer.
* The response quotes what each holder wrote back in the clear, never sealed.
* No erasure ticket goes out while a legal hold covers her or an asset in scope.
* A return the office has not accepted holds the request open and is not
  reported to her as an answer.
* A note given when classifying is not copied into the trail she reads.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest

from cmp.core.errors import Conflict, TransitionNotPermitted, ValidationFailed
from cmp.core.permissions import Role
from cmp.domain.rights import execution, package, service
from cmp.infrastructure.dkms.fields import PREFIX
from tests.integration.test_rights_flows import (
    _asset_with_her,
    _consent,
    _export_with_her,
    _portal_request,
    _started,
)

pytestmark = pytest.mark.integration

DPO = Role.DPO


@pytest.fixture
def mails(monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, tuple[Any, ...]]]:
    sent: list[tuple[str, tuple[Any, ...]]] = []
    monkeypatch.setattr(service, "_dispatch", lambda name, *a: sent.append((name, a)))
    return sent


async def _erasure_started(conn: Any, seeded: dict[str, Any], ref: str) -> dict[str, Any]:
    dpo = seeded["users"]["dpo"]["id"]
    consent = await _consent(conn, seeded)
    await _asset_with_her(conn, seeded, consent["consent_id"], bystanders=0, ref=ref)
    row = await _portal_request(conn, seeded, "erasure")
    row = await service.classify(
        conn, row, request_type="erasure", note=None, role=DPO, actor_id=dpo
    )
    row = await service.confirm_intent(conn, row, role=DPO, actor_id=dpo)
    return await service.transition(
        conn, row, to="in_progress", reason=None, role=DPO, actor_id=dpo
    )


async def _confirmed_holder(conn: Any, row: dict[str, Any], dpo: int) -> dict[str, Any]:
    holders = await service.repo.holders_of(conn, int(row["request_id"]))
    if not holders:
        holders = await service.derive_holders(conn, row, role=DPO, actor_id=dpo)
    return await service.confirm_holder(
        conn,
        row,
        holder_uuid=str(holders[0]["holder_uuid"]),
        responder_name="Lab manager",
        responder_contact="lab@example.org",
        role=DPO,
        actor_id=dpo,
    )


async def _access_with_return(
    conn: Any, seeded: dict[str, Any], summary: str
) -> tuple[dict[str, Any], dict[str, Any]]:
    dpo = seeded["users"]["dpo"]["id"]
    consent = await _consent(conn, seeded)
    await _export_with_her(conn, seeded, consent["consent_id"])
    row = await _started(conn, seeded, await _portal_request(conn, seeded, "access"))
    holder = await _confirmed_holder(conn, row, dpo)
    await service.issue_tickets(conn, row, instruction=None, due_at=None, role=DPO, actor_id=dpo)
    row = await service.reload(conn, row)
    await service.return_ticket(
        conn,
        row,
        holder_uuid=str(holder["holder_uuid"]),
        summary=summary,
        outcome="done",
        evidence_ref=None,
        evidence_hash=None,
        role=DPO,
        actor_id=dpo,
    )
    return await service.reload(conn, row), holder


# ------------------------------------------------------- 1. a retained item
async def test_a_retained_item_waits_for_an_erasure_answer_given_after_its_floor(
    conn: Any, seeded: dict[str, Any], mails: list[Any]
) -> None:
    dpo = seeded["users"]["dpo"]["id"]
    row = await _erasure_started(conn, seeded, "FL1")
    holder = await _confirmed_holder(conn, row, dpo)
    [item] = await service.derive_scope(conn, row, role=DPO, actor_id=dpo)
    floor = datetime.now(UTC).date() + timedelta(days=200)
    await service.decide_item(
        conn,
        row,
        item_uuid=str(item["item_uuid"]),
        decision="retain",
        basis="A legal obligation to keep it",
        retain_until=floor,
        holder_uuid=None,
        role=DPO,
        actor_id=dpo,
    )
    row = await service.reload(conn, row)
    await service.issue_tickets(conn, row, instruction=None, due_at=None, role=DPO, actor_id=dpo)
    row = await service.reload(conn, row)
    await service.return_ticket(
        conn,
        row,
        holder_uuid=str(holder["holder_uuid"]),
        summary="Kept until the floor, as asked",
        outcome="done",
        evidence_ref=None,
        evidence_hash=None,
        role=DPO,
        actor_id=dpo,
    )
    row = await service.reload(conn, row)
    row = await service.respond(
        conn, row, outcome="partial", response_text="Kept for now.", role=DPO, actor_id=dpo
    )
    # The answer came back well before the floor; then the floor passes.
    await conn.execute(
        """UPDATE rights_request_holder
              SET returned_at = now() - interval '3 days', accepted_at = now() - interval '3 days'
            WHERE holder_uuid = %s""",
        (str(holder["holder_uuid"]),),
    )
    await conn.execute(
        "UPDATE rights_request_item SET retain_until = current_date - 1 WHERE item_uuid = %s",
        (str(item["item_uuid"]),),
    )

    applied = await service.apply_item(
        conn, row, item_uuid=str(item["item_uuid"]), role=DPO, actor_id=None
    )
    assert applied["executed_at"] is None, "kept-until is not an erasure"
    assert applied["disposition"] == "quarantined"
    latest = await service.repo.latest_executions(conn, int(applied["item_id"]))
    assert latest["holder_copy"]["status"] == "waiting"
    assert latest["holder_copy"]["detail"]["reason"] == "erase_not_asked"

    # An answer given after the floor passed is the holder's word it is gone.
    await conn.execute(
        """UPDATE rights_request_item SET floor_passed_at = now() - interval '1 hour'
            WHERE item_uuid = %s""",
        (str(item["item_uuid"]),),
    )
    await conn.execute(
        "UPDATE rights_request_holder SET returned_at = now(), accepted_at = now() "
        "WHERE holder_uuid = %s",
        (str(holder["holder_uuid"]),),
    )
    fresh = await service.repo.item_by_uuid(conn, int(row["request_id"]), str(item["item_uuid"]))
    assert fresh is not None
    done = await service.erasure.execute(conn, row, fresh, actor_id=None)
    assert done["executed_at"] is not None


# ------------------------------------------------- 2. a holder not yet sent
async def test_a_confirmed_holder_not_yet_sent_keeps_the_request_waiting(
    conn: Any, seeded: dict[str, Any], mails: list[Any]
) -> None:
    dpo = seeded["users"]["dpo"]["id"]
    consent = await _consent(conn, seeded)
    await _export_with_her(conn, seeded, consent["consent_id"])
    row = await _started(conn, seeded, await _portal_request(conn, seeded, "access"))
    holder = await _confirmed_holder(conn, row, dpo)
    await service.issue_tickets(conn, row, instruction=None, due_at=None, role=DPO, actor_id=dpo)
    row = await service.reload(conn, row)
    await service.add_holder(
        conn,
        row,
        label="Second Vendor",
        processor_uuid=None,
        responder_name="X",
        responder_contact="x@example.org",
        role=DPO,
        actor_id=dpo,
    )
    row = await service.reload(conn, row)
    assert int(row["holders_unsent"]) == 1
    await service.return_ticket(
        conn,
        row,
        holder_uuid=str(holder["holder_uuid"]),
        summary="Done",
        outcome="done",
        evidence_ref=None,
        evidence_hash=None,
        role=DPO,
        actor_id=dpo,
    )
    row = await service.reload(conn, row)
    assert row["status"] == "awaiting_holders", "the second holder is still to be asked"
    with pytest.raises(TransitionNotPermitted):
        await service.respond(
            conn, row, outcome="complete", response_text="ok", role=DPO, actor_id=dpo
        )
    holders = await service.repo.holders_of(conn, int(row["request_id"]))
    reason = execution.unreturned_reason(holders)
    assert reason is not None and "Second Vendor" in reason


# ------------------------------------------------------ 3. a settled kind
async def test_a_started_request_cannot_be_turned_into_an_erasure(
    conn: Any, seeded: dict[str, Any], mails: list[Any]
) -> None:
    dpo = seeded["users"]["dpo"]["id"]
    consent = await _consent(conn, seeded)
    await _asset_with_her(conn, seeded, consent["consent_id"], bystanders=0, ref="RC1")
    row = await _started(conn, seeded, await _portal_request(conn, seeded, "access"))
    with pytest.raises(Conflict) as refused:
        await service.classify(conn, row, request_type="erasure", note=None, role=DPO, actor_id=dpo)
    assert refused.value.code == "classification_settled"
    row = await service.reload(conn, row)
    assert row["request_type"] == "access" and row["intent_confirmed_at"] is None
    # Confirming it as what it is stays possible.
    again = await service.classify(
        conn, row, request_type="access", note=None, role=DPO, actor_id=dpo
    )
    assert again["request_type"] == "access"


# --------------------------------------------- 4. the holder's words, opened
async def test_the_response_quotes_what_the_holder_wrote_in_the_clear(
    conn: Any, seeded: dict[str, Any], mails: list[Any]
) -> None:
    dpo = seeded["users"]["dpo"]["id"]
    row, _ = await _access_with_return(conn, seeded, "Two video files")
    stored = await (
        await conn.execute(
            "SELECT return_summary FROM rights_request_holder WHERE request_id = %s",
            (row["request_id"],),
        )
    ).fetchone()
    assert str(stored["return_summary"]).startswith(PREFIX), "sealed at rest"
    row = await service.respond(
        conn, row, outcome="complete", response_text="ok", role=DPO, actor_id=dpo
    )
    payload, _, _ = await service.download(conn, row, actor_id=None, as_subject=False)
    built = json.loads(payload)
    assert built["holders"][0]["return_summary"] == "Two video files"
    [mail] = [a for n, a in mails if n == "send_rights_response"]
    assert "Two video files" in mail[4] and PREFIX not in mail[4]


# ------------------------------------------------------------ 5. a hold
async def test_no_erasure_ticket_goes_out_under_a_legal_hold(
    conn: Any, seeded: dict[str, Any], mails: list[Any]
) -> None:
    dpo = seeded["users"]["dpo"]["id"]
    row = await _erasure_started(conn, seeded, "LH1")
    holder = await _confirmed_holder(conn, row, dpo)
    hold = await (
        await conn.execute(
            """INSERT INTO legal_hold (subject_user_id, reason, placed_by, office_id)
               VALUES (%s, 'Litigation', %s,
                       (SELECT office_id FROM office WHERE office_code = 'rnd'))
               RETURNING hold_id""",
            (row["subject_user_id"], dpo),
        )
    ).fetchone()
    with pytest.raises(Conflict) as refused:
        await service.issue_tickets(
            conn, row, instruction=None, due_at=None, role=DPO, actor_id=dpo
        )
    assert refused.value.code == "legal_hold"
    fresh = await service.repo.holder_by_uuid(
        conn, int(row["request_id"]), str(holder["holder_uuid"])
    )
    assert fresh is not None and fresh["ticket_status"] == "pending"

    # A hold on an asset in scope stops it the same way.
    await conn.execute(
        "UPDATE legal_hold SET released_at = now(), released_by = %s WHERE hold_id = %s",
        (dpo, hold["hold_id"]),
    )
    [item] = await service.derive_scope(conn, row, role=DPO, actor_id=dpo)
    await conn.execute(
        """INSERT INTO legal_hold (asset_id, reason, placed_by, office_id)
           VALUES ((SELECT ac.asset_id FROM rights_request_item i
                     JOIN asset_consent ac ON ac.asset_consent_id = i.asset_consent_id
                    WHERE i.item_uuid = %s), 'Audit', %s,
                   (SELECT office_id FROM office WHERE office_code = 'rnd'))""",
        (str(item["item_uuid"]), dpo),
    )
    with pytest.raises(Conflict) as refused:
        await service.issue_tickets(
            conn, row, instruction=None, due_at=None, role=DPO, actor_id=dpo
        )
    assert refused.value.code == "legal_hold"


# ------------------------------------------------- 6. an answer to review
async def test_a_return_not_yet_accepted_holds_the_close_and_is_not_reported(
    conn: Any, seeded: dict[str, Any], mails: list[Any]
) -> None:
    dpo = seeded["users"]["dpo"]["id"]
    row, holder = await _access_with_return(conn, seeded, "Everything we hold")
    assert row["status"] == "collating"
    # As if it came back from the holder after collating began.
    await conn.execute(
        "UPDATE rights_request_holder SET accepted_at = NULL, accepted_by = NULL "
        "WHERE holder_uuid = %s",
        (str(holder["holder_uuid"]),),
    )
    row = await service.reload(conn, row)
    with pytest.raises((TransitionNotPermitted, ValidationFailed)):
        await service.respond(
            conn, row, outcome="partial", response_text="ok", role=DPO, actor_id=dpo
        )
    holders = await service.repo.holders_of(conn, int(row["request_id"]))
    built = await package.build_response(
        conn, row, holders=holders, response_text="ok", generated_at=datetime.now(UTC)
    )
    [said] = built["holders"]
    assert said["return_summary"] is None and said["ticket_status"] == "awaiting_review"
    assert built["summary"]["holders_returned"] == 0
    assert holder["label"] in built["gaps"]


# ---------------------------------------------------- 7. a note's words
async def test_a_classification_note_is_not_copied_into_the_trail(
    conn: Any, seeded: dict[str, Any], mails: list[Any]
) -> None:
    dpo = seeded["users"]["dpo"]["id"]
    row = await _portal_request(conn, seeded, "access")
    await service.classify(
        conn,
        row,
        request_type="access",
        note="She mentioned her divorce",
        role=DPO,
        actor_id=dpo,
    )
    trail = await (
        await conn.execute(
            """SELECT detail_json FROM audit_log
                WHERE event_type = 'rights.classified' AND entity_type = 'rights_request'
                  AND entity_id = %s""",
            (row["request_id"],),
        )
    ).fetchone()
    detail = trail["detail_json"]
    assert detail["note_given"] is True and "note" not in detail
    assert "divorce" not in json.dumps(detail)
