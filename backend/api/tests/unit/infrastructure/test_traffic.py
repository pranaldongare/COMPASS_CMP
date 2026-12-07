"""Web traffic: the client's families, the app, the salted marks (ADR 0051)."""

from __future__ import annotations

import pytest

from cmp.core.config import settings
from cmp.infrastructure import traffic

EDGE_WIN = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"
)
CHROME_ANDROID = (
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Mobile Safari/537.36"
)
SAFARI_IPHONE = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
)
SAFARI_IPAD = (
    "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)
FIREFOX_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.6; rv:132.0) Gecko/20100101 Firefox/132.0"
SAMSUNG_TAB = (
    "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) "
    "SamsungBrowser/26.0 Chrome/122.0.0.0 Safari/537.36"
)
GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"


@pytest.mark.parametrize(
    ("ua", "browser", "os", "device"),
    [
        (EDGE_WIN, "edge", "windows", "desktop"),
        (CHROME_ANDROID, "chrome", "android", "mobile"),
        (SAFARI_IPHONE, "safari", "ios", "mobile"),
        (SAFARI_IPAD, "safari", "ios", "tablet"),
        (FIREFOX_MAC, "firefox", "macos", "desktop"),
        (SAMSUNG_TAB, "samsung", "android", "tablet"),
        (
            "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
            "other",
            "other",
            "bot",
        ),
        ("curl/8.5.0", "other", "other", "bot"),
        ("python-httpx/0.28.1", "other", "other", "bot"),
        ("Blackbox Exporter/0.25.0", "other", "other", "bot"),
        ("", "other", "other", "bot"),
        (None, "other", "other", "bot"),
        ("SomethingNew/1.0", "other", "other", "desktop"),
    ],
)
def test_families(ua: str | None, browser: str, os: str, device: str) -> None:
    seen = traffic.classify(ua)
    assert (seen.browser, seen.os, seen.device) == (browser, os, device)
    # Only names from the fixed lists can ever become a label.
    assert seen.browser in traffic.BROWSERS
    assert seen.os in traffic.SYSTEMS
    assert seen.device in traffic.DEVICES


def test_the_app(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "console_base_url", "https://console.example.in")
    monkeypatch.setattr(settings, "public_base_url", "https://privacy.example.in")
    app_of = traffic.app_of
    assert app_of(relayed=True, origin="https://console.example.in", referer=None) == "portal"
    assert app_of(relayed=False, origin="https://console.example.in", referer=None) == "console"
    assert (
        app_of(relayed=False, origin=None, referer="https://privacy.example.in/c/tok3n?x=1")
        == "portal"
    )
    assert app_of(relayed=False, origin="https://evil.example", referer=None) == "other"
    assert app_of(relayed=False, origin=None, referer=None) == "other"
    assert app_of(relayed=False, origin="null", referer="not a url") == "other"
    # A same-origin GET under no-referrer carries neither: Next's rewrite
    # says which host the browser asked for.
    assert (
        app_of(relayed=False, origin=None, referer=None, forwarded_host="console.example.in")
        == "console"
    )
    assert (
        app_of(relayed=False, origin=None, referer=None, forwarded_host="PRIVACY.example.in")
        == "portal"
    )
    assert (
        app_of(relayed=False, origin=None, referer=None, forwarded_host="elsewhere.example")
        == "other"
    )
    # The browser's own Origin wins over the header.
    assert (
        app_of(
            relayed=False,
            origin="https://evil.example",
            referer=None,
            forwarded_host="console.example.in",
        )
        == "other"
    )


def test_days_and_months_are_india_time() -> None:
    # 2026-12-31 19:00 UTC is already 1 January in India.
    at = 1798743600.0
    assert traffic.day_of(at) == "2027-01-01"
    assert traffic.month_of(at) == "2027-01"


def test_a_mark_is_not_the_address() -> None:
    salt = b"s" * 64
    mark = traffic._mark(salt, "203.0.113.7", EDGE_WIN)
    assert "203.0.113.7" not in mark and len(mark) == 32
    assert mark != traffic._mark(b"t" * 64, "203.0.113.7", EDGE_WIN)
