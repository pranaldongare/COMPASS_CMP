"""Formatted text: the one shape it is stored in, and every way it is read (ADR 0052).

A text people outside read - a notice, a purpose, a project's description - may
carry formatting pasted from Word. It is stored in the same column as plain
text, as a small, canonical subset of HTML, and **it says so itself**: a
formatted text starts with one of the block tags below. Everything written
before this is plain text and starts with none, so it is read, hashed and shown
exactly as it was.

* **Nothing else is accepted.** `clean` reads what arrives into the model here
  and writes it out again. A tag, an attribute or a link scheme the model has no
  place for does not survive, because there is nowhere for it to be held - this
  is not a filter over a string.
* **Canonical.** The same formatting is always the same characters, whoever's
  editor wrote it, so a notice's SHA-256 covers its formatting as well as its
  words and does not move when nothing changed. `clean(clean(x)) == clean(x)`.
* **Plain stays plain.** Paragraphs with no formatting at all are stored as
  plain text.

`LIGHT` is what fills a slot in a notice Legal approved, and what a purpose
says: emphasis and lists, nothing that could stand out more than the notice's
own wording.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field, replace
from html import escape
from html.parser import HTMLParser
from typing import Any, Final, Literal

Profile = Literal["full", "light"]

ALIGNMENTS: Final = ("center", "right", "justify")
MAX_INDENT: Final = 6
#: Deeper than any document nests; a bound on recursion, not on writing.
MAX_DEPTH: Final = 12
MAX_SPAN: Final = 50
#: How a numbered list may count, as HTML's `type`.
KINDS: Final = ("1", "a", "A", "i", "I")
_ROMAN: Final = (
    (1000, "m"), (900, "cm"), (500, "d"), (400, "cd"), (100, "c"), (90, "xc"), (50, "l"),
    (40, "xl"), (10, "x"), (9, "ix"), (5, "v"), (4, "iv"), (1, "i"),
)  # fmt: skip
#: Tags open at once while reading; past it a tag's contents are kept flat.
_MAX_OPEN: Final = 100

#: Written outermost first, so equal formatting is equal text.
_MARKS: Final = ("strong", "em", "u", "s", "mark")
_LIGHT_MARKS: Final = frozenset({"strong", "em", "u"})
_ALIASES: Final = {"b": "strong", "i": "em", "strike": "s", "del": "s", "ins": "u"}
_HEADINGS: Final = {"h1": 1, "h2": 2, "h3": 3, "h4": 3, "h5": 3, "h6": 3}
#: Their contents are not the text's words.
_DROPPED: Final = frozenset({"script", "style", "template", "title", "noscript", "iframe", "svg"})
_VOID: Final = frozenset({"br", "img", "hr", "input", "meta", "link", "col", "wbr", "source"})
#: A tag that starts a line of its own.
_BLOCKS: Final = frozenset(
    {"p", "ul", "ol", "li", "table", "tr", "td", "th", "tbody", "thead", "tfoot"}
    | {"div", "blockquote", "section", "article", *_HEADINGS}
)

_RICH = re.compile(r"\s*<(?:p|h[1-3]|ul|ol|table)(?:\s[^<>]*)?>", re.IGNORECASE)
_HREF = re.compile(r"(?i)^(?:https?://|mailto:)[^\s<>\"'{}]+$")


# ------------------------------------------------------------------ the model
@dataclass(frozen=True, slots=True)
class Run:
    """Words sharing one formatting. A line break is a newline in `text`."""

    text: str
    marks: frozenset[str] = frozenset()
    href: str | None = None


@dataclass(frozen=True, slots=True)
class Para:
    runs: tuple[Run, ...] = ()
    #: 0 is a paragraph; 1 to 3 a heading.
    level: int = 0
    align: str | None = None
    indent: int = 0

    @property
    def text(self) -> str:
        return "".join(r.text for r in self.runs)


@dataclass(frozen=True, slots=True)
class Listing:
    items: tuple[tuple[Block, ...], ...]
    ordered: bool = False
    start: int = 1
    #: How a numbered list counts: `1`, `a`, `A`, `i` or `I`, as in HTML.
    kind: str = "1"

    def marks(self) -> list[str]:
        if not self.ordered:
            return ["-"] * len(self.items)
        return [f"{numeral(self.start + n, self.kind)}." for n in range(len(self.items))]


@dataclass(frozen=True, slots=True)
class Cell:
    blocks: tuple[Block, ...]
    head: bool = False
    colspan: int = 1
    rowspan: int = 1


@dataclass(frozen=True, slots=True)
class Grid:
    rows: tuple[tuple[Cell, ...], ...]


Block = Para | Listing | Grid


def numeral(n: int, kind: str) -> str:
    """`n` as a list counts it: 3, c, C, iii or III."""
    out = ""
    if kind in {"a", "A"}:
        while n > 0:
            n, rest = divmod(n - 1, 26)
            out = chr(97 + rest) + out
    elif kind in {"i", "I"} and n < 4000:
        for value, letters in _ROMAN:
            count, n = divmod(n, value)
            out += letters * count
    else:
        return str(n)
    return out if kind.islower() else out.upper()


def is_rich(text: str | None) -> bool:
    return bool(text) and _RICH.match(text or "") is not None


# -------------------------------------------------------------------- reading
@dataclass(slots=True)
class _Node:
    tag: str
    attrs: dict[str, str] = field(default_factory=dict)
    children: list[_Node | str] = field(default_factory=list)


class _Tree(HTMLParser):
    """Markup into a tree, forgiving what a browser forgives."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.root = _Node("root")
        self._stack = [self.root]
        self._dropping = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in _DROPPED:
            self._dropping += 1
            return
        if self._dropping:
            return
        node = _Node(tag, {k: v or "" for k, v in attrs})
        self._stack[-1].children.append(node)
        if tag not in _VOID and len(self._stack) < _MAX_OPEN:
            self._stack.append(node)

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in _VOID and not self._dropping:
            self._stack[-1].children.append(_Node(tag))

    def handle_endtag(self, tag: str) -> None:
        if tag in _DROPPED:
            self._dropping = max(0, self._dropping - 1)
            return
        for i in range(len(self._stack) - 1, 0, -1):
            if self._stack[i].tag == tag:
                del self._stack[i:]
                return

    def handle_data(self, data: str) -> None:
        if not self._dropping:
            self._stack[-1].children.append(data)


def _int(value: str | None, *, low: int, high: int, default: int) -> int:
    if value is None or not value.isascii() or not value.isdigit() or len(value) > 9:
        return default
    return max(low, min(high, int(value)))


def _merge(runs: Iterable[Run]) -> tuple[Run, ...]:
    out: list[Run] = []
    for run in runs:
        if not run.text:
            continue
        if out and (out[-1].marks, out[-1].href) == (run.marks, run.href):
            out[-1] = replace(out[-1], text=out[-1].text + run.text)
        else:
            out.append(run)
    return tuple(out)


def _trim(runs: Iterable[Run]) -> tuple[Run, ...]:
    """Without the space at either end of a paragraph, which nobody sees and
    which would otherwise make two equal-looking texts hash differently."""
    kept = list(_merge(runs))
    while kept:
        text = kept[0].text.lstrip()
        if text:
            kept[0] = replace(kept[0], text=text)
            break
        kept.pop(0)
    while kept:
        text = kept[-1].text.rstrip()
        if text:
            kept[-1] = replace(kept[-1], text=text)
            break
        kept.pop()
    return tuple(kept)


class _Reader:
    def __init__(self, profile: Profile) -> None:
        self.light = profile == "light"

    def blocks(self, nodes: Sequence[_Node | str], depth: int = 0) -> list[Block]:
        out: list[Block] = []
        loose: list[Run] = []

        def flush() -> None:
            runs = _trim(loose)
            if runs:
                out.append(Para(runs))
            loose.clear()

        for node in nodes:
            if self._inline(node):
                loose += self.runs([node], frozenset(), None)
                continue
            assert isinstance(node, _Node)
            flush()
            out += self._block(node, depth)
        flush()
        return out

    def _inline(self, node: _Node | str) -> bool:
        if isinstance(node, str):
            return True
        if node.tag in _BLOCKS:
            return False
        return all(self._inline(c) for c in node.children)

    def _block(self, node: _Node, depth: int) -> list[Block]:
        tag = node.tag
        if depth >= MAX_DEPTH:
            runs = _trim(self.runs([node], frozenset(), None))
            return [Para(runs)] if runs else []
        if (tag == "p" or tag in _HEADINGS) and all(self._inline(c) for c in node.children):
            para = Para(_trim(self.runs(node.children, frozenset(), None)))
            if self.light:
                return [para]
            align = node.attrs.get("data-align")
            return [
                replace(
                    para,
                    level=_HEADINGS.get(tag, 0),
                    align=align if align in ALIGNMENTS else None,
                    indent=_int(node.attrs.get("data-indent"), low=0, high=MAX_INDENT, default=0),
                )
            ]
        if tag in {"ul", "ol"}:
            return self._listing(node, depth)
        if tag == "table":
            grid = self._grid(node, depth)
            if self.light:  # its words, without the table
                return [b for row in grid.rows for cell in row for b in cell.blocks]
            return [grid] if grid.rows else []
        return self.blocks(node.children, depth + 1)

    def _listing(self, node: _Node, depth: int) -> list[Block]:
        items: list[tuple[Block, ...]] = []
        for child in node.children:
            if isinstance(child, str):
                if child.strip():
                    items.append((Para(_trim([Run(child)])),))
                continue
            if child.tag == "li":
                inside = self.blocks(child.children, depth + 1)
            else:  # a list put straight inside a list belongs to the item above
                inside = self._block(child, depth + 1)
                if items and child.tag in {"ul", "ol"}:
                    items[-1] = (*items[-1], *inside)
                    continue
            inside = [b for b in inside if not (isinstance(b, Para) and not b.runs)]
            if inside:
                items.append(tuple(inside))
        if not items:
            return []
        ordered = node.tag == "ol"
        start = _int(node.attrs.get("start"), low=1, high=9999, default=1) if ordered else 1
        kind = node.attrs.get("type", "1") if ordered else "1"
        return [
            Listing(tuple(items), ordered=ordered, start=start, kind=kind if kind in KINDS else "1")
        ]

    def _grid(self, node: _Node, depth: int) -> Grid:
        rows: list[tuple[Cell, ...]] = []

        def walk(parent: _Node) -> None:
            for child in parent.children:
                if isinstance(child, str):
                    continue
                if child.tag != "tr":
                    walk(child)
                    continue
                cells = tuple(
                    Cell(
                        tuple(self.blocks(c.children, depth + 1)),
                        head=c.tag == "th",
                        colspan=_int(c.attrs.get("colspan"), low=1, high=MAX_SPAN, default=1),
                        rowspan=_int(c.attrs.get("rowspan"), low=1, high=MAX_SPAN, default=1),
                    )
                    for c in child.children
                    if isinstance(c, _Node) and c.tag in {"td", "th"}
                )
                if cells:
                    rows.append(cells)

        walk(node)
        return Grid(tuple(rows))

    def runs(
        self, nodes: Sequence[_Node | str], marks: frozenset[str], href: str | None
    ) -> list[Run]:
        out: list[Run] = []
        for node in nodes:
            if isinstance(node, str):
                # A newline in markup is a space; a line break is <br>.
                text = re.sub(r"[\r\n\t]+", " ", node.replace("\u00a0", " "))
                out.append(Run(_printable(text), marks, href))
                continue
            if node.tag == "br":
                out.append(Run("\n", marks, href))
                continue
            tag = _ALIASES.get(node.tag, node.tag)
            inner, link = marks, href
            if tag in _MARKS and (not self.light or tag in _LIGHT_MARKS):
                inner = marks | {tag}
            elif tag == "a" and not self.light:
                target = node.attrs.get("href", "").strip()
                link = target if _HREF.match(target) and len(target) <= 2000 else href
            out += self.runs(node.children, inner, link)
        return out


def _printable(text: str) -> str:
    return "".join(c for c in text if c in "\n\t" or ord(c) >= 32)


def parse(text: str, profile: Profile = "full") -> list[Block]:
    """The blocks of any stored text, plain or formatted."""
    if not is_rich(text):
        return from_plain(text)
    tree = _Tree()
    tree.feed(text)
    tree.close()
    return _tidy(_Reader(profile).blocks(tree.root.children))


def _tidy(blocks: list[Block]) -> list[Block]:
    """No blank paragraph at either end; one blank line at most between two."""

    def blank(block: Block) -> bool:
        return isinstance(block, Para) and not block.runs

    out: list[Block] = []
    for block in blocks:
        if blank(block) and (not out or blank(out[-1])):
            continue
        out.append(Para() if blank(block) else block)
    while out and blank(out[-1]):
        out.pop()
    return out


def from_plain(text: str) -> list[Block]:
    """Plain text as paragraphs: a blank line parts them, a newline breaks a line."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    if not text:
        return []
    return [Para((Run(part),) if part else ()) for part in text.split("\n\n")]


# -------------------------------------------------------------------- writing
def _runs_html(runs: Sequence[Run]) -> str:
    out = []
    for run in runs:
        html = escape(run.text, quote=False).replace("\n", "<br>")
        for mark in reversed(_MARKS):
            if mark in run.marks:
                html = f"<{mark}>{html}</{mark}>"
        if run.href:
            html = f'<a href="{escape(run.href)}">{html}</a>'
        out.append(html)
    return "".join(out)


def _block_html(block: Block) -> str:
    if isinstance(block, Para):
        tag = f"h{block.level}" if block.level else "p"
        attrs = f' data-align="{block.align}"' if block.align else ""
        attrs += f' data-indent="{block.indent}"' if block.indent else ""
        return f"<{tag}{attrs}>{_runs_html(block.runs)}</{tag}>"
    if isinstance(block, Listing):
        tag = "ol" if block.ordered else "ul"
        start = f' start="{block.start}"' if block.ordered and block.start != 1 else ""
        start += f' type="{block.kind}"' if block.ordered and block.kind != "1" else ""
        items = "".join(f"<li>{to_html(item)}</li>" for item in block.items)
        return f"<{tag}{start}>{items}</{tag}>"
    rows = []
    for row in block.rows:
        cells = []
        for cell in row:
            tag = "th" if cell.head else "td"
            span = f' colspan="{cell.colspan}"' if cell.colspan > 1 else ""
            span += f' rowspan="{cell.rowspan}"' if cell.rowspan > 1 else ""
            cells.append(f"<{tag}{span}>{to_html(cell.blocks or (Para(),))}</{tag}>")
        rows.append(f"<tr>{''.join(cells)}</tr>")
    return f"<table>{''.join(rows)}</table>"


def to_html(blocks: Iterable[Block]) -> str:
    return "".join(_block_html(b) for b in blocks)


def _unformatted(blocks: Sequence[Block]) -> bool:
    return all(
        isinstance(b, Para)
        and not (b.level or b.align or b.indent)
        and all(not r.marks and not r.href for r in b.runs)
        for b in blocks
    )


def store(blocks: Sequence[Block]) -> str:
    """The text to keep: plain when nothing is formatted, canonical otherwise."""
    if _unformatted(blocks):
        plain = "\n\n".join(b.text for b in blocks if isinstance(b, Para))
        # Words that themselves look like markup stay marked up, or they would
        # be read as markup next time.
        if not is_rich(plain):
            return plain
    return to_html(blocks)


def clean(text: str, profile: Profile = "full") -> str:
    """What to store for what arrived. Plain text is returned as it is."""
    return store(parse(text, profile)) if is_rich(text) else text


# ----------------------------------------------------------- the words alone
def _plain(blocks: Iterable[Block], *, tight: bool = False) -> str:
    parts: list[str] = []
    for block in blocks:
        if isinstance(block, Para):
            words = []
            for run in block.runs:
                bare = (run.href or "").removeprefix("mailto:")
                shown = run.text.strip().rstrip("/") == bare.rstrip("/")
                words.append(run.text if not bare or shown else f"{run.text} ({bare})")
            parts.append("".join(words))
        elif isinstance(block, Listing):
            lines = []
            for bullet, item in zip(block.marks(), block.items, strict=True):
                mark = f"{bullet} "
                body = _plain(item, tight=True).replace("\n", "\n" + " " * len(mark))
                lines.append(mark + body)
            parts.append("\n".join(lines))
        else:
            rows = [
                " | ".join(_plain(c.blocks, tight=True).replace("\n", " ") for c in row)
                for row in block.rows
            ]
            parts.append("\n".join(rows))
    return ("\n" if tight else "\n\n").join(parts)


def to_plain(text: str | None) -> str:
    """The words, for a place that can only hold words: a message, a CSV cell,
    a comparison. Plain text is returned as it is."""
    if not text:
        return ""
    return _plain(parse(text)) if is_rich(text) else text


def _count(blocks: Iterable[Block]) -> int:
    total = 0
    for block in blocks:
        if isinstance(block, Para):
            total += len(block.text)
        elif isinstance(block, Listing):
            total += sum(_count(item) for item in block.items)
        else:
            total += sum(_count(cell.blocks) for row in block.rows for cell in row)
    return total


def visible_length(text: str) -> int:
    """How many characters somebody wrote: the markup is not theirs to count."""
    return _count(parse(text)) if is_rich(text) else len(text)


# ------------------------------------------------------------- filling a slot
def _split(runs: Sequence[Run], slot: str) -> tuple[list[Run], Run, list[Run]] | None:
    for i, run in enumerate(runs):
        before, found, after = run.text.partition(slot)
        if found:
            return (
                [*runs[:i], replace(run, text=before)],
                run,
                [replace(run, text=after), *runs[i + 1 :]],
            )
    return None


def fill(blocks: Sequence[Block], slots: dict[str, Sequence[Block]]) -> list[Block]:
    """The blocks with each slot replaced by its own.

    One paragraph goes in where the slot stood, in the sentence around it and in
    its emphasis; anything longer parts the paragraph and stands between the
    halves. What fills a slot is never itself searched for slots.
    """
    out: list[Block] = []
    for block in blocks:
        if isinstance(block, Listing):
            out.append(replace(block, items=tuple(tuple(fill(i, slots)) for i in block.items)))
        elif isinstance(block, Grid):
            out.append(
                Grid(
                    tuple(
                        tuple(replace(c, blocks=tuple(fill(c.blocks, slots))) for c in row)
                        for row in block.rows
                    )
                )
            )
        else:
            out += _fill_para(block, slots)
    return out


def _fill_para(para: Para, slots: dict[str, Sequence[Block]]) -> list[Block]:
    first = min(
        (slot for slot in slots if slot in para.text),
        key=lambda slot: para.text.index(slot),
        default=None,
    )
    parts = _split(para.runs, first) if first else None
    if first is None or parts is None:
        return [para]
    before, at, after = parts
    filling = list(slots[first])
    # What follows may hold the other slot; what went in is not looked at.
    rest = _fill_para(replace(para, runs=_merge(after)), slots)
    if len(filling) == 1 and isinstance(filling[0], Para) and not filling[0].level:
        inside = [replace(r, marks=r.marks | at.marks) for r in filling[0].runs]
        if isinstance(rest[0], Para):
            joined = replace(para, runs=_merge([*before, *inside, *rest[0].runs]))
            return [joined, *rest[1:]]
    out: list[Block] = []
    head = _trim(before)
    if head:
        out.append(replace(para, runs=head))
    out += filling
    if isinstance(rest[0], Para):
        tail = _trim(rest[0].runs)
        rest = [replace(rest[0], runs=tail), *rest[1:]] if tail else rest[1:]
    return out + rest


# ---------------------------------------------------------------- at the door
def accepted(profile: Profile, *, max_length: int | None = None) -> Any:
    """A validator for a request field: cleaned, not empty, and within its
    limit counted in characters somebody wrote."""

    def check(value: str) -> str:
        cleaned = clean(value, profile).strip()
        if not visible_length(cleaned.strip()):
            raise ValueError("Write some text")
        if max_length is not None and visible_length(cleaned) > max_length:
            raise ValueError(f"Keep it under {max_length:,} characters")
        return cleaned

    return check
