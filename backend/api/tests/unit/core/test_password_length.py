"""A password is 8 to 128 characters, with no composition rules (2026-12-03;
the minimum was 12). Both definitions agree, so no route can be stricter or
looser than another."""

from __future__ import annotations

import pytest
from pydantic import TypeAdapter, ValidationError

from cmp.schemas.common import Password as SchemaPassword
from cmp.validation.security import Password as ValidationPassword


@pytest.mark.parametrize("kind", [SchemaPassword, ValidationPassword])
def test_eight_to_a_hundred_and_twenty_eight(kind: object) -> None:
    check = TypeAdapter(kind)
    for ok in ("x" * 8, "abcdefgh", "correct horse", "x" * 128):
        assert check.validate_python(ok) == ok
    for bad in ("x" * 7, "", "x" * 129):
        with pytest.raises(ValidationError):
            check.validate_python(bad)
