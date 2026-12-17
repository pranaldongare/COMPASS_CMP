"""A notice's wording out of a PDF or a text file (testing, 2026-12-11).

The Word template carries structure - a header block, the data categories, a
purpose table - and `document.parse` reads all of it. A PDF or a text file
carries only the words. So this reads only the words, and says so: they become
the notice's English text in the composing form, and the links, the contact and
the purposes are filled in there by the Privacy Office, as for any notice they
write. Nothing is inferred from the prose; a purpose guessed out of a sentence
would be a register row nobody wrote.

**Nothing here touches the database**, like `document.parse`.

A PDF with no text layer - a scan - is refused rather than returned empty:
an empty rendition would look like a successful read of a notice that says
nothing.
"""

from __future__ import annotations

import io
import re
from dataclasses import dataclass, field

from cmp.core.errors import ValidationFailed

_TOKEN = re.compile(r"\{\{[A-Z0-9_]+\}\}")

#: Fewer readable characters than this per page is a scan with a stray word or
#: page number on it, not a notice.
_MIN_CHARS_PER_PAGE = 40


@dataclass
class PlainText:
    text: str
    kind: str  # "pdf" | "text"
    pages: int | None = None
    warnings: list[str] = field(default_factory=list)


def kind_of(payload: bytes, filename: str | None) -> str | None:
    """`pdf`, `text`, or None for anything else. By content first."""
    if payload.startswith(b"%PDF-"):
        return "pdf"
    name = (filename or "").lower()
    if name.endswith((".txt", ".text")):
        return "text"
    return None


def _tidy(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n").replace("\u00a0", " ")
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _from_text(payload: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-16"):
        try:
            text = payload.decode(encoding)
        except UnicodeDecodeError:
            continue
        if "\x00" not in text:
            return text
    raise ValidationFailed(
        "This text file is not UTF-8. Save it as UTF-8 (or as a .docx) and upload again.",
        field="document",
    )


def _from_pdf(payload: bytes) -> tuple[str, int]:
    from pypdf import PdfReader

    try:
        reader = PdfReader(io.BytesIO(payload))
        # A PDF restricted only by an owner password (Word's "restrict
        # editing" export) opens with an empty user password; only one that
        # needs a password to open is refused.
        if reader.is_encrypted and not reader.decrypt(""):
            raise ValidationFailed(
                "This PDF is password-protected. Upload an unprotected copy.",
                field="document",
            )
        pages = [page.extract_text() or "" for page in reader.pages]
    except ValidationFailed:
        raise
    except Exception as exc:
        # pypdf raises more than PdfReadError on a broken file (RecursionError,
        # AssertionError, zlib errors): every one of them is a file that
        # cannot be read, not a fault of the platform.
        raise ValidationFailed(
            "This PDF could not be read. Export it again from the program that made it.",
            field="document",
        ) from exc
    return "\n\n".join(p.strip() for p in pages), len(pages)


def extract(payload: bytes, filename: str | None) -> PlainText:
    kind = kind_of(payload, filename)
    if kind is None:
        raise ValidationFailed(
            "Upload a PDF or a .txt file here, or the .docx notice template.",
            field="document",
        )
    if kind == "pdf":
        raw, pages = _from_pdf(payload)
        text = _tidy(raw)
        if len(text) < _MIN_CHARS_PER_PAGE * max(pages, 1):
            raise ValidationFailed(
                "This PDF has no readable text - it looks like a scan. Upload the "
                "original document, or a PDF exported from it, rather than a scan.",
                field="document",
                code="no_text_layer",
            )
        result = PlainText(text=text, kind=kind, pages=pages)
        result.warnings.append(
            "Line breaks and columns in a PDF do not always survive extraction. "
            "Read the text through against the original before saving."
        )
    else:
        text = _tidy(_from_text(payload))
        if not text:
            raise ValidationFailed("The file is empty.", field="document")
        result = PlainText(text=text, kind=kind)

    leftover = sorted(set(_TOKEN.findall(text)))
    if leftover:
        result.warnings.append(
            f"{len(leftover)} placeholder(s) are still unfilled: {', '.join(leftover[:6])}. "
            "Fill them in before publishing."
        )
    return result
