"""Formatted text is held to one small shape, whatever arrives (ADR 0052)."""

from __future__ import annotations

import time

import pytest
from pydantic import ValidationError

from cmp.api.routers.v1.notices import LanguageIn, PurposeOverride
from cmp.api.routers.v1.projects import ProjectIn
from cmp.core import richtext

FULL = (
    '<h1 data-align="center">Notice</h1>'
    '<p data-align="justify" data-indent="2">We take '
    "<strong>your </strong><strong><em>gait</em></strong> "
    "<u>video</u>, <s>audio</s> and <mark>images</mark>.<br>"
    '<a href="https://example.org/a?b=1&amp;c=2">Read more</a></p>'
    '<ol start="3" type="a"><li><p>one</p><ul><li><p>deeper</p></li></ul></li></ol>'
    '<table><tr><th><p>Item</p></th><th colspan="2"><p>Kept</p></th></tr>'
    '<tr><td rowspan="2"><p>Video</p></td><td><p>2</p></td><td><p>years</p></td></tr></table>'
)


def test_every_kind_of_formatting_survives_unchanged() -> None:
    assert richtext.clean(FULL) == FULL


@pytest.mark.parametrize(
    "text",
    ["", "One line", "Two\n\nparagraphs\nand a line", "a < b & c > d", "{{purposes}}", "1 <p> 2"],
)
def test_plain_text_is_returned_as_it_is(text: str) -> None:
    """Every notice written before formatting keeps its characters and hash."""
    assert richtext.clean(text) == text
    assert richtext.to_plain(text) == text


def test_paragraphs_with_no_formatting_are_stored_as_plain_text() -> None:
    assert richtext.clean("<p>One &amp; two</p><p>Three<br>four</p>") == "One & two\n\nThree\nfour"


def test_words_that_look_like_markup_stay_words() -> None:
    stored = richtext.clean("<p>&lt;p&gt;typed&lt;/p&gt;</p>")
    assert richtext.is_rich(stored)
    assert richtext.to_plain(stored) == "<p>typed</p>"
    assert richtext.clean(stored) == stored


@pytest.mark.parametrize(
    "attack",
    [
        "<p>a<script>alert(1)</script></p>",
        '<p onclick="alert(1)">a</p>',
        '<p>a<img src=x onerror="alert(1)"></p>',
        '<p><a href="javascript:alert(1)">a</a></p>',
        '<p><a href="java\nscript:alert(1)">a</a></p>',
        '<p><a href="data:text/html,x">a</a></p>',
        '<p style="background:url(//evil)">a</p>',
        '<p data-align="center;x" data-indent="99999999999">a</p>',
        "<p>a</p><iframe src=//evil></iframe>",
        "<p>a</p><style>p{display:none}</style>",
        "<p>a<svg onload=alert(1)><text>x</text></svg></p>",
    ],
)
def test_nothing_outside_the_shape_is_kept(attack: str) -> None:
    assert richtext.clean(attack) == "a"


def test_the_same_look_is_the_same_text() -> None:
    """The hash covers formatting; it must not depend on which editor wrote it."""
    one = richtext.clean("<p><em><strong>Both</strong></em><strong> bold</strong> </p>")
    two = richtext.clean("<p> <b><i>Bo</i></b><b><i>th</i></b><b> bold</b></p>")
    assert one == two == "<p><strong><em>Both</em></strong><strong> bold</strong></p>"


def test_blank_lines_are_kept_one_at_a_time_and_never_at_the_ends() -> None:
    text = "<p></p><p><strong>a</strong></p><p></p><p></p><p>b</p><p> </p>"
    assert richtext.clean(text) == "<p><strong>a</strong></p><p></p><p>b</p>"


def test_light_keeps_emphasis_and_lists_and_the_words_of_the_rest() -> None:
    assert richtext.clean(FULL, "light") == (
        "<p>Notice</p><p>We take <strong>your </strong><strong><em>gait</em></strong> "
        "<u>video</u>, audio and "
        "images.<br>Read more</p>"
        '<ol start="3" type="a"><li><p>one</p><ul><li><p>deeper</p></li></ul></li></ol>'
        "<p>Item</p><p>Kept</p><p>Video</p><p>2</p><p>years</p>"
    )


def test_the_words_alone() -> None:
    assert richtext.to_plain(FULL) == (
        "Notice\n\nWe take your gait video, audio and images.\n"
        "Read more (https://example.org/a?b=1&c=2)\n\n"
        "c. one\n   - deeper\n\nItem | Kept\nVideo | 2 | years"
    )


@pytest.mark.parametrize(
    ("n", "kind", "shown"),
    [(4, "1", "4"), (27, "a", "aa"), (3, "A", "C"), (4, "i", "iv"), (1999, "I", "MCMXCIX")],
)
def test_lists_count_as_word_counts(n: int, kind: str, shown: str) -> None:
    assert richtext.numeral(n, kind) == shown


def test_hostile_nesting_is_read_quickly_and_flat() -> None:
    started = time.monotonic()
    for tag in ("div", "ul", "b", "table", "li"):
        text = "<p>a</p>" + f"<{tag}>" * 50_000 + "b"
        words = richtext.to_plain(richtext.clean(text))
        # Words in a table and in none of its cells are nowhere on the page.
        assert words.endswith("b") or tag == "table"
    assert time.monotonic() - started < 10


class TestAtTheDoor:
    def test_a_notice_is_cleaned_before_it_is_hashed(self) -> None:
        got = LanguageIn(rendered_text="<p><b>Hello</b><script>x</script></p>")
        assert got.rendered_text == "<p><strong>Hello</strong></p>"

    @pytest.mark.parametrize("empty", ["<p></p>", "<p> <br></p>", "<ul><li></li></ul>"])
    def test_markup_with_no_words_is_empty(self, empty: str) -> None:
        with pytest.raises(ValidationError):
            LanguageIn(rendered_text=empty)

    def test_a_limit_counts_what_was_written(self) -> None:
        words = "".join(f"<strong>{'a' * 10}</strong><em>{'b' * 10}</em>" for _ in range(1000))
        assert PurposeOverride(uses=f"<p>{words}</p>").uses
        with pytest.raises(ValidationError):
            PurposeOverride(uses=f"<p>{words}<strong>c</strong></p>")

    def test_a_purpose_is_light_and_a_project_is_not(self) -> None:
        marked = "<p><mark>Look</mark> here</p>"
        assert PurposeOverride(uses=marked).uses == "Look here"
        fields = {"project_name": "P", "processor_uuids": ["0" * 32]}
        assert ProjectIn(description=marked, **fields).description == marked
