"""A Word document's formatting comes with its words (ADR 0052)."""

from __future__ import annotations

from typing import Any

import docx
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_COLOR_INDEX
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt

from cmp.core import richtext
from cmp.domain.notices import word


def _read(doc: Any) -> str:
    return richtext.store(word.read(doc, doc.iter_inner_content()))


def test_emphasis_highlight_alignment_and_indent() -> None:
    doc = docx.Document()
    p = doc.add_paragraph("We take ")
    p.add_run("your video").bold = True
    p.add_run(", ")
    p.add_run("with care").italic = True
    p.add_run(" ")
    p.add_run("underlined").underline = True
    p.add_run(" ")
    p.add_run("seen").font.highlight_color = WD_COLOR_INDEX.YELLOW
    centred = doc.add_paragraph("Middle")
    centred.alignment = WD_ALIGN_PARAGRAPH.CENTER
    inset = doc.add_paragraph("In")
    inset.paragraph_format.left_indent = Pt(72)
    assert _read(doc) == (
        "<p>We take <strong>your video</strong>, <em>with care</em> <u>underlined</u> "
        '<mark>seen</mark></p><p data-align="center">Middle</p><p data-indent="2">In</p>'
    )


def test_formatting_that_comes_from_a_style() -> None:
    doc = docx.Document()
    style = doc.styles.add_style("Strong centre", 1)
    style.font.bold = True
    style.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
    child = doc.styles.add_style("Its child", 1)
    child.base_style = style
    p = doc.add_paragraph("All of it ", style="Its child")
    p.add_run("but this").bold = False
    assert _read(doc) == '<p data-align="center"><strong>All of it </strong>but this</p>'


def test_headings_are_not_also_bold() -> None:
    doc = docx.Document()
    doc.add_heading("The notice", 0)
    doc.add_heading("Why", 1)
    doc.add_heading("Deep", 5)
    assert _read(doc) == "<h1>The notice</h1><h1>Why</h1><h3>Deep</h3>"


def test_lists_nest_and_a_broken_list_goes_on_counting() -> None:
    doc = docx.Document()
    doc.add_paragraph("one", style="List Number")
    deeper = doc.add_paragraph("under", style="List Bullet")
    num = deeper._p.get_or_add_pPr().get_or_add_numPr()
    num.get_or_add_ilvl().val = 1
    doc.add_paragraph("between")
    doc.add_paragraph("two", style="List Number")
    assert _read(doc) == (
        "<ol><li><p>one</p><ul><li><p>under</p></li></ul></li></ol><p>between</p>"
        '<ol start="2"><li><p>two</p></li></ol>'
    )


def test_a_table_keeps_its_merged_cells() -> None:
    doc = docx.Document()
    table = doc.add_table(rows=3, cols=3)
    for r, row in enumerate(table.rows):
        for c, cell in enumerate(row.cells):
            cell.text = f"{r}{c}"
    head = table.rows[0]._tr.get_or_add_trPr()
    head.append(OxmlElement("w:tblHeader"))
    table.cell(0, 1).merge(table.cell(0, 2)).text = "wide"
    table.cell(1, 0).merge(table.cell(2, 0)).text = "tall"
    assert _read(doc) == (
        '<table><tr><th><p>00</p></th><th colspan="2"><p>wide</p></th></tr>'
        '<tr><td rowspan="2"><p>tall</p></td><td><p>11</p></td><td><p>12</p></td></tr>'
        "<tr><td><p>21</p></td><td><p>22</p></td></tr></table>"
    )


def test_a_link_keeps_its_address() -> None:
    doc = docx.Document()
    p = doc.add_paragraph("See ")
    link = OxmlElement("w:hyperlink")
    link.set(
        qn("r:id"),
        doc.part.relate_to(
            "https://www.example.org",
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
            is_external=True,
        ),
    )
    run = OxmlElement("w:r")
    text = OxmlElement("w:t")
    text.text = "our site"
    run.append(text)
    link.append(run)
    p._p.append(link)
    assert _read(doc) == '<p>See <a href="https://www.example.org">our site</a></p>'


def test_a_document_with_no_formatting_is_plain_text() -> None:
    doc = docx.Document()
    doc.add_paragraph("One")
    doc.add_paragraph("")
    doc.add_paragraph("Two")
    assert _read(doc) == "One\n\nTwo"
