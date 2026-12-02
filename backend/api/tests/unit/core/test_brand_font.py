"""The brand typeface, configurable and off until set (SPARC, 2026-12-02).

Emails name it first and fall back to the system font; PDFs embed its files
when both are given and exist, else Noto as before; a setting that cannot work
stops startup rather than the first PDF.
"""

from __future__ import annotations

import shutil
from datetime import UTC, datetime
from pathlib import Path

import pytest
from pydantic import ValidationError

from cmp.core.config import Settings, settings
from cmp.infrastructure import pdf
from cmp.infrastructure.email import layout

DEJAVU = Path("/usr/share/fonts/truetype/dejavu")


def _local(**kw: object) -> Settings:
    return Settings(_env_file=None, **kw)


def test_off_until_named() -> None:
    s = _local()
    assert s.brand_font_family == "" and s.pdf_font_regular == "" and s.pdf_font_bold == ""


def test_the_family_is_a_plain_name() -> None:
    assert _local(brand_font_family=" SamsungOne ").brand_font_family == "SamsungOne"
    for bad in ("Samsung'; x", "a;b", "<b>", "x" * 65):
        with pytest.raises(ValidationError, match="BRAND_FONT_FAMILY"):
            _local(brand_font_family=bad)


def test_emails_name_the_brand_first_and_keep_the_system_font(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "brand_font_family", "")
    assert layout._font() == layout.SYSTEM_FONT
    monkeypatch.setattr(settings, "brand_font_family", "SamsungOne")
    assert layout._font() == f"'SamsungOne', {layout.SYSTEM_FONT}"


def test_pdf_fonts_come_together_and_must_exist(tmp_path: Path) -> None:
    regular = tmp_path / "Brand-Regular.ttf"
    regular.write_bytes(b"x")
    with pytest.raises(ValidationError, match="set together"):
        _local(pdf_font_regular=str(regular))
    with pytest.raises(ValidationError, match="no such file"):
        _local(pdf_font_regular=str(regular), pdf_font_bold=str(tmp_path / "missing.ttf"))
    woff = tmp_path / "Brand-Bold.woff2"
    woff.write_bytes(b"x")
    with pytest.raises(ValidationError, match=r"\.ttf or \.otf"):
        _local(pdf_font_regular=str(regular), pdf_font_bold=str(woff))


def _render() -> bytes:
    pdf._font_files.cache_clear()
    try:
        return pdf.render(
            pdf.Document(
                title="SPARC report",
                blocks=[pdf.Paragraph("Consent recorded.")],
                created_at=datetime(2026, 12, 2, tzinfo=UTC),
            )
        )
    finally:
        pdf._font_files.cache_clear()


@pytest.mark.skipif(not (DEJAVU / "DejaVuSans.ttf").is_file(), reason="no stand-in font here")
def test_pdfs_embed_the_brand_files_when_given(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # DejaVu stands in for the licensed brand files.
    regular = shutil.copy(DEJAVU / "DejaVuSans.ttf", tmp_path / "Brand-Regular.ttf")
    bold = shutil.copy(DEJAVU / "DejaVuSans-Bold.ttf", tmp_path / "Brand-Bold.ttf")
    assert b"DejaVu" not in _render()

    monkeypatch.setattr(settings, "pdf_font_regular", str(regular))
    monkeypatch.setattr(settings, "pdf_font_bold", str(bold))
    assert b"DejaVu" in _render()
