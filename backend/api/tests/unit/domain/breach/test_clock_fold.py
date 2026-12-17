"""A duty's state, folded from its events (review, 2026-12).

An extension belongs to the clock it extended. Reinstated, a duty runs on a
new clock from its own anchor, and the old extension no longer says anything.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from cmp.domain.breach import clock
from cmp.domain.breach.clock import EventKind, State

START = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)


def _obligation() -> dict[str, object]:
    return {"due_at": START + timedelta(hours=72), "anchored_at": START}


def test_an_extension_stands_until_the_duty_is_reinstated() -> None:
    extended = {
        "kind": EventKind.EXTENDED,
        "due_at": START + timedelta(hours=120),
        "requested_at": START + timedelta(hours=10),
    }
    folded = clock.fold(_obligation(), [extended])
    assert folded["extended_until"] == START + timedelta(hours=120)

    reanchored = START + timedelta(days=10)
    events = [
        extended,
        {"kind": EventKind.NOT_APPLICABLE},
        {
            "kind": EventKind.REINSTATED,
            "due_at": reanchored + timedelta(hours=72),
            "anchored_at": reanchored,
        },
    ]
    folded = clock.fold(_obligation(), events)
    assert folded["state"] == State.OUTSTANDING
    assert folded["due_at"] == reanchored + timedelta(hours=72)
    assert folded["extended_until"] is None
    assert folded["extension_requested_at"] is None


def test_an_extension_after_reinstatement_is_its_own() -> None:
    reanchored = START + timedelta(days=10)
    events = [
        {
            "kind": EventKind.REINSTATED,
            "due_at": reanchored + timedelta(hours=72),
            "anchored_at": reanchored,
        },
        {
            "kind": EventKind.EXTENDED,
            "due_at": reanchored + timedelta(hours=96),
            "requested_at": reanchored + timedelta(hours=1),
        },
    ]
    folded = clock.fold(_obligation(), events)
    assert folded["extended_until"] == reanchored + timedelta(hours=96)
