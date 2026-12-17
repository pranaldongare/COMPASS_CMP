"""Two inputs refused by their schema rather than by the database (2026-12-17).

* `GET /users?role=` (and `status=`, `person_type=`) took any string and cast
  it to the database enum: an unknown value was a 500. The filters are typed
  now, so it is a 422 naming the parameter, before anything is looked up.
* A cover arrangement's `starts_at`/`ends_at` took a bare local time, which
  names no instant and failed comparing against an aware "now" - a 500. It
  must carry an offset; without one it is a 422.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Any, get_args

import httpx
import pytest
from fastapi import FastAPI
from pydantic import ValidationError

from cmp.api import errors
from cmp.api.dependencies.common import UserReader
from cmp.api.routers.v1 import delegations, users


def _app() -> FastAPI:
    app = FastAPI()
    errors.install(app)
    app.include_router(users.router)
    reader = get_args(UserReader)[1].dependency
    app.dependency_overrides[reader] = lambda: object()
    return app


@pytest.fixture
def listed(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    calls: list[dict[str, Any]] = []

    @asynccontextmanager
    async def connection() -> AsyncIterator[None]:
        yield None

    async def list_users(_conn: Any, _page: Any, **kwargs: Any) -> tuple[list[Any], None, int]:
        calls.append(kwargs)
        return [], None, 0

    monkeypatch.setattr(users, "connection", connection)
    monkeypatch.setattr(users.repo, "list_users", list_users)
    return calls


@pytest.fixture
async def client() -> AsyncIterator[httpx.AsyncClient]:
    transport = httpx.ASGITransport(app=_app())
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
        yield http


@pytest.mark.parametrize("param", ["role", "status", "person_type"])
async def test_an_unknown_filter_value_is_a_422(
    client: httpx.AsyncClient, listed: list[dict[str, Any]], param: str
) -> None:
    answer = await client.get("/users", params={param: "no-such-value"})
    assert answer.status_code == 422, answer.text
    assert listed == [], "refused before the register is read"


async def test_a_known_filter_value_reaches_the_register_as_text(
    client: httpx.AsyncClient, listed: list[dict[str, Any]]
) -> None:
    answer = await client.get(
        "/users", params={"role": "dco", "status": "active", "person_type": "employee"}
    )
    assert answer.status_code == 200, answer.text
    [call] = listed
    assert (call["role"], call["status"], call["person_type"]) == ("dco", "active", "employee")
    assert all(type(call[k]) is str for k in ("role", "status", "person_type"))


@pytest.mark.parametrize("field", ["starts_at", "ends_at"])
def test_cover_times_without_an_offset_are_refused(field: str) -> None:
    with pytest.raises(ValidationError):
        delegations.DelegationIn.model_validate(
            {"delegate_user_uuid": str(uuid.uuid4()), field: "2026-12-20T10:00:00"}
        )


def test_cover_times_with_an_offset_are_taken() -> None:
    body = delegations.DelegationIn.model_validate(
        {"delegate_user_uuid": str(uuid.uuid4()), "ends_at": "2026-12-20T10:00:00+05:30"}
    )
    assert isinstance(body.ends_at, datetime) and body.ends_at.utcoffset() is not None
