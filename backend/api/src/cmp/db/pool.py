"""Async connection pool and the unit of work.

Repositories never open a connection. They receive one, already inside the
transaction the service opened. That is what makes "publish a notice" one atomic
operation instead of four writes that can half-succeed.

Session-level `statement_timeout` and `lock_timeout` are set on every checkout.
A query with no timeout is a query that can hold a lock until the pool starves.

The office (ADR 0032). Every connection `connection()` and `transaction()` hand
out first says which office it reads - `app.office`, the request context's
office code or `all` - and has it reset before it goes back, so the setting
never reaches the next request that draws the connection. PostgreSQL's
row-level security does the rest (`docs/architecture/offices-and-tenancy.md`).

Failover. With POSTGRES_HOSTS naming a primary and its replica, `transaction()`
always reaches whichever server accepts writes (`target_session_attrs=
read-write`), so when the failover tool promotes the replica, writes follow it
with no restart. In the gap before that - the primary gone, the replica not
yet promoted - the platform is read-only (DB_READ_ONLY_FALLBACK): `connection()`
reads from the replica, and `transaction()` refuses at once with
`DatabaseReadOnly` instead of waiting out the pool's timeout on every request.
Every DB_FAILOVER_CHECK_S one request looks again for a writable server.

The application never promotes a server itself. Only the failover tool, which
sees every server, can tell a dead primary from one this process cannot
reach; promoting on the second would leave two primaries.
"""

from __future__ import annotations

import asyncio
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any, Final

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

from cmp.core import after_commit
from cmp.core.config import settings
from cmp.core.context import current_context
from cmp.core.errors import CmpError, DatabaseReadOnly, DatabaseUnavailable
from cmp.core.logging import get_logger

log = get_logger("cmp.db")

_pool: AsyncConnectionPool | None = None
#: The replica, for reads while no server accepts writes. None without one.
_read_pool: AsyncConnectionPool | None = None
#: Whether a server accepts writes, as last seen.
_writable: bool = True
_last_check: float = 0.0
_checking: bool = False
_recycling: bool = False

_READ_ONLY_MESSAGE: Final = (
    "The platform is read-only for a moment while the database switches servers. "
    "Your change was not saved - please try again in a minute."
)

_SESSION_SETUP: Final = (
    f"SET statement_timeout = {settings.db_statement_timeout_ms}; "
    f"SET lock_timeout = {settings.db_lock_timeout_ms}; "
    "SET idle_in_transaction_session_timeout = 30000; "
    "SET TIME ZONE 'UTC';"
)


#: What `app.office` holds for a caller who works across both offices.
ALL_OFFICES: Final = "all"


async def _configure(conn: psycopg.AsyncConnection[Any]) -> None:
    conn.row_factory = dict_row
    await conn.execute(_SESSION_SETUP)
    await conn.commit()


async def _forget_office(conn: psycopg.AsyncConnection[Any]) -> None:
    """On the way back to the pool: the office goes with the request that set it.

    Here, on the request's own task, rather than as the pool's `reset`
    callback: `psycopg_pool` runs that callback on a worker task of the event
    loop that opened the pool, and a connection whose reset never runs never
    returns. The next checkout sets the office again in any case; this is so
    that a connection drawn some other way - a script, a test - finds none.

    A connection that cannot take the statement is a broken one, which the
    pool discards rather than hands out; the error of the request that broke it
    is the one worth raising.
    """
    if conn.broken or conn.closed:
        return
    try:
        await conn.set_autocommit(True)
        await conn.execute("RESET app.office")
    except psycopg.Error as exc:
        log.warning("db.office_not_reset", error=str(exc))


async def _apply_office(conn: psycopg.AsyncConnection[Any]) -> None:
    """Say which office this connection reads, before anything else runs on it.

    Session-level (`false`), because `connection()` is autocommit and a
    transaction-local setting would end with the statement that set it.
    """
    office = current_context().office or ALL_OFFICES
    await conn.execute("SELECT set_config('app.office', %s, false)", (office,))


@asynccontextmanager
async def across_offices(conn: psycopg.AsyncConnection[Any]) -> AsyncIterator[None]:
    """Both offices' rows, for one statement or a few whose bounds the caller
    has already settled - the request a transfer moves (open point F-12), the
    trail of a request that changed office, the ticket a holder of the other
    office was sent (F-13) - then the office the connection had.

    In a transaction that failed, the setting is not put back here: the
    rollback that follows undoes it, and a statement now would only raise.
    """
    row = await (
        await conn.execute("SELECT current_setting('app.office', true) AS office")
    ).fetchone()
    had = (row or {}).get("office") or ""
    await conn.execute("SELECT set_config('app.office', %s, false)", (ALL_OFFICES,))
    try:
        yield
    finally:
        if conn.info.transaction_status != psycopg.pq.TransactionStatus.INERROR:
            await conn.execute("SELECT set_config('app.office', %s, false)", (had,))


def _fallback_on() -> bool:
    return settings.has_replicas and settings.db_read_only_fallback


async def _answers(dsn: str) -> bool:
    """Whether a server answers this DSN now: one direct connection, bounded."""
    try:
        conn = await psycopg.AsyncConnection.connect(dsn)
        await conn.close()
    except psycopg.Error:
        return False
    return True


async def _probe() -> bool:
    """One direct connection before the pool opens. True: a server accepts
    writes. False: none does, but a replica answers (read-only start).

    The pool retries in the background and reports `PoolTimeout`, which names the
    symptom and hides the cause - a wrong password, an unreachable host and an
    incompatible event loop all look identical. A single probe surfaces the real
    exception, once, at startup.
    """
    try:
        conn = await psycopg.AsyncConnection.connect(settings.dsn)
        await conn.close()
    except psycopg.InterfaceError as exc:
        if "ProactorEventLoop" in str(exc):
            raise RuntimeError(
                "psycopg cannot use Windows' ProactorEventLoop. Start the API with "
                "`python -m cmp` (which sets WindowsSelectorEventLoopPolicy) rather "
                "than invoking uvicorn directly."
            ) from exc
        raise
    except psycopg.OperationalError as exc:
        if _fallback_on() and await _answers(settings.read_dsn):
            log.error("db.read_only", reason="no server accepts writes at startup")
            return False
        servers = ", ".join(f"{h}:{p}" for h, p in settings.db_servers)
        raise DatabaseUnavailable(
            f"Cannot reach PostgreSQL at {servers} "
            f"as {settings.postgres_user}/{settings.postgres_db}: {exc}"
        ) from exc
    return True


def _new_pool(dsn: str, *, name: str, min_size: int) -> AsyncConnectionPool:
    return AsyncConnectionPool(
        conninfo=dsn,
        min_size=min_size,
        max_size=settings.db_pool_max_size,
        timeout=settings.db_pool_timeout_s,
        max_lifetime=30 * 60,
        max_idle=5 * 60,
        configure=_configure,
        open=False,
        name=name,
    )


async def open_pool() -> AsyncConnectionPool:
    global _pool, _read_pool, _writable, _last_check
    if _pool is not None:
        return _pool
    writable = await _probe()
    _pool = _new_pool(settings.dsn, name="cmp-pg", min_size=settings.db_pool_min_size)
    # Waiting for the minimum only when a server can take the connections.
    await _pool.open(wait=writable, timeout=settings.db_pool_timeout_s)
    if _fallback_on():
        # Empty until needed: no connection to the replica is held while the
        # primary serves.
        _read_pool = _new_pool(settings.read_dsn, name="cmp-pg-replica", min_size=0)
        await _read_pool.open()
    _writable, _last_check = writable, time.monotonic()
    log.info(
        "db.pool.open",
        min_size=_pool.min_size,
        max_size=_pool.max_size,
        servers=len(settings.db_servers),
        writable=writable,
    )
    return _pool


async def close_pool() -> None:
    global _pool, _read_pool, _writable
    for p in (_pool, _read_pool):
        if p is not None:
            await p.close()
    if _pool is not None:
        log.info("db.pool.closed")
    _pool, _read_pool, _writable = None, None, True


def get_pool() -> AsyncConnectionPool:
    if _pool is None:  # pragma: no cover - programming error, not a runtime path
        raise RuntimeError("Connection pool is not open. Call open_pool() in the lifespan.")
    return _pool


# ------------------------------------------------------------------ failover
def read_only() -> bool:
    """Whether the platform is read-only now: no server accepts writes."""
    return not _writable


def _degrade(reason: str) -> None:
    global _writable, _last_check
    if _writable:
        log.error("db.read_only", reason=reason)
    _writable, _last_check = False, time.monotonic()


async def _look_again() -> None:
    """While read-only, at most every DB_FAILOVER_CHECK_S: is there a
    writable server again (the replica promoted, or the primary back)?"""
    global _writable, _last_check, _checking
    if _writable or _checking:
        return
    if time.monotonic() - _last_check < settings.db_failover_check_s:
        return
    _checking = True
    try:
        if await _answers(settings.dsn):
            _writable = True
            log.warning("db.writable_again")
    finally:
        _checking, _last_check = False, time.monotonic()


async def _recycle_write_pool() -> None:
    """A connection reached a server that no longer takes writes - the old
    primary, demoted. Every connection the pool holds may be to it, so the
    pool is replaced; the old one closes once its connections come back."""
    global _pool, _recycling
    old = _pool
    if old is None or _recycling:
        return  # another request is replacing it already
    _recycling = True
    try:
        fresh = _new_pool(settings.dsn, name="cmp-pg", min_size=settings.db_pool_min_size)
        await fresh.open()
        _pool = fresh
    finally:
        _recycling = False
    log.warning("db.pool.recycled", reason="a connection reached a read-only server")
    asyncio.get_running_loop().create_task(old.close(timeout=30))


async def _lost(exc: BaseException) -> DatabaseUnavailable:
    """The error for a connection that failed: read-only, when the replica
    can still be read and no server takes writes; unavailable otherwise."""
    if _fallback_on() and not await _answers(settings.dsn):
        _degrade(type(exc).__name__)
        return DatabaseReadOnly(_READ_ONLY_MESSAGE)
    log.error("db.unavailable", error=str(exc))
    return DatabaseUnavailable("Database is unavailable")


async def _checkout(pool: AsyncConnectionPool) -> psycopg.AsyncConnection[Any]:
    try:
        return await pool.getconn()
    except psycopg.OperationalError as exc:
        raise await _lost(exc) from exc


async def _prepared(pool: AsyncConnectionPool) -> psycopg.AsyncConnection[Any]:
    """A connection with the office set, autocommit on.

    A pooled connection to a server that has since gone fails on its first
    statement; it is handed back (the pool discards a broken one) and one more
    is drawn, so a dead primary's leftovers cost no request anything."""
    for attempt in (1, 2):
        conn = await _checkout(pool)
        try:
            await conn.set_autocommit(True)
            await _apply_office(conn)
        except psycopg.OperationalError as exc:
            await pool.putconn(conn)
            if attempt == 2:
                raise await _lost(exc) from exc
            continue
        return conn
    raise AssertionError("unreachable")  # pragma: no cover


@asynccontextmanager
async def connection() -> AsyncIterator[psycopg.AsyncConnection[Any]]:
    """A read connection. Autocommit - no transaction is held open for a SELECT.

    From the replica while the platform is read-only."""
    await _look_again()
    pool = get_pool()
    if not _writable and _read_pool is not None:
        pool = _read_pool
    try:
        conn = await _prepared(pool)
    except DatabaseReadOnly:
        if _read_pool is None or pool is _read_pool:
            raise
        # The primary is gone: this read comes from the replica.
        pool = _read_pool
        conn = await _prepared(pool)
    try:
        try:
            yield conn
        finally:
            await _forget_office(conn)
    except psycopg.errors.ReadOnlySqlTransaction as exc:
        # A "read" that writes, on the replica.
        raise DatabaseReadOnly(_READ_ONLY_MESSAGE) from exc
    except psycopg.OperationalError as exc:
        raise await _lost(exc) from exc
    finally:
        await pool.putconn(conn)


@asynccontextmanager
async def transaction() -> AsyncIterator[psycopg.AsyncConnection[Any]]:
    """A write unit of work. Commits on clean exit, rolls back on any exception.

    Keep the body short: a transaction that awaits an HTTP call holds a row lock
    for the duration of somebody else's outage.

    An error marked `with_evidence` is the one exception that commits: the
    transaction ends cleanly, and the error is raised once it has.

    While the platform is read-only it refuses at once with `DatabaseReadOnly`.
    """
    await _look_again()
    if not _writable:
        raise DatabaseReadOnly(_READ_ONLY_MESSAGE)
    kept: CmpError | None = None
    pool = get_pool()
    conn = await _prepared(pool)
    stale = False
    try:
        await conn.set_autocommit(False)
        try:
            # Side effects a service defers run once the transaction below
            # has committed, and are dropped if it rolled back.
            with after_commit.unit_of_work():
                async with conn.transaction():
                    try:
                        yield conn
                    except CmpError as exc:
                        if not exc.keeps_evidence:
                            raise
                        kept = exc
        finally:
            await _forget_office(conn)
    except psycopg.errors.ReadOnlySqlTransaction as exc:
        stale = True
        raise DatabaseReadOnly(_READ_ONLY_MESSAGE) from exc
    except psycopg.OperationalError as exc:
        raise await _lost(exc) from exc
    finally:
        await pool.putconn(conn)
        if stale:
            # The server stopped taking writes under this connection (a
            # demoted primary): the pool's other connections are to it too.
            await _recycle_write_pool()
    if kept is not None:
        raise kept


async def healthcheck() -> bool:
    """Readiness: can we reach the database at all?"""
    try:
        async with connection() as conn:
            cur = await conn.execute("SELECT 1 AS ok")
            row = await cur.fetchone()
            return bool(row and row["ok"] == 1)
    except Exception:
        return False


async def status() -> tuple[bool, str | None]:
    """For `/ready`: (serving, detail). Read-only still serves - taking every
    API server out of the load balancer would turn a read-only platform into
    one that is down - and says so."""
    if await healthcheck():
        return True, "read-only: no server accepts writes" if read_only() else None
    return False, "unreachable"


async def schema_version() -> str | None:
    """Readiness also asks whether migrations are current."""
    try:
        async with connection() as conn:
            cur = await conn.execute("SELECT version_num FROM alembic_version LIMIT 1")
            row = await cur.fetchone()
            return str(row["version_num"]) if row else None
    except Exception:
        return None


async def policies_bind() -> bool:
    """Whether the database user is one row-level security applies to.

    No policy binds a superuser or a role with BYPASSRLS, however the tables
    are set: the wall between the offices (ADR 0032) would stand in the schema
    and stop nothing.
    """
    async with connection() as conn:
        cur = await conn.execute(
            "SELECT rolsuper OR rolbypassrls AS bypasses FROM pg_roles WHERE rolname = current_user"
        )
        row = await cur.fetchone()
        return not (row and row["bypasses"])


async def assert_policies_bind() -> None:
    """Refuse to serve, outside local and test, as a user the policies cannot bind.

    Locally the database container's own superuser is the user, and the
    enforcement tests prove the wall under a role of their own instead.
    """
    if settings.environment in ("local", "test"):
        return
    if not await policies_bind():
        raise RuntimeError(
            f"The database user {settings.postgres_user!r} is a superuser or holds BYPASSRLS, "
            "so the office policies would not apply (ADR 0032). Run the API as a role "
            "without either."
        )
