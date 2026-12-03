"""Section 9, until the guardian route exists.

The DPDP Act asks for a parent's or lawful guardian's verifiable consent before
*any* processing of a child's personal data (s.9(1)), and this platform has no
way to take one yet - the guardian relationship and its consent are deferred.
So there is exactly one lawful answer to a child: no. No account is created for
one, and no consent is recorded from one. `permitted_for_minors` on a purpose is
s.9(3) - no tracking or targeting of children - and was never a stand-in for the
guardian, so it does not open the door either.

**Since 0078 (2026-12-03) a person confirms they are 18 or over** - a box,
"I confirm I am over 18 years" - in place of a date of birth: at sign-up, when
signing up from a consent link, and on the portal when an account has neither.
Sign-up is allowed only with it. A date of birth already on record still
decides first: a person whose date says child is a child whatever they ticked.

An unknown age is not an adult. `cmp_person_is_minor()` answers NULL when there
is neither a date nor a confirmation, and callers must not treat that as adult:
a consent waits for the confirmation, and the portal asks for it at the next
sign-in. Withdrawing a consent and exercising a right are not consents, and stay
open to everybody whatever their age.

The age test is always the database's (`cmp_person_is_minor`, over
`minor_until` and `adult_confirmed_at`), never Python's, so the API, a report
and a future sweep cannot disagree about who is a child.

The wording refuses without advertising a route that does not exist. When the
guardian route returns (D-02), these are the two places that change.
"""

from __future__ import annotations

from typing import Final

from cmp.core.errors import ConsentDefective, ValidationFailed
from cmp.db.repositories import users as user_repo
from cmp.db.sql import Conn

MINOR_REFUSED: Final = (
    "We cannot register or record consent for a person under eighteen. "
    "If you think your date of birth is wrong, contact the Privacy Office."
)
AGE_REQUIRED: Final = "Confirm that you are 18 or over before this consent can be recorded."
#: Sign-up, from the portal or a consent link, is allowed only with it (0078).
ADULT_CONFIRMATION_REQUIRED: Final = "Confirm that you are 18 or over to sign up."


async def refuse_a_minor(conn: Conn, *, dob: str) -> None:
    """At registration: a date of birth under eighteen creates nothing."""
    if await user_repo.would_be_minor(conn, dob):
        raise ValidationFailed(MINOR_REFUSED, field="dob", code="minor_not_permitted")


def require_adult_confirmation(confirmed: bool) -> None:
    """At sign-up (0078): the box ticked, or nothing is created."""
    if confirmed is not True:
        raise ValidationFailed(
            ADULT_CONFIRMATION_REQUIRED, field="adult_confirmed", code="adult_confirmation_required"
        )


async def require_an_adult(conn: Conn, *, user_id: int) -> None:
    """Before a consent is recorded: a known adult, or nothing is written."""
    is_minor = await user_repo.is_minor(conn, user_id)
    if is_minor is None:
        raise ConsentDefective(AGE_REQUIRED, field="dob", code="age_required")
    if is_minor:
        raise ConsentDefective(MINOR_REFUSED, code="consent_minor_not_permitted")
