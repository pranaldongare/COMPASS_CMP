"""A notice's wording out of a PDF or a text file (testing, 2026-12-11)."""

from __future__ import annotations

import io

import pytest
from fpdf import FPDF
from pypdf import PdfWriter

from cmp.core.errors import ValidationFailed
from cmp.domain.notices import plain

WORDING = (
    "Notice of collection. Samsung R&D Institute collects your heart rate and step "
    "count to evaluate a fitness feature. You may withdraw consent at any time at "
    "https://www.samsungsparc.com, and complain to the Data Protection Board."
)


def _pdf(text: str) -> bytes:
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("helvetica", size=11)
    pdf.multi_cell(0, 6, text)
    return bytes(pdf.output())


def _scan() -> bytes:
    writer = PdfWriter()
    writer.add_blank_page(width=595, height=842)
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


def test_a_pdf_gives_its_words() -> None:
    read = plain.extract(_pdf(WORDING), "notice.pdf")
    assert read.kind == "pdf"
    assert read.pages == 1
    assert "heart rate" in read.text
    assert "samsungsparc.com" in read.text


def test_a_pdf_is_known_by_its_content_not_its_name() -> None:
    assert plain.extract(_pdf(WORDING), "notice.docx").kind == "pdf"


def test_a_scan_is_refused_rather_than_read_as_empty() -> None:
    with pytest.raises(ValidationFailed) as raised:
        plain.extract(_scan(), "scan.pdf")
    assert raised.value.code == "no_text_layer"


def test_a_text_file_with_a_bom_and_windows_line_ends() -> None:
    payload = ("﻿" + WORDING.replace(". ", ".\r\n\r\n\r\n")).encode("utf-8")
    read = plain.extract(payload, "notice.txt")
    assert read.kind == "text"
    assert not read.text.startswith("﻿")
    assert "\r" not in read.text and "\n\n\n" not in read.text


def test_a_placeholder_is_warned_about() -> None:
    read = plain.extract(f"{WORDING} Run by {{{{PARTNER_NAME}}}}.".encode(), "n.txt")
    assert any("PARTNER_NAME" in w for w in read.warnings)


def test_anything_else_is_refused() -> None:
    with pytest.raises(ValidationFailed):
        plain.extract(b"\x89PNG\r\n\x1a\n....", "notice.png")
    with pytest.raises(ValidationFailed):
        plain.extract(b"   \n ", "empty.txt")


def _encrypted(user_password: str) -> bytes:
    from pypdf import PdfReader

    writer = PdfWriter(clone_from=PdfReader(io.BytesIO(_pdf(WORDING))))
    writer.encrypt(user_password=user_password, owner_password="owner", algorithm="RC4-128")
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


def test_a_pdf_restricted_only_for_editing_is_read() -> None:
    """Word's "restrict editing" export: an owner password, no password to open."""
    assert "heart rate" in plain.extract(_encrypted(""), "notice.pdf").text


def test_a_pdf_that_needs_a_password_to_open_is_refused() -> None:
    with pytest.raises(ValidationFailed, match="password-protected"):
        plain.extract(_encrypted("secret"), "notice.pdf")


def test_a_broken_pdf_is_the_uploaders_problem_not_a_500() -> None:
    with pytest.raises(ValidationFailed):
        plain.extract(_pdf(WORDING)[:300], "notice.pdf")
