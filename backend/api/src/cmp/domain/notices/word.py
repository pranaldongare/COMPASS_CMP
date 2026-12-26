"""A Word document's body as formatted text (ADR 0052).

`document.parse` reads what the notice template *means* - its fields, its
categories, its purposes. This reads how the prose *looks*, into the same model
a paste into the editor ends up in: emphasis, highlight, headings, alignment,
indents, lists, links and tables. Font, size and colour are not read; the
notice is shown in the product's own.

Word keeps formatting in layers - on the words, on the paragraph's style, on
the style that one is based on - so each question here walks up them until one
answers.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Iterator
from dataclasses import dataclass, field
from typing import Any, Final

from cmp.core.richtext import MAX_INDENT, MAX_SPAN, Block, Cell, Grid, Listing, Para, Run, numeral

#: One step of indent: Word's own default tab, half an inch, in points.
_INDENT_PT: Final = 36
_MAX_LEVEL: Final = 8
#: Word's name for a way of counting, and HTML's.
_KINDS: Final = {"lowerLetter": "a", "upperLetter": "A", "lowerRoman": "i", "upperRoman": "I"}


def _styles(style: Any) -> Iterator[Any]:
    seen = 0
    while style is not None and seen < 20:
        yield style
        style = getattr(style, "base_style", None)
        seen += 1


def _heading(paragraph: Any) -> int:
    for style in _styles(paragraph.style):
        name = (style.name or "").strip().lower()
        if name == "title":
            return 1
        if name == "subtitle":
            return 2
        if found := re.fullmatch(r"heading (\d)", name):
            return min(3, int(found.group(1)))
    return 0


def _alignment(paragraph: Any) -> str | None:
    from docx.enum.text import WD_ALIGN_PARAGRAPH as ALIGN

    names = {
        ALIGN.CENTER: "center",
        ALIGN.RIGHT: "right",
        ALIGN.JUSTIFY: "justify",
        ALIGN.JUSTIFY_LOW: "justify",
        ALIGN.JUSTIFY_MED: "justify",
        ALIGN.JUSTIFY_HI: "justify",
        ALIGN.DISTRIBUTE: "justify",
    }
    given = paragraph.alignment
    for style in _styles(paragraph.style):
        if given is not None:
            break
        given = style.paragraph_format.alignment
    return names.get(given) if given is not None else None


def _indent(paragraph: Any) -> int:
    given = paragraph.paragraph_format.left_indent
    for style in _styles(paragraph.style):
        if given is not None:
            break
        given = style.paragraph_format.left_indent
    return max(0, min(MAX_INDENT, round(given.pt / _INDENT_PT))) if given is not None else 0


def _on(run: Any, paragraph: Any, name: str, *, inherit: bool) -> bool:
    given = getattr(run.font, name)
    if given is None:
        for style in _styles(run.style):
            given = getattr(style.font, name, None)
            if given is not None:
                break
    if given is None and inherit:
        for style in _styles(paragraph.style):
            given = getattr(style.font, name, None)
            if given is not None:
                break
    # `underline` is an enumeration when it is not plain on or off; NONE is 0.
    return bool(given)


def _highlighted(run: Any) -> bool:
    from docx.enum.text import WD_COLOR_INDEX as COLOUR
    from docx.oxml.ns import qn

    if run.font.highlight_color not in (None, COLOUR.WHITE, COLOUR.INHERITED):
        return True
    # Shading behind the words is the other way Word paints them.
    props = run._element.rPr
    shade = props.find(qn("w:shd")) if props is not None else None
    fill = (shade.get(qn("w:fill")) or "auto").lower() if shade is not None else "auto"
    return fill not in {"auto", "ffffff"}


def _runs(paragraph: Any, *, heading: bool) -> list[Run]:
    out: list[Run] = []

    def add(run: Any, href: str | None) -> None:
        # Page breaks and the like come out as newlines of their own; a tab is
        # a gap between words here, not a position on a page.
        text = re.sub(r"[ \t\u00a0]+", " ", run.text)
        marks = set()
        # A heading is bold by being a heading.
        if not heading and _on(run, paragraph, "bold", inherit=True):
            marks.add("strong")
        if _on(run, paragraph, "italic", inherit=not heading):
            marks.add("em")
        if _on(run, paragraph, "underline", inherit=not heading) and not href:
            marks.add("u")
        if _on(run, paragraph, "strike", inherit=False):
            marks.add("s")
        if _highlighted(run):
            marks.add("mark")
        out.append(Run(text, frozenset(marks), href))

    for item in paragraph.iter_inner_content():
        if hasattr(item, "address"):  # a hyperlink
            address = item.url or None
            for run in item.runs:
                add(run, address)
        else:
            add(item, None)
    return out


# ---------------------------------------------------------------------- lists
class _Numbering:
    """Which list a paragraph is in, and where each list has counted to."""

    def __init__(self, doc: Any) -> None:
        from docx.oxml.ns import qn

        self._qn = qn
        self._formats: dict[tuple[str, int], str] = {}
        #: How a number is written out: `%1.`, `%1.%2`, `(%1)`.
        self._written: dict[tuple[str, int], str] = {}
        self._counts: dict[tuple[str, int], int] = {}
        try:
            root = doc.part.numbering_part.element
        except (KeyError, NotImplementedError, AttributeError):
            return
        levels: dict[str, dict[int, tuple[str, str]]] = {}
        for abstract in root.findall(qn("w:abstractNum")):
            held = levels.setdefault(abstract.get(qn("w:abstractNumId")), {})
            for level in abstract.findall(qn("w:lvl")):
                fmt = level.find(qn("w:numFmt"))
                text = level.find(qn("w:lvlText"))
                if fmt is not None:
                    held[int(level.get(qn("w:ilvl")))] = (
                        fmt.get(qn("w:val")),
                        (text.get(qn("w:val")) or "") if text is not None else "",
                    )
        for num in root.findall(qn("w:num")):
            ref = num.find(qn("w:abstractNumId"))
            if ref is not None:
                for ilvl, (fmt, text) in levels.get(ref.get(qn("w:val")), {}).items():
                    self._formats[(num.get(qn("w:numId")), ilvl)] = fmt
                    self._written[(num.get(qn("w:numId")), ilvl)] = text

    def of(self, paragraph: Any) -> tuple[str, int] | None:
        """`(list, level)`, or None for a paragraph in no list."""
        qn = self._qn
        sources = [paragraph._element.pPr]
        sources += [s.element.find(qn("w:pPr")) for s in _styles(paragraph.style)]
        num_id = level = None
        for props in sources:
            num = props.find(qn("w:numPr")) if props is not None else None
            if num is None:
                continue
            ilvl, held = num.find(qn("w:ilvl")), num.find(qn("w:numId"))
            if level is None and ilvl is not None:
                level = int(ilvl.get(qn("w:val")))
            if num_id is None and held is not None:
                num_id = held.get(qn("w:val"))
        if num_id is None or num_id == "0":  # 0 takes a paragraph out of its style's list
            return None
        return num_id, min(level or 0, _MAX_LEVEL)

    def ordered(self, where: tuple[str, int]) -> bool:
        return self._formats.get(where, "bullet") not in {"bullet", "none"}

    def kind(self, where: tuple[str, int]) -> str:
        return _KINDS.get(self._formats.get(where, ""), "1")

    def written(self, where: tuple[str, int]) -> str:
        """A numbered heading's number, as Word prints it: `2.1`. A heading is
        not a list item here, so its number is kept as words."""
        num_id, _ = where
        self.count(where)

        def number(found: re.Match[str]) -> str:
            at = (num_id, int(found.group(1)) - 1)
            return numeral(self._counts.get(at, 1), self.kind(at))

        return re.sub(r"%(\d)", number, self._written.get(where, ""))

    def count(self, where: tuple[str, int]) -> int:
        """The number this item carries; the levels under it start again."""
        num_id, level = where
        for key in [k for k in self._counts if k[0] == num_id and k[1] > level]:
            del self._counts[key]
        self._counts[where] = self._counts.get(where, 0) + 1
        return self._counts[where]


@dataclass(slots=True)
class _Item:
    level: int
    ordered: bool
    number: int
    kind: str
    para: Para


@dataclass(slots=True)
class _Open:
    level: int
    ordered: bool
    start: int
    kind: str
    items: list[list[Block]] = field(default_factory=list)

    def close(self) -> Listing:
        return Listing(
            tuple(tuple(i) for i in self.items),
            ordered=self.ordered,
            start=self.start,
            kind=self.kind,
        )


def nest(items: Iterable[_Item]) -> list[Block]:
    """A run of list paragraphs, each with its level, as lists inside lists."""
    out: list[Block] = []
    stack: list[_Open] = []

    def close() -> None:
        done = stack.pop()
        if stack:
            stack[-1].items[-1].append(done.close())
        else:
            out.append(done.close())

    for item in items:
        while stack and (
            stack[-1].level > item.level
            or (stack[-1].level == item.level and stack[-1].ordered != item.ordered)
        ):
            close()
        if not stack or stack[-1].level < item.level:
            start = item.number if item.ordered else 1
            stack.append(_Open(item.level, item.ordered, start, item.kind))
        stack[-1].items.append([item.para])
    while stack:
        close()
    return out


# ----------------------------------------------------------------------- body
def _grid(table: Any, numbering: _Numbering) -> Grid:
    from docx.oxml.ns import qn
    from docx.table import _Cell

    @dataclass(slots=True)
    class Held:
        blocks: tuple[Block, ...]
        head: bool
        colspan: int
        rowspan: int = 1

    rows: list[list[Held]] = []
    #: Column -> the cell a vertical merge there started in.
    above: dict[int, Held] = {}
    for tr in table._tbl.tr_lst:
        props = tr.trPr
        head = props is not None and props.find(qn("w:tblHeader")) is not None
        row: list[Held] = []
        for tc in tr.tc_lst:
            at = tc.grid_offset
            if tc.vMerge == "continue" and at in above:
                above[at].rowspan = min(MAX_SPAN, above[at].rowspan + 1)
                continue
            cell = _Cell(tc, table)
            held = Held(
                tuple(_body(cell.iter_inner_content(), numbering)),
                head,
                min(MAX_SPAN, max(1, tc.grid_span)),
            )
            row.append(held)
            if tc.vMerge == "restart":
                above[at] = held
            else:
                above.pop(at, None)
        if row:
            rows.append(row)
    return Grid(
        tuple(
            tuple(Cell(h.blocks, head=h.head, colspan=h.colspan, rowspan=h.rowspan) for h in row)
            for row in rows
        )
    )


def _body(items: Iterable[Any], numbering: _Numbering) -> list[Block]:
    out: list[Block] = []
    listed: list[_Item] = []

    def flush() -> None:
        out.extend(nest(listed))
        listed.clear()

    for item in items:
        if hasattr(item, "rows"):
            flush()
            out.append(_grid(item, numbering))
            continue
        level = _heading(item)
        runs = tuple(_runs(item, heading=bool(level)))
        if not "".join(r.text for r in runs).strip():
            continue
        where = numbering.of(item)
        if where and level:
            if numbering.ordered(where) and (number := numbering.written(where)):
                runs = (Run(f"{number} "), *runs)
        elif where:
            listed.append(
                _Item(
                    level=where[1],
                    ordered=numbering.ordered(where),
                    number=numbering.count(where),
                    kind=numbering.kind(where),
                    para=Para(runs, align=_alignment(item)),
                )
            )
            continue
        flush()
        out.append(Para(runs, level=level, align=_alignment(item), indent=_indent(item)))
    flush()
    return out


def read(doc: Any, items: Iterable[Any]) -> list[Block]:
    """The given paragraphs and tables of `doc`, in order. Blank paragraphs are
    spacing, and the notice has its own."""
    return _body(items, _Numbering(doc))
