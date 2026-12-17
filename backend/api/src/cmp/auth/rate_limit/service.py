"""Rate limiting, account lockout and distributed locks.

Rate limits are on the public surface, where there is no session to hold anyone
accountable (API reference §1.6):

    POST /c/{token}/otp         5 per hour per contact, 20 per hour per token
    POST /c/{token}/otp/verify  5 per code, then the code is discarded
    POST /auth/login            5 per 30 min per account (R-AUT-03 lockout)
    POST /auth/login, /auth/otp/verify, /auth/password/reset/confirm
                                30 failures per 15 min per address
    GET  /c/{token}             60 per minute per IP

Sliding window, not fixed: a fixed window lets an attacker send the full quota at
59.9s and again at 60.1s, which is twice the limit in a fifth of a second. The
sorted-set implementation costs one round trip and gets the arithmetic right.

**Failure behaviour is explicit.** If Redis is unavailable, a rate limiter that
fails open removes the control exactly when the system is already degraded, and
one that fails closed turns a cache outage into a total outage. So the caller
decides, per limiter, and the default for authentication is closed.
"""

from __future__ import annotations

import time
import uuid as uuidlib
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass

from redis.exceptions import RedisError

from cmp.core.config import settings
from cmp.core.errors import RateLimited, ServiceUnavailable
from cmp.core.logging import get_logger
from cmp.db.redis import K_LOCK, K_LOCKOUT, K_LOGIN_FAILS, K_RATE, get_redis, key

log = get_logger("cmp.ratelimit")


@dataclass(frozen=True, slots=True)
class Verdict:
    allowed: bool
    remaining: int
    retry_after_s: int


async def check(
    bucket: str,
    identity: str,
    *,
    limit: int,
    window_s: int,
    fail_open: bool = False,
) -> Verdict:
    """Consume one unit from a sliding window. Does not raise; see `enforce`."""
    k = key(K_RATE, bucket, identity)
    now = time.time()
    cutoff = now - window_s

    try:
        r = get_redis()
        pipe = r.pipeline()
        pipe.zremrangebyscore(k, 0, cutoff)  # drop what left the window
        pipe.zadd(k, {f"{now}:{uuidlib.uuid4().hex}": now})
        pipe.zcard(k)
        pipe.expire(k, window_s + 1)
        results = await pipe.execute()
        used = int(results[2])
    except (RedisError, RuntimeError) as exc:
        if fail_open:
            log.warning("ratelimit.degraded_open", bucket=bucket, error=str(exc))
            return Verdict(allowed=True, remaining=limit, retry_after_s=0)
        log.error("ratelimit.degraded_closed", bucket=bucket, error=str(exc))
        raise ServiceUnavailable("Rate limiting is unavailable") from exc

    if used > limit:
        return Verdict(allowed=False, remaining=0, retry_after_s=window_s)
    return Verdict(allowed=True, remaining=max(0, limit - used), retry_after_s=0)


def contact_key(contact: str) -> str:
    """The throttle identity of a contact: the keyed hash of its normalised form.

    The same normalisation the account lookup uses, so every way of typing one
    phone - spaces, dashes, brackets - is one quota, as it is one person
    (review 2026-10-01, SEC-2). And a hash rather than the contact, so the rate
    counters in Redis hold nobody's address in the clear.
    """
    from cmp.infrastructure.dkms.blind import index_of

    return index_of("contact", contact) or "-"


async def enforce(
    bucket: str,
    identity: str,
    *,
    limit: int,
    window_s: int,
    fail_open: bool = False,
    message: str = "Too many requests",
) -> None:
    verdict = await check(bucket, identity, limit=limit, window_s=window_s, fail_open=fail_open)
    if not verdict.allowed:
        log.warning("ratelimit.exceeded", bucket=bucket, limit=limit, window_s=window_s)
        raise RateLimited(message, retry_after_s=verdict.retry_after_s)


# ------------------------------------------------------------ account lockout
def account_key(user_uuid: str | None, login: str = "") -> str:
    """The lockout identity: the account, however it was named.

    An account signed in to by email and by username is one account, and one
    counter. Before 2026-10-05 the counter was keyed on what was typed, so the
    two names were two budgets, and the typed login sat in Redis in the clear.

    A login that names no account still has a counter - otherwise "this one
    never locks" would say the account does not exist - keyed on its keyed
    hash, never on the text.
    """
    if user_uuid:
        return f"u:{user_uuid}"
    from cmp.infrastructure.dkms.blind import index_of

    return f"l:{index_of('username', login) or '-'}"


async def record_login_failure(account: str) -> int:
    """R-AUT-03: count failures and lock the account when the threshold is reached.

    Keyed on the account (`account_key`). The address has its own budget
    (`refuse_spent_address`), across accounts: the lockout protects one
    account from many guesses, the address budget every account from one
    guesser. The cost of the lockout is that a determined attacker can lock a
    known account out - which is why the lock expires on its own rather than
    requiring an administrator.
    """
    r = get_redis()
    k = key(K_LOGIN_FAILS, account)
    pipe = r.pipeline()
    pipe.incr(k)
    pipe.expire(k, settings.login_lockout_window_s)
    fails = int((await pipe.execute())[0])

    if fails >= settings.login_max_attempts:
        await r.setex(key(K_LOCKOUT, account), settings.login_lockout_duration_s, "1")
        log.warning("auth.locked_out", account_hash=_obscure(account), failures=fails)
    return fails


async def record_mfa_failure(account: str) -> int:
    """Count a wrong second-factor code against the account, and lock it at
    the same threshold as wrong passwords.

    A code's own budget (`otp.require`) dies with the code, and a correct
    password issues a fresh one - so with only that, sign in, guess five
    times, sign in again was an unlimited loop for anyone holding the
    password. This counter is the account's, outlives every code, and is not
    cleared by a correct password (only by a completed second factor). The
    lock it sets is the login lockout itself: the password is refused too.
    """
    r = get_redis()
    k = key(K_LOGIN_FAILS, "mfa", account)
    pipe = r.pipeline()
    pipe.incr(k)
    pipe.expire(k, settings.login_lockout_window_s)
    fails = int((await pipe.execute())[0])

    if fails >= settings.login_max_attempts:
        await r.setex(key(K_LOCKOUT, account), settings.login_lockout_duration_s, "1")
        log.warning("auth.mfa_locked_out", account_hash=_obscure(account), failures=fails)
    return fails


async def clear_mfa_failures(account: str) -> None:
    await get_redis().delete(key(K_LOGIN_FAILS, "mfa", account))


async def clear_login_failures(account: str) -> None:
    r = get_redis()
    await r.delete(key(K_LOGIN_FAILS, account), key(K_LOCKOUT, account))


async def is_locked_out(account: str) -> int:
    """Remaining lockout in seconds, or 0."""
    try:
        ttl = await get_redis().ttl(key(K_LOCKOUT, account))
    except (RedisError, RuntimeError) as exc:
        # Authentication fails closed. An unavailable lockout store must not
        # become an unlimited-attempts window.
        raise ServiceUnavailable("Authentication is temporarily unavailable") from exc
    return max(0, ttl)


# ------------------------------------------------------- failures per address
def _address_key(door: str, address: str) -> str:
    return key(K_RATE, f"{door}_fail_ip", address)


async def refuse_spent_address(door: str) -> None:
    """Refuse an address that has spent its budget of failures at this door.

    Only failures count (`record_address_failure`): an office behind one
    address signs in all morning without coming near it. The address is the
    request context's. Fails closed, as the lockout does.
    """
    from cmp.core.context import current_context

    address = current_context().ip_address
    if not address:
        return
    k = _address_key(door, address)
    try:
        r = get_redis()
        await r.zremrangebyscore(k, 0, time.time() - settings.auth_failures_window_s)
        spent = int(await r.zcard(k))
    except (RedisError, RuntimeError) as exc:
        raise ServiceUnavailable("Authentication is temporarily unavailable") from exc
    if spent >= settings.auth_failures_per_address:
        log.warning("auth.address_spent", door=door, failures=spent)
        raise RateLimited(
            "Too many failed attempts. Try again later.",
            retry_after_s=settings.auth_failures_window_s,
        )


async def record_address_failure(door: str) -> None:
    from cmp.core.context import current_context

    address = current_context().ip_address
    if not address:
        return
    k = _address_key(door, address)
    now = time.time()
    try:
        r = get_redis()
        pipe = r.pipeline()
        pipe.zadd(k, {f"{now}:{uuidlib.uuid4().hex}": now})
        pipe.expire(k, settings.auth_failures_window_s + 1)
        await pipe.execute()
    except (RedisError, RuntimeError) as exc:
        log.error("auth.address_failure_unrecorded", door=door, error=str(exc))


def _obscure(value: str) -> str:
    """Enough to correlate log lines, not enough to identify the account."""
    import hashlib

    return hashlib.sha256(value.lower().encode()).hexdigest()[:12]


# -------------------------------------------------------------------- locking
@asynccontextmanager
async def lock(name: str, *, ttl_s: int = 30, wait_s: float = 0) -> AsyncIterator[bool]:
    """Best-effort mutex across processes.

    Used where at-least-once delivery meets a non-idempotent side effect - a
    scheduled sweep that must not run twice concurrently. It is not a correctness
    boundary: the TTL can expire while the holder is still working. Anything that
    must be exactly-once is made idempotent in the database instead, which is why
    imports upsert on (source, source_reference).
    """
    k = key(K_LOCK, name)
    token = uuidlib.uuid4().hex
    r = get_redis()
    deadline = time.monotonic() + wait_s
    acquired = False

    while True:
        acquired = bool(await r.set(k, token, nx=True, ex=ttl_s))
        if acquired or time.monotonic() >= deadline:
            break
        await _sleep(0.1)

    try:
        yield acquired
    finally:
        if acquired:
            # Release only our own hold - a naive DELETE would release a lock the
            # next holder acquired after ours expired.
            await r.eval(
                "if redis.call('get', KEYS[1]) == ARGV[1] "
                "then return redis.call('del', KEYS[1]) else return 0 end",
                1,
                k,
                token,
            )


async def _sleep(seconds: float) -> None:
    import asyncio

    await asyncio.sleep(seconds)
