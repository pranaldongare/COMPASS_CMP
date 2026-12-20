"""Failover to the replica (POSTGRES_HOSTS, DB_READ_ONLY_FALLBACK).

Writes always go to the server that accepts them; while none does, reads come
from the replica and every write is refused at once as read-only; once a
server takes writes again (the replica promoted), writes resume. These tests
use stand-in pools; the same steps were drilled against a real primary and a
streaming replica (docs/operations/database-failover.md).
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

import psycopg
import pytest
from pydantic import SecretStr

from cmp.core.config import Settings
from cmp.core.errors import DatabaseReadOnly, DatabaseUnavailable
from cmp.db import pool


class TestTheAddresses:
    def test_one_server_is_the_address_it_always_was(self) -> None:
        s = Settings(postgres_host="db1", postgres_port=5432)
        assert s.db_servers == (("db1", 5432),)
        assert "target_session_attrs" not in s.dsn
        assert s.dsn.startswith("postgresql://cmp:cmp@db1:5432/cmp?")

    def test_several_servers_write_to_whichever_accepts_writes(self) -> None:
        s = Settings(postgres_hosts=("db1:5432", "db2:5433", "db3"))
        assert s.db_servers == (("db1", 5432), ("db2", 5433), ("db3", 5432))
        assert "@db1:5432,db2:5433,db3:5432/" in s.dsn
        assert "target_session_attrs=read-write" in s.dsn
        assert "target_session_attrs=prefer-standby" in s.read_dsn

    def test_a_password_with_url_characters_survives(self) -> None:
        s = Settings(postgres_password=SecretStr("p@ss/w:rd%"))
        assert "p%40ss%2Fw%3Ard%25@" in s.dsn

    def test_alembic_gets_every_server_in_the_query(self) -> None:
        s = Settings(postgres_hosts=("db1:5432", "db2:5432"))
        url = s.sqlalchemy_url
        assert url.startswith("postgresql+psycopg://cmp:cmp@/cmp?host=db1:5432&host=db2:5432")
        assert "target_session_attrs=read-write" in url

    def test_the_list_is_read_from_the_environment(self, monkeypatch: pytest.MonkeyPatch) -> None:
        monkeypatch.setenv("POSTGRES_HOSTS", "db1:5432, db2:5432")
        assert Settings().db_servers == (("db1", 5432), ("db2", 5432))


# ------------------------------------------------------------------ stand-ins
class _Conn:
    def __init__(self, name: str, *, dead: bool = False) -> None:
        self.name = name
        self.dead = dead
        self.broken = False
        self.closed = False

    async def set_autocommit(self, value: bool) -> None:
        return None

    async def execute(self, *_: Any) -> Any:
        if self.dead:
            raise psycopg.OperationalError("server closed the connection unexpectedly")
        return None

    @asynccontextmanager
    async def transaction(self) -> AsyncIterator[None]:
        yield


class _Pool:
    def __init__(self, name: str, *, down: bool = False) -> None:
        self.name = name
        self.down = down
        self.out = 0

    async def getconn(self, timeout: float | None = None) -> _Conn:  # noqa: ASYNC109 - the pool's own signature
        if self.down:
            raise psycopg.OperationalError("connection refused")
        self.out += 1
        return _Conn(self.name)

    async def putconn(self, conn: _Conn) -> None:
        self.out -= 1


@pytest.fixture
def two_servers(monkeypatch: pytest.MonkeyPatch) -> tuple[_Pool, _Pool]:
    primary, replica = _Pool("primary"), _Pool("replica")
    monkeypatch.setattr(pool, "_pool", primary)
    monkeypatch.setattr(pool, "_read_pool", replica)
    monkeypatch.setattr(pool, "_writable", True)
    monkeypatch.setattr(pool, "_last_check", 0.0)
    monkeypatch.setattr(pool.settings, "postgres_hosts", ("db1:5432", "db2:5432"))
    monkeypatch.setattr(pool.settings, "db_read_only_fallback", True)
    monkeypatch.setattr(pool.settings, "db_failover_check_s", 0.0)
    return primary, replica


def _writer(monkeypatch: pytest.MonkeyPatch, *, answers: bool) -> None:
    async def answers_(dsn: str) -> bool:
        return answers if "read-write" in dsn else True

    monkeypatch.setattr(pool, "_answers", answers_)


class TestWhenThePrimaryGoes:
    async def test_reads_move_to_the_replica(
        self, two_servers: tuple[_Pool, _Pool], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        primary, replica = two_servers
        primary.down = True
        _writer(monkeypatch, answers=False)
        async with pool.connection() as conn:
            assert conn.name == "replica"
        assert pool.read_only()
        assert replica.out == 0, "the connection went back"

    async def test_writes_are_refused_at_once_as_read_only(
        self, two_servers: tuple[_Pool, _Pool], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        primary, _ = two_servers
        primary.down = True
        _writer(monkeypatch, answers=False)
        with pytest.raises(DatabaseReadOnly) as caught:
            async with pool.transaction():
                pass
        assert caught.value.status_code == 503 and caught.value.code == "read_only"
        # And from then on without touching the primary at all.
        monkeypatch.setattr(pool.settings, "db_failover_check_s", 3600.0)
        primary.getconn = None  # type: ignore[assignment,method-assign]
        with pytest.raises(DatabaseReadOnly):
            async with pool.transaction():
                pass

    async def test_a_dead_pooled_connection_is_replaced_not_reported(
        self, two_servers: tuple[_Pool, _Pool], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        primary, _ = two_servers
        handed = iter([_Conn("primary", dead=True), _Conn("primary")])

        async def getconn(timeout: float | None = None) -> _Conn:  # noqa: ASYNC109
            return next(handed)

        monkeypatch.setattr(primary, "getconn", getconn)
        _writer(monkeypatch, answers=True)
        async with pool.transaction() as conn:
            assert conn.name == "primary" and not conn.dead
        assert not pool.read_only()

    async def test_ready_says_read_only_and_still_serves(
        self, two_servers: tuple[_Pool, _Pool], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(pool, "_writable", False)

        async def healthy() -> bool:
            return True

        monkeypatch.setattr(pool, "healthcheck", healthy)
        monkeypatch.setattr(pool.settings, "db_failover_check_s", 3600.0)
        assert await pool.status() == (True, "read-only: no server accepts writes")


class TestOnceAServerTakesWritesAgain:
    async def test_writes_resume_without_a_restart(
        self, two_servers: tuple[_Pool, _Pool], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(pool, "_writable", False)
        _writer(monkeypatch, answers=True)  # the replica was promoted
        async with pool.transaction() as conn:
            assert conn.name == "primary"
        assert not pool.read_only()

    async def test_it_looks_no_more_often_than_asked(
        self, two_servers: tuple[_Pool, _Pool], monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setattr(pool, "_writable", False)
        asked: list[str] = []

        async def answers(dsn: str) -> bool:
            asked.append(dsn)
            return False

        monkeypatch.setattr(pool, "_answers", answers)
        monkeypatch.setattr(pool.settings, "db_failover_check_s", 3600.0)
        monkeypatch.setattr(pool, "_last_check", pool.time.monotonic())
        for _ in range(5):
            with pytest.raises(DatabaseReadOnly):
                async with pool.transaction():
                    pass
        assert asked == []


class TestWithoutAReplica:
    async def test_an_outage_is_unavailable_not_read_only(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        primary = _Pool("primary", down=True)
        monkeypatch.setattr(pool, "_pool", primary)
        monkeypatch.setattr(pool, "_read_pool", None)
        monkeypatch.setattr(pool, "_writable", True)
        monkeypatch.setattr(pool.settings, "postgres_hosts", ())
        with pytest.raises(DatabaseUnavailable) as caught:
            async with pool.connection():
                pass
        assert not isinstance(caught.value, DatabaseReadOnly)
        assert not pool.read_only()
