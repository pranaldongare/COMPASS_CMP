"""The office replaces the words of a message, and the worker sends them."""

from __future__ import annotations

from typing import Any

import pytest

from cmp.core.errors import NotFound, ValidationFailed
from cmp.core.messages import Message
from cmp.db.repositories import audit as audit_repo
from cmp.domain.messaging import service
from cmp.infrastructure import messaging

pytestmark = pytest.mark.integration


class TestEditing:
    async def test_the_catalogue_lists_every_junction_as_default(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        rows = await service.catalogue(conn)
        assert {r["key"] for r in rows} == {m.value for m in Message}
        for row in rows:
            for ch in row["channels"]:
                assert ch["customised"] is False
                assert ch["body"] == ch["default_body"]

    async def test_saving_replaces_the_words_and_is_audited(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        dpo = seeded["users"]["dpo"]["id"]
        view = await service.save(
            conn,
            key="login_code",
            channel="sms",
            subject=None,
            body="Hi from {organisation}: {code} signs you in, {minutes} min.",
            actor_id=dpo,
        )
        sms = next(c for c in view["channels"] if c["channel"] == "sms")
        assert sms["customised"] is True
        assert sms["body"].startswith("Hi from")
        assert sms["default_body"] != sms["body"]
        assert sms["updated_by_name"]

        events = await audit_repo.by_actor(conn, dpo, limit=5)
        assert any(e["event_type"] == "message_template.updated" for e in events)

    async def test_reset_returns_to_the_default(self, conn: Any, seeded: dict[str, Any]) -> None:
        dpo = seeded["users"]["dpo"]["id"]
        await service.save(
            conn,
            key="mfa_code",
            channel="email",
            subject="Code {code}",
            body="{code}",
            actor_id=dpo,
        )
        view = await service.reset(conn, key="mfa_code", channel="email", actor_id=dpo)
        email = view["channels"][0]
        assert email["customised"] is False and email["body"] == email["default_body"]

    async def test_an_unknown_variable_is_refused_with_the_allowed_ones_named(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        with pytest.raises(ValidationFailed) as exc:
            await service.save(
                conn,
                key="mfa_code",
                channel="email",
                subject="Hi {full_name}",
                body="{code}",
                actor_id=seeded["users"]["dpo"]["id"],
            )
        assert "{full_name}" in str(exc.value.message) and "{code}" in str(exc.value.message)

    async def test_an_unknown_message_or_channel_is_not_found(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        with pytest.raises(NotFound):
            await service.one(conn, "no_such_message")
        with pytest.raises(NotFound):
            await service.save(
                conn, key="mfa_code", channel="sms", subject=None, body="x", actor_id=1
            )

    def test_preview_renders_with_samples(self) -> None:
        out = service.preview("mfa_code", "email", "{code} for {organisation}", "Use {code}")
        assert out["subject"] and "482913" in out["subject"]
        assert out["body"] == "Use 482913"

    def test_an_sms_preview_cuts_values_as_a_real_text_does(self) -> None:
        """Review 2026-12: the preview showed a value whole that the text sent
        cuts to 40 characters."""
        out = service.preview(
            "breach_notice", "sms", None, "{breach_reference}: {what_happened} {portal_url}"
        )
        assert "..." in out["body"]
        assert "On 28 September a copy of a lab's contact list" not in out["body"]
        email = service.preview("breach_notice", "email", "{breach_reference}", "{what_happened}")
        assert email["body"].endswith("sent to the wrong address.")

    async def test_the_workers_copy_is_dropped_only_once_the_change_commits(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """Review 2026-12: cleared before the commit, a worker reading in
        between filled it again with the old words."""
        from cmp.core import after_commit

        cleared: list[tuple[str, ...]] = []

        class Mirror:
            def delete(self, *keys: str) -> int:
                cleared.append(keys)
                return len(keys)

        monkeypatch.setattr(messaging, "_redis", lambda: Mirror())
        with after_commit.unit_of_work():
            await service._forget_mirror()
            assert cleared == [], "not while the change may still roll back"
        assert cleared == [(messaging.MIRROR_KEY, messaging.COPIES_KEY)]

        cleared.clear()
        with pytest.raises(RuntimeError), after_commit.unit_of_work():
            await service._forget_mirror()
            raise RuntimeError("rolled back")
        assert cleared == []


class TestWorkerSide:
    def test_the_stored_words_are_what_the_worker_renders(self) -> None:
        overrides = {"login_code:sms": {"subject": None, "body": "Custom {code} ({minutes}m)"}}
        subject, body = messaging.render(
            Message.LOGIN_CODE, "sms", {"code": "111222", "minutes": 10}, overrides=overrides
        )
        assert subject is None and body == "Custom 111222 (10m)"

    def test_without_stored_words_the_default_renders(self) -> None:
        subject, body = messaging.render(
            Message.MFA_CODE, "email", {"code": "111222", "minutes": 5}, overrides={}
        )
        assert subject and "111222" in subject
        assert "111222" in body and "5 minutes" in body

    def test_loading_overrides_survives_an_empty_table_and_fills_the_mirror(
        self, redis_conn: Any
    ) -> None:
        overrides = messaging.load_overrides()
        assert isinstance(overrides, dict)
        # A second read comes from the mirror and agrees.
        assert messaging.load_overrides() == overrides

    def test_deliver_refuses_a_channel_the_message_does_not_use(self) -> None:
        with pytest.raises(ValueError):
            messaging.deliver(Message.MFA_CODE, to="+919000000001", code="1", minutes=5)

    def _direct(self, what_happened: str) -> dict[str, str]:
        return {
            "breach_reference": "BR-2026-0001",
            "what_happened": what_happened,
            "consequences": "c",
            "measures": "m",
            "protective_steps": "Change your password.",
            "contact": "privacy@example.org",
        }

    def test_a_long_value_in_a_text_is_cut_to_what_its_template_takes(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """Review SCALE-7, then TRAI DLT (2026-12-07): a value in a registered
        SMS template is at most 40 characters (a link is never cut). An office that puts
        the breach's words back into the text has them cut, not the text
        refused or blocked by the operator."""
        from cmp.infrastructure import sms

        sent: list[str] = []

        class Gateway:
            def send(self, *, to: str, body: str) -> dict[str, object]:
                sent.append(body)
                return {"delivered": True}

        monkeypatch.setattr(sms, "build_sms_transport", lambda: Gateway())
        monkeypatch.setattr(
            messaging,
            "load_overrides",
            lambda: {
                "breach_notice_direct:sms": {
                    "body": "{breach_reference}: {what_happened} {notice_url} - {organisation}"
                }
            },
        )
        messaging.deliver(
            Message.BREACH_NOTICE_DIRECT, to="+919000000001", **self._direct("x" * 2000)
        )
        assert len(sent) == 1
        assert "x" * 37 + "..." in sent[0] and "x" * 38 not in sent[0]
        assert len(sent[0]) <= messaging.MAX_RENDERED_SMS_CHARS

    def test_a_link_is_never_cut(self) -> None:
        """Review 2026-12: a breach-notice link (portal + /breach-notice/ + a
        64-character token) cut with "..." opens nothing. A link goes whole,
        however long; a plain value is still cut to 40."""
        url = "https://portal.a-long-organisation-name.example.org/breach-notice/" + "a" * 64
        assert len(url) > 120
        values = messaging.clamp_sms_values({"notice_url": url, "author": "b" * 41, "n": 7})
        assert values["notice_url"] == url
        assert values["author"] == "b" * 37 + "..."
        assert values["n"] == 7

    def test_a_text_too_long_with_its_link_whole_is_refused_not_sent(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        from cmp.infrastructure import sms

        sent: list[str] = []

        class Gateway:
            def send(self, *, to: str, body: str) -> dict[str, object]:
                sent.append(body)
                return {"delivered": True}

        monkeypatch.setattr(sms, "build_sms_transport", lambda: Gateway())
        monkeypatch.setattr(
            messaging,
            "load_overrides",
            lambda: {"breach_notice_direct:sms": {"body": "{breach_reference}: {notice_url}"}},
        )
        url = "https://portal.example.org/breach-notice/" + "a" * 2000
        with pytest.raises(messaging.MessageTooLong):
            messaging.deliver(
                Message.BREACH_NOTICE_DIRECT,
                to="+919000000001",
                notice_url=url,
                **self._direct("x"),
            )
        assert sent == []
