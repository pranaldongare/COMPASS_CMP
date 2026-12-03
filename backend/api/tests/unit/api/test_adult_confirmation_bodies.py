"""Sign-up takes "I confirm I am over 18 years", not a date of birth (0078,
2026-12-03), on every body that creates or completes an account: the portal's
sign-up, a consent link's, and the portal's own account update. A body that
still sends a date of birth is refused - nothing silently drops it.
"""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from cmp.api.routers.public.consent import RegisterBody as LinkRegisterBody
from cmp.api.routers.v1.auth import RegisterBody as SignUpBody
from cmp.api.routers.v1.me import UpdateMe

BASE = {"full_name": "Asha Menon", "mobile": "+919876500001"}


@pytest.mark.parametrize("model", [SignUpBody, LinkRegisterBody])
def test_the_confirmation_is_taken_and_defaults_to_not_given(model: type) -> None:
    assert model.model_validate({**BASE, "adult_confirmed": True}).adult_confirmed is True
    # Absent is "not given": the service refuses the sign-up (age.py).
    assert model.model_validate(BASE).adult_confirmed is False


@pytest.mark.parametrize(
    ("model", "body"),
    [
        (SignUpBody, {**BASE, "dob": "1990-05-17"}),
        (LinkRegisterBody, {**BASE, "dob": "1990-05-17"}),
        (UpdateMe, {"dob": "1990-05-17"}),
    ],
)
def test_a_date_of_birth_is_no_longer_accepted(model: type, body: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        model.model_validate(body)


def test_the_portal_confirms_on_the_account_update() -> None:
    assert UpdateMe.model_validate({"adult_confirmed": True}).adult_confirmed is True
    assert UpdateMe.model_validate({}).adult_confirmed is None
