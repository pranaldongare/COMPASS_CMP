"""Web traffic, counted without keeping anybody (2026-12-07, ADR 0051).

What the monitoring is told about each request to the API, beyond the method,
route, status and time the instrumentator already counts:

* **which app** asked - the console, the portal (through the relay, or its own
  origin in development), or something else;
* **what kind of client** - a browser family, an operating system and a device
  class, each from a short fixed list, worked out here from the User-Agent
  and then forgotten. The string itself is never stored, logged or counted:
  only the family names below can become a label.
* **how many different visitors** came today, per app, and **how many
  different people signed in** used the console and the portal - today, this
  month, and in the last ten minutes.

The visitor count is a Redis HyperLogLog of an HMAC of (address, User-Agent)
under a salt that lives for one day (India time) and is then gone: tomorrow's
count cannot be joined to today's, and nothing in Redis can be turned back into
an address. Signed-in people are counted the same way from their account
number under a salt that lives for the month. A HyperLogLog keeps no member,
only an estimate (about 1% off), which is what a traffic figure needs.

Nothing here may fail a request. A Redis that cannot be reached loses the
count and is logged once a minute.
"""

from __future__ import annotations

import contextlib
import hashlib
import hmac
import re
import secrets
import time
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any, Final, Literal
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from cmp.core.config import settings
from cmp.core.logging import get_logger
from cmp.db.redis import K_TRAFFIC
from cmp.db.redis import key as rkey

log = get_logger("cmp.traffic")

IST: Final = ZoneInfo("Asia/Kolkata")

App = Literal["console", "portal", "other"]
Kind = Literal["staff", "principal"]

APPS: Final[tuple[App, ...]] = ("console", "portal", "other")
KINDS: Final[tuple[Kind, ...]] = ("staff", "principal")
BROWSERS: Final = ("chrome", "edge", "firefox", "safari", "samsung", "opera", "other")
SYSTEMS: Final = ("windows", "macos", "ios", "android", "chromeos", "linux", "other")
DEVICES: Final = ("desktop", "mobile", "tablet", "bot")

#: Requests that are not traffic: the probes and the monitoring's own reads.
NOT_TRAFFIC: Final = frozenset(
    {"/health", "/health/live", "/health/ready", "/ready", "/metrics", "/auth/monitoring-jwks"}
)

# ------------------------------------------------------------------ the client

_BOT: Final = re.compile(
    r"bot\b|bot/|crawl|spider|slurp|curl/|wget/|python-|httpx|aiohttp|go-http-client|okhttp"
    r"|java/|libwww|scrapy|headless|lighthouse|pingdom|uptime|monitor|blackbox|prometheus"
    r"|facebookexternalhit|preview|axios/|node-fetch|undici|postman|insomnia",
    re.IGNORECASE,
)


@dataclass(frozen=True, slots=True)
class Client:
    browser: str
    os: str
    device: str

    @property
    def bot(self) -> bool:
        return self.device == "bot"


def classify(user_agent: str | None) -> Client:
    """Families from a fixed list; anything unrecognised is `other`.

    Deliberately small: the point is "most of the console is used on Edge on
    Windows", not a device database. A missing User-Agent is a script.
    """
    ua = (user_agent or "")[:512]
    os_ = _system(ua)
    if not ua.strip() or _BOT.search(ua):
        return Client(browser="other", os=os_, device="bot")
    return Client(browser=_browser(ua), os=os_, device=_device(ua))


def _browser(ua: str) -> str:
    if "Edg/" in ua or "EdgA/" in ua or "EdgiOS/" in ua:
        return "edge"
    if "OPR/" in ua or "Opera" in ua:
        return "opera"
    if "SamsungBrowser/" in ua:
        return "samsung"
    if "Firefox/" in ua or "FxiOS/" in ua:
        return "firefox"
    if "Chrome/" in ua or "CriOS/" in ua or "Chromium/" in ua:
        return "chrome"
    if "Safari/" in ua and "Version/" in ua:
        return "safari"
    return "other"


def _system(ua: str) -> str:
    if "Windows" in ua:
        return "windows"
    if "Android" in ua:
        return "android"
    if "iPhone" in ua or "iPad" in ua or "iPod" in ua:
        return "ios"
    if "CrOS" in ua:
        return "chromeos"
    if "Mac OS X" in ua or "Macintosh" in ua:
        return "macos"
    if "Linux" in ua or "X11" in ua:
        return "linux"
    return "other"


def _device(ua: str) -> str:
    if "iPad" in ua or "Tablet" in ua or ("Android" in ua and "Mobile" not in ua):
        return "tablet"
    if "Mobi" in ua or "iPhone" in ua or "iPod" in ua:
        return "mobile"
    return "desktop"


# --------------------------------------------------------------------- the app


def _origin(url: str) -> str:
    parts = urlsplit(url.strip())
    return f"{parts.scheme}://{parts.netloc}".lower() if parts.scheme and parts.netloc else ""


def _host(url: str) -> str:
    return urlsplit(url.strip()).netloc.lower()


def app_of(
    *,
    relayed: bool,
    origin: str | None,
    referer: str | None,
    forwarded_host: str | None = None,
) -> App:
    """Which of our two apps the request came from.

    Through the relay it can only be the portal. Otherwise the browser's own
    `Origin`, or the origin of its `Referer` - never the rest of the Referer,
    which can carry a page's token. Both apps send `Referrer-Policy:
    no-referrer`, and a browser sends no `Origin` on a same-origin GET, so for
    most reads neither is there: then the `X-Forwarded-Host` that Next's
    `/api` rewrite sets to the host the browser asked for.

    A label, not a control: a caller can set any of these, and gains nothing.
    """
    if relayed:
        return "portal"
    console = _origin(settings.console_base_url)
    portal = _origin(settings.public_base_url)
    seen = _origin(origin or "") or _origin(referer or "")
    if seen:
        if seen == console:
            return "console"
        if seen == portal:
            return "portal"
        return "other"
    host = (forwarded_host or "").split(",")[0].strip().lower()
    if host:
        if host == _host(console):
            return "console"
        if host == _host(portal):
            return "portal"
    return "other"


# ------------------------------------------------------------- the Prometheus

_by_client: Any = None


def _counter() -> Any:
    global _by_client
    if _by_client is None:
        from prometheus_client import Counter

        _by_client = Counter(
            "cmp_http_requests_by_client",
            "API requests by app and kind of client (families only, never the User-Agent).",
            ["app", "browser", "os", "device"],
        )
    return _by_client


def observe(app: App, client: Client) -> None:
    with contextlib.suppress(Exception):  # a metric is not the request
        _counter().labels(app, client.browser, client.os, client.device).inc()


# ------------------------------------------------------------------ the counts

DAY_TTL: Final = 3 * 86400
MONTH_TTL: Final = 62 * 86400
RECENT_BUCKET: Final = 300  # five minutes; "now" is this bucket and the last
RECENT_TTL: Final = 3 * RECENT_BUCKET


def day_of(now: float) -> str:
    return datetime.fromtimestamp(now, IST).strftime("%Y-%m-%d")


def month_of(now: float) -> str:
    return datetime.fromtimestamp(now, IST).strftime("%Y-%m")


def _seconds_left_in_day(now: float) -> int:
    local = datetime.fromtimestamp(now, IST)
    end = (local + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    return max(60, int((end - local).total_seconds()) + 60)


def _seconds_left_in_month(now: float) -> int:
    local = datetime.fromtimestamp(now, IST)
    first = local.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    end = (first + timedelta(days=32)).replace(day=1)
    return max(60, int((end - local).total_seconds()) + 60)


def visitors_key(app: str, day: str) -> str:
    return rkey(K_TRAFFIC, "uv", app, day)


def people_key(kind: str, period: str, bucket: str) -> str:
    """period: `d` (a day), `m` (a month), `n` (a five-minute bucket)."""
    return rkey(K_TRAFFIC, "au", kind, period, bucket)


def recent_buckets(now: float) -> tuple[str, str]:
    n = int(now) // RECENT_BUCKET
    return str(n), str(n - 1)


_salts: dict[str, bytes] = {}


async def _salt(redis: Any, name: str, ttl: int) -> bytes:
    """The salt for one day or one month, shared by every API process.

    Made by whichever process needs it first and kept in Redis only as long
    as its period lasts; when the key expires, nothing can match the counts
    made under it to an address or an account any more.
    """
    cached = _salts.get(name)
    if cached is not None:
        return cached
    k = rkey(K_TRAFFIC, "salt", name)
    await redis.set(k, secrets.token_hex(32), nx=True, ex=ttl)
    value = await redis.get(k)
    salt = (value or secrets.token_hex(32)).encode()
    # Only this period's and the last are kept in the process.
    for old in [s for s in _salts if s[:2] == name[:2]]:
        _salts.pop(old, None)
    _salts[name] = salt
    return salt


def _mark(salt: bytes, *parts: str) -> str:
    return hmac.new(salt, "\x1f".join(parts).encode(), hashlib.sha256).hexdigest()[:32]


_last_warned = 0.0


async def count(
    redis: Any,
    *,
    app: App,
    client: Client,
    address: str | None,
    user_agent: str | None,
    person: tuple[int, Kind] | None,
    now: float | None = None,
) -> None:
    """Add one request to today's visitors and, if signed in, to the people.

    Never raises: a count lost is a count lost.
    """
    global _last_warned
    now = time.time() if now is None else now
    day, month = day_of(now), month_of(now)
    try:
        pipe = redis.pipeline(transaction=False)
        queued = False
        if not client.bot and address:
            salt = await _salt(redis, f"d:{day}", _seconds_left_in_day(now))
            k = visitors_key(app, day)
            pipe.pfadd(k, _mark(salt, address, user_agent or ""))
            pipe.expire(k, DAY_TTL)
            queued = True
        if person is not None:
            user_id, kind = person
            salt = await _salt(redis, f"m:{month}", _seconds_left_in_month(now))
            mark = _mark(salt, str(user_id))
            bucket, _ = recent_buckets(now)
            for period, name, ttl in (
                ("d", day, DAY_TTL),
                ("m", month, MONTH_TTL),
                ("n", bucket, RECENT_TTL),
            ):
                k = people_key(kind, period, name)
                pipe.pfadd(k, mark)
                pipe.expire(k, ttl)
            queued = True
        if queued:
            await pipe.execute()
    except Exception as exc:
        if now - _last_warned > 60:
            _last_warned = now
            log.warning("traffic.count_lost", error=type(exc).__name__)


# ------------------------------------------------------------ for the exporter


Figures = list[tuple[tuple[str, ...], float]]


def read_counts(redis: Any, *, now: float | None = None) -> dict[str, Figures]:
    """The figures the exporter serves, read with a synchronous client.

    `visitors`: (app, period) for today and yesterday. `people`: (kind, period)
    for the last ten minutes, today, yesterday and this month.
    """
    now = time.time() if now is None else now
    today, yesterday = day_of(now), day_of(now - 86400)
    month = month_of(now)
    this, last = recent_buckets(now)
    visitors: Figures = []
    people: Figures = []
    pipe = redis.pipeline(transaction=False)
    plan: list[tuple[Figures, tuple[str, ...]]] = []
    for app in APPS:
        for period, day in (("today", today), ("yesterday", yesterday)):
            pipe.pfcount(visitors_key(app, day))
            plan.append((visitors, (app, period)))
    for kind in KINDS:
        pipe.pfcount(people_key(kind, "n", this), people_key(kind, "n", last))
        plan.append((people, (kind, "10m")))
        for period, label, name in (
            ("d", "today", today),
            ("d", "yesterday", yesterday),
            ("m", "month", month),
        ):
            pipe.pfcount(people_key(kind, period, name))
            plan.append((people, (kind, label)))
    for (into, labels), value in zip(plan, pipe.execute(), strict=True):
        into.append((labels, float(value)))
    return {"visitors": visitors, "people": people}
