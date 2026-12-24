"""A formatted text laid out on PDF pages (ADR 0052).

fpdf2 sets a paragraph in one style, or in its own Markdown; neither carries a
highlight, a justified line and a link inside one sentence, and a consent record
has to show the notice the way the person saw it. So this breaks lines itself:
words are measured in the face they will be printed in, put on lines, and drawn.

Words are never broken between scripts' joined letters: a piece is always a
whole word in one style, which is what the shaping engine needs to be given.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from typing import Final

from fpdf import FPDF

from cmp.core.richtext import Block, Grid, Listing, Para, Run

Colour = tuple[int, int, int]

_SIZE: Final = 9.0
#: Heading 1 to 3, in points.
_HEADINGS: Final = {1: 13.0, 2: 11.5, 3: 10.0}
_LEADING: Final = 0.53  # millimetres of line per point of type
_PT: Final = 0.3528  # millimetres in a point
_INDENT: Final = 6.0
_LIST: Final = 5.5
_GAP: Final = 1.6
_PAD: Final = 4.0
_CELL_PAD: Final = 1.6
_HIGHLIGHT: Final[Colour] = (255, 236, 130)
_LINK: Final[Colour] = (31, 92, 158)


@dataclass(slots=True)
class _Piece:
    text: str
    marks: frozenset[str]
    href: str | None
    size: float
    width: float = 0.0
    x: float = 0.0


@dataclass(slots=True)
class _Line:
    height: float
    pieces: list[_Piece] = field(default_factory=list)


@dataclass(slots=True)
class _Row:
    """One table row: each cell's own lines, at its own place."""

    cells: list[tuple[float, float, list[_Line]]]
    #: Where the rule above it runs; a cell continuing from above has none.
    ruled: list[tuple[float, float]]
    bounds: list[float]


class _Layout:
    def __init__(self, pdf: FPDF, family: str) -> None:
        self.pdf = pdf
        self.family = family

    def face(self, piece: _Piece) -> None:
        style = ("B" if "strong" in piece.marks else "") + ("I" if "em" in piece.marks else "")
        self.pdf.set_font(self.family, style, piece.size)

    def measure(self, piece: _Piece) -> _Piece:
        self.face(piece)
        piece.width = self.pdf.get_string_width(piece.text) if piece.text else 0.0
        return piece

    # ------------------------------------------------------------ paragraphs
    def _words(self, runs: Iterable[Run], size: float, bold: bool) -> list[list[list[_Piece]]]:
        """Lines as written, each a list of words, each word its pieces: a word
        half in bold is two pieces that may not be parted."""
        lines: list[list[list[_Piece]]] = [[]]
        joined = False
        for run in runs:
            marks = run.marks | {"strong"} if bold else run.marks
            for n, part in enumerate(run.text.split("\n")):
                if n:
                    lines.append([])
                    joined = False
                for m, word in enumerate(part.split(" ")):
                    if m:
                        joined = False
                    if not word:
                        continue
                    piece = self.measure(_Piece(word, marks, run.href, size))
                    if joined:
                        lines[-1][-1].append(piece)
                    else:
                        lines[-1].append([piece])
                    joined = True
        return lines

    def _fit(self, word: list[_Piece], width: float) -> list[list[_Piece]]:
        """A word wider than the line - a web address - cut where it must be."""
        if sum(p.width for p in word) <= width:
            return [word]
        out: list[list[_Piece]] = [[]]
        used = 0.0
        for piece in word:
            taken = ""
            for char in piece.text:
                self.face(piece)
                grown = self.pdf.get_string_width(taken + char)
                if taken and used + grown > width:
                    out[-1].append(self.measure(_Piece(taken, piece.marks, piece.href, piece.size)))
                    out.append([])
                    used, taken = 0.0, char
                else:
                    taken += char
            last = self.measure(_Piece(taken, piece.marks, piece.href, piece.size))
            out[-1].append(last)
            used += last.width
        return out

    def para(self, para: Para, x: float, width: float) -> list[_Line]:
        size = _HEADINGS.get(para.level, _SIZE)
        x += para.indent * _INDENT
        width = max(20.0, width - para.indent * _INDENT)
        height = size * _LEADING
        space = self.measure(_Piece(" ", frozenset(), None, size)).width
        out: list[_Line] = []
        for written in self._words(para.runs, size, bool(para.level)):
            words = [part for word in written for part in self._fit(word, width)]
            line: list[list[_Piece]] = []
            used = 0.0
            for word in words:
                wide = sum(p.width for p in word)
                if line and used + space + wide > width + 0.01:
                    out.append(self._set(line, x, width, space, height, para.align, last=False))
                    line, used = [], 0.0
                used += wide + (space if line else 0)
                line.append(word)
            out.append(self._set(line, x, width, space, height, para.align, last=True))
        return out

    def _set(
        self,
        words: list[list[_Piece]],
        x: float,
        width: float,
        space: float,
        height: float,
        align: str | None,
        *,
        last: bool,
    ) -> _Line:
        used = sum(p.width for word in words for p in word) + space * max(0, len(words) - 1)
        if align == "center":
            x += (width - used) / 2
        elif align == "right":
            x += width - used
        elif align == "justify" and not last and len(words) > 1:
            space += (width - used) / (len(words) - 1)
        pieces = []
        for word in words:
            for piece in word:
                piece.x = x
                x += piece.width
                pieces.append(piece)
            x += space
        return _Line(height, pieces)

    # ---------------------------------------------------------------- blocks
    def blocks(
        self, blocks: Sequence[Block], x: float, width: float, *, nested: bool = False
    ) -> list[_Line | _Row]:
        out: list[_Line | _Row] = []
        for n, block in enumerate(blocks):
            if n:
                out.append(_Line(_GAP if not nested else _GAP / 2))
            if isinstance(block, Para):
                if block.level and n:
                    out.append(_Line(_GAP))
                out += self.para(block, x, width)
            elif isinstance(block, Listing):
                out += self.listing(block, x, width)
            elif nested:
                # A table inside a list or a cell: its rows as lines of words.
                for row in block.rows:
                    words = " | ".join(" ".join(_words_of(c.blocks)) for c in row)
                    out += self.para(Para((Run(words),)), x, width)
            else:
                out += self.grid(block, x, width)
        return out

    def listing(self, block: Listing, x: float, width: float) -> list[_Line | _Row]:
        out: list[_Line | _Row] = []
        marks = block.marks() if block.ordered else ["•"] * len(block.items)
        measured = [self.measure(_Piece(m, frozenset(), None, _SIZE)) for m in marks]
        step = max(_LIST, max(p.width for p in measured) + 1.8)
        for n, item in enumerate(block.items):
            if n:
                out.append(_Line(_GAP / 2))
            inside = self.blocks(item, x + step, width - step, nested=True)
            first = inside[0] if inside else None
            if isinstance(first, _Line) and first.pieces:
                measured[n].x = x + step - 1.8 - measured[n].width
                first.pieces.insert(0, measured[n])
            out += inside
        return out

    def grid(self, block: Grid, x: float, width: float) -> list[_Line | _Row]:
        placed: list[list[tuple[int, int, list[_Line]]]] = []
        starts: list[list[tuple[int, int, Sequence[Block], bool]]] = []
        held: dict[int, int] = {}
        for row in block.rows:
            at = 0
            cells: list[tuple[int, int, Sequence[Block], bool]] = []
            for cell in row:
                while held.get(at, 0) > 0:
                    at += 1
                cells.append((at, cell.colspan, cell.blocks, cell.head))
                for column in range(at, at + cell.colspan):
                    held[column] = cell.rowspan
                at += cell.colspan
            starts.append(cells)
            held = {c: n - 1 for c, n in held.items() if n > 1}
        columns = max((at + span for cells in starts for at, span, _, _ in cells), default=1)
        weight = [6.0] * columns
        for cells in starts:
            for at, span, inside, _ in cells:
                if span == 1:
                    long = sum(len(w) + 1 for w in _words_of(inside))
                    weight[at] = max(weight[at], min(45.0, float(long)))
        edges = [x]
        for w in weight:
            edges.append(edges[-1] + width * w / sum(weight))
        for cells in starts:
            line = []
            for at, span, inside, head in cells:
                left = edges[at] + _CELL_PAD
                wide = edges[at + span] - edges[at] - 2 * _CELL_PAD
                shown = [_bold(b) for b in inside] if head else inside
                laid = self.blocks(shown, left, wide, nested=True)
                line.append((at, span, [x for x in laid if isinstance(x, _Line)]))
            placed.append(line)
        return [
            _Row(
                [(edges[at], edges[at + span], lines) for at, span, lines in cells],
                [(edges[at], edges[at + span]) for at, span, _ in cells],
                [edges[0], edges[-1]],
            )
            for cells in placed
        ]


def _bold(block: Block) -> Block:
    if not isinstance(block, Para):
        return block
    runs = tuple(Run(r.text, r.marks | {"strong"}, r.href) for r in block.runs)
    return Para(runs, block.level, block.align, block.indent)


def _words_of(blocks: Iterable[Block]) -> list[str]:
    out: list[str] = []
    for block in blocks:
        if isinstance(block, Para):
            out += block.text.split()
        elif isinstance(block, Listing):
            for item in block.items:
                out += _words_of(item)
        else:
            for row in block.rows:
                for cell in row:
                    out += _words_of(cell.blocks)
    return out


# -------------------------------------------------------------------- drawing
class _Pen:
    def __init__(self, layout: _Layout, *, ink: Colour, panel: Colour, rule: Colour) -> None:
        self.layout, self.pdf = layout, layout.pdf
        self.ink, self.panel, self.rule = ink, panel, rule
        self.left = self.pdf.l_margin
        self.wide = self.pdf.w - self.pdf.l_margin - self.pdf.r_margin

    def room(self) -> float:
        return float(self.pdf.page_break_trigger - self.pdf.get_y())

    def paper(self, height: float) -> None:
        """The panel behind what is about to be drawn, on whichever page."""
        self.pdf.set_fill_color(*self.panel)
        self.pdf.rect(self.left, self.pdf.get_y(), self.wide, height + 0.05, style="F")

    def line(self, line: _Line, y: float) -> None:
        pdf = self.pdf
        for n, piece in enumerate(line.pieces):
            after = line.pieces[n + 1] if n + 1 < len(line.pieces) else None

            def reach(mark: str, piece: _Piece = piece, after: _Piece | None = after) -> float:
                # A mark runs on through the space to the next word it covers.
                end = piece.x + piece.width
                return after.x if after and mark in after.marks else end

            if "mark" in piece.marks:
                pdf.set_fill_color(*_HIGHLIGHT)
                pdf.rect(piece.x, y + 0.3, reach("mark") - piece.x, line.height - 0.6, style="F")
        for n, piece in enumerate(line.pieces):
            after = line.pieces[n + 1] if n + 1 < len(line.pieces) else None
            colour = _LINK if piece.href else self.ink
            self.layout.face(piece)
            pdf.set_text_color(*colour)
            pdf.set_xy(piece.x, y)
            pdf.c_margin = 0
            pdf.cell(piece.width, line.height, piece.text, link=piece.href or "")
            pdf.set_draw_color(*colour)
            pdf.set_line_width(0.2)
            base = y + line.height / 2 + piece.size * _PT * 0.3
            end = piece.x + piece.width
            if "u" in piece.marks or piece.href:
                on = after and (
                    (piece.href and after.href == piece.href)
                    or (not piece.href and not after.href and "u" in after.marks)
                )
                pdf.line(piece.x, base + 0.7, after.x if on and after else end, base + 0.7)
            if "s" in piece.marks:
                middle = base - piece.size * _PT * 0.25
                on = after and "s" in after.marks
                pdf.line(piece.x, middle, after.x if on and after else end, middle)

    def row(self, row: _Row) -> None:
        pdf = self.pdf
        left = [list(lines) for _, _, lines in row.cells]
        first = True
        while first or any(left):
            tallest = max((sum(x.height for x in lines) for lines in left), default=0.0)
            smallest = max((lines[0].height for lines in left if lines), default=0.0)
            fits = self.room() - 2 * _CELL_PAD
            # A row that would fit on a page of its own is not cut.
            page = pdf.page_break_trigger - pdf.t_margin - 2 * _CELL_PAD
            if fits < smallest or (first and fits < tallest <= page):
                pdf.add_page()
                fits = self.room() - 2 * _CELL_PAD
            taken: list[list[_Line]] = []
            for lines in left:
                part: list[_Line] = []
                used = 0.0
                while lines and (not part or used + lines[0].height <= fits):
                    used += lines[0].height
                    part.append(lines.pop(0))
                taken.append(part)
            height = max((sum(x.height for x in part) for part in taken), default=0.0)
            height += 2 * _CELL_PAD
            top = pdf.get_y()
            self.paper(height)
            for part in taken:
                y = top + _CELL_PAD
                for line in part:
                    self.line(line, y)
                    y += line.height
            pdf.set_draw_color(*self.rule)
            pdf.set_line_width(0.25)
            for start, end in row.ruled if first else [(row.bounds[0], row.bounds[1])]:
                pdf.line(start, top, end, top)
            for start, end, _ in row.cells:
                pdf.line(start, top, start, top + height)
                pdf.line(end, top, end, top + height)
            for edge in row.bounds:
                pdf.line(edge, top, edge, top + height)
            pdf.set_xy(self.left, top + height)
            first = False


def draw(
    pdf: FPDF,
    blocks: Sequence[Block],
    *,
    family: str,
    ink: Colour,
    panel: Colour,
    rule: Colour,
) -> None:
    """The text in a panel that runs on across pages, so a long notice is
    visibly one quotation."""
    margin = pdf.c_margin
    layout = _Layout(pdf, family)
    pen = _Pen(layout, ink=ink, panel=panel, rule=rule)
    laid = layout.blocks(blocks, pen.left + _PAD, pen.wide - 2 * _PAD)
    pen.paper(3)
    pdf.set_xy(pen.left, pdf.get_y() + 3)
    for n, item in enumerate(laid):
        if isinstance(item, _Row):
            pen.row(item)
            if n + 1 == len(laid) or not isinstance(laid[n + 1], _Row):
                pdf.set_draw_color(*rule)
                pdf.line(item.bounds[0], pdf.get_y(), item.bounds[1], pdf.get_y())
            continue
        if item.height > pen.room():
            pdf.add_page()
        top = pdf.get_y()
        pen.paper(item.height)
        pen.line(item, top)
        pdf.set_xy(pen.left, top + item.height)
    pen.paper(3)
    pdf.c_margin = margin
    pdf.set_xy(pen.left, pdf.get_y() + 6)
