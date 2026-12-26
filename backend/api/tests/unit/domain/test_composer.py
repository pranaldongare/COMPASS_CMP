"""Composing an HR activity's notice from its template version (ADR 0033).

The composed text is what a participant is served and what her consent
hashes, so the composer is held to four things: each slot is filled exactly
once, the description stays inside the slot's rules, nothing an HR PoC
writes can become a link or a slot, and the same inputs always give the same
text and the same hash.
"""

from __future__ import annotations

import pytest

from cmp.core.errors import ValidationFailed
from cmp.domain.notices import composer

LOCKED = (
    "The Legal office will process your data for:\n{{purposes}}\n\n"
    "About this activity: {{description}}\n\nWrite to legal@example.org to withdraw."
)
PURPOSES = [
    {
        "name": "Wellness sessions",
        "uses": "Scheduling the sessions you sign up for.",
        "data_categories": ["name", "employee_id"],
        "is_mandatory": True,
    },
    {
        "name": "Follow-up survey",
        "uses": "Asking how the sessions went.",
        "data_categories": ["email"],
        "is_mandatory": False,
    },
]


class TestTheSlots:
    def test_a_text_with_both_slots_once_has_no_problem(self) -> None:
        assert composer.placeholder_problems(LOCKED) == []

    @pytest.mark.parametrize(
        ("text", "problem"),
        [
            ("{{description}} only", "{{purposes}} is missing"),
            ("{{purposes}} only", "{{description}} is missing"),
            ("{{purposes}} {{purposes}} {{description}}", "{{purposes}} appears 2 times"),
            ("{{purposes}} {{description}} {{description}}", "{{description}} appears 2 times"),
        ],
    )
    def test_each_slot_must_appear_exactly_once(self, text: str, problem: str) -> None:
        assert problem in composer.placeholder_problems(text)

    def test_an_uncomposable_text_is_refused(self) -> None:
        with pytest.raises(ValidationFailed):
            composer.compose("{{purposes}} only", PURPOSES, "A week of sessions.", max_length=200)


class TestTheDescription:
    def test_it_is_trimmed_and_served(self) -> None:
        text = composer.compose(LOCKED, PURPOSES, "  A week of sessions.  ", max_length=200)
        assert "About this activity: A week of sessions.\n" in text

    def test_it_stays_within_the_slot_s_limit(self) -> None:
        with pytest.raises(ValidationFailed) as refused:
            composer.check_description("x" * 201, max_length=200)
        assert refused.value.field == "description"
        assert composer.check_description("x" * 200, max_length=200) == "x" * 200

    def test_it_is_required(self) -> None:
        with pytest.raises(ValidationFailed):
            composer.check_description("   ", max_length=200)

    @pytest.mark.parametrize("bad", ["Use {{purposes}} here", "an {{ open", "a }} close"])
    def test_it_holds_no_slot_of_its_own(self, bad: str) -> None:
        with pytest.raises(ValidationFailed):
            composer.check_description(bad, max_length=200)

    @pytest.mark.parametrize(
        "bad",
        [
            "Sign up at https://example.org/wellness",
            "See http://intranet/wellness",
            "Visit www.example.org",
            "Write to mailto:hr@example.org",
            "Open ftp://files.example.org",
        ],
    )
    def test_it_holds_no_link(self, bad: str) -> None:
        with pytest.raises(ValidationFailed):
            composer.check_description(bad, max_length=200)


class TestThePurposes:
    def test_each_chosen_purpose_is_listed_in_order_with_its_need(self) -> None:
        block = composer.render_purposes(PURPOSES)
        assert block.index("Wellness sessions (required)") < block.index(
            "Follow-up survey (optional)"
        )
        assert "Data: name, employee_id" in block

    def test_what_fills_one_slot_is_never_read_as_the_other(self) -> None:
        sly = [{**PURPOSES[0], "uses": "It says {{description}} here"}]
        text = composer.compose(LOCKED, sly, "A week of sessions.", max_length=200)
        assert "It says {{description}} here" in text
        assert text.count("A week of sessions.") == 1


class TestTheHash:
    def test_the_same_inputs_give_the_same_text_and_hash(self) -> None:
        a = composer.compose(LOCKED, PURPOSES, "A week of sessions.", max_length=200)
        b = composer.compose(LOCKED, list(PURPOSES), "A week of sessions.", max_length=200)
        assert a == b
        assert composer.hash_text(a) == composer.hash_text(b)

    def test_a_different_description_gives_a_different_hash(self) -> None:
        a = composer.compose(LOCKED, PURPOSES, "A week of sessions.", max_length=200)
        b = composer.compose(LOCKED, PURPOSES, "Two weeks of sessions.", max_length=200)
        assert composer.hash_text(a) != composer.hash_text(b)

    def test_the_hash_is_the_notice_s_own(self) -> None:
        from cmp.core.security import content_hash

        assert composer.hash_text("text") == content_hash("text")


class TestAFormattedTemplate:
    """ADR 0052: a formatted text takes formatted fillings; a plain one does not."""

    RICH = (
        '<h1 data-align="center">Notice</h1><p>{{purposes}}</p>'
        "<p>About it: <strong>{{description}}</strong> Thank you.</p>"
    )

    def test_a_short_description_goes_into_its_sentence(self) -> None:
        text = composer.compose(self.RICH, PURPOSES, "<p>Four <em>sessions</em></p>", max_length=99)
        assert (
            "<p>About it: <strong>Four </strong><strong><em>sessions</em></strong> Thank you.</p>"
            in text
        )
        assert "<li><p><strong>Wellness sessions</strong> (required)</p>" in text
        assert "{{" not in text

    def test_a_longer_one_stands_between_the_halves(self) -> None:
        text = composer.compose(
            self.RICH, PURPOSES, "<p>First</p><ul><li>a</li></ul>", max_length=99
        )
        assert text.endswith(
            "<p>About it:</p><p>First</p><ul><li><p>a</p></li></ul><p>Thank you.</p>"
        )

    def test_a_plain_template_composes_to_the_same_characters_as_ever(self) -> None:
        plain = composer.compose(LOCKED, PURPOSES, "Four sessions", max_length=99)
        formatted = composer.compose(
            LOCKED, PURPOSES, "<p>Four <strong>sessions</strong></p>", max_length=99
        )
        assert plain == formatted
        assert "<" not in plain

    def test_the_filling_cannot_stand_out_more_than_the_notice(self) -> None:
        text = composer.compose(
            self.RICH, PURPOSES, "<h1><mark>LOOK</mark> here</h1>", max_length=99
        )
        assert "<mark>" not in text
        assert text.count("<h1") == 1

    def test_the_limit_counts_words_and_a_link_is_still_refused(self) -> None:
        composer.check_description("<p><strong>12345</strong></p>", max_length=5)
        with pytest.raises(ValidationFailed):
            composer.check_description("<p><strong>123456</strong></p>", max_length=5)
        with pytest.raises(ValidationFailed):
            composer.check_description("<p>see <b>www.</b>example.org</p>", max_length=99)

    def test_a_filled_slot_is_not_searched_for_the_other(self) -> None:
        purposes = [{**PURPOSES[0], "name": "{{description}}"}]
        text = composer.compose(self.RICH, purposes, "Mine", max_length=99)
        assert text.count("Mine") == 1

    def test_a_slot_formatted_in_part_is_named(self) -> None:
        problems = composer.placeholder_problems("<p>{{pur<b>poses}}</b> {{description}}</p>")
        assert problems == [
            "{{purposes}} has formatting on only part of it; format all of it or none"
        ]
