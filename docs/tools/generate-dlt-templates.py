"""Write the TRAI DLT registration pack for every text the application sends.

    backend/api/.venv/bin/python docs/tools/generate-dlt-templates.py
    node docs/tools/dlt-pdf.js     # the PDF, from the HTML this writes

Reads `cmp.core.messages.CATALOGUE`, so what is registered is exactly what is
sent. Each `{name}` becomes a typed DLT tag; the brand is fixed text. Writes,
under docs/sms/dlt/:

* SPARC-DLT-SMS-Templates.xlsx - one row per template, for the operator's
  bulk upload or for copying field by field; a notes sheet and the links to
  whitelist.
* SPARC-DLT-SMS-Templates.docx and .html (the PDF is printed from the HTML).

Refuses to write if a template breaks a DLT rule it can check: two variables
side by side, an untyped variable, or a sample value over its tag's limit.
"""

from __future__ import annotations

import html
import re
import sys
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend" / "api" / "src"))

from cmp.core.messages import CATALOGUE, Channel, render_text  # noqa: E402
from cmp.infrastructure.messaging import clamp_sms_values  # noqa: E402

OUT = ROOT / "docs" / "sms" / "dlt"
BRAND = "SPARC"
STEM = "SPARC-DLT-SMS-Templates"

NUMERIC = frozenset({"code", "minutes", "hours", "purpose_count"})
LIMITS = {"numeric": 40, "alphanumeric": 40, "url": 120}

#: What the operator's form asks for, the same for every template.
TEMPLATE_TYPE = "Service Implicit"
CONTENT_TYPE = "Text"
CATEGORY = "Choose on the portal (see notes)"


def tag_of(name: str) -> str:
    if name in NUMERIC:
        return "numeric"
    if name.endswith(("url", "link")):
        return "url"
    return "alphanumeric"


@dataclass
class Row:
    n: int
    name: str
    title: str
    group: str
    to: str
    app: str
    dlt: str
    variables: list[tuple[str, str, str]]  # (tag, name, description)
    sample: str


def rows() -> list[Row]:
    out: list[Row] = []
    problems: list[str] = []
    texts = [j for j in CATALOGUE if Channel.SMS in j.channels]
    for n, j in enumerate(texts, 1):
        assert j.sms_body is not None
        app = j.sms_body
        described = {v.name: v.description for v in j.variables}
        used: list[str] = []

        def to_tag(m: re.Match[str], used: list[str] = used) -> str:
            name = m.group(1)
            if name == "organisation":
                return BRAND
            used.append(name)
            return "{#" + tag_of(name) + "#}"

        dlt = re.sub(r"\{(\w+)\}", to_tag, app)
        if re.search(r"#\}\s*\{#", dlt):
            problems.append(f"{j.key.value}: two variables side by side")
        samples = clamp_sms_values({**j.samples, "organisation": BRAND})
        for name in used:
            if len(str(samples.get(name, ""))) > LIMITS[tag_of(name)]:
                problems.append(f"{j.key.value}: the sample for {name} is over its limit")
        seen: dict[str, None] = dict.fromkeys(used)
        out.append(
            Row(
                n=n,
                name=j.key.value,
                title=j.title,
                group=j.group,
                to=j.to,
                app=app,
                dlt=dlt,
                variables=[(tag_of(v), v, described.get(v, "")) for v in seen],
                sample=render_text(app, samples),
            )
        )
    if problems:
        raise SystemExit("not written:\n  " + "\n  ".join(problems))
    return out


NOTES: list[tuple[str, str]] = [
    (
        "Who registers",
        "The principal entity (the organisation) on the operator's DLT portal (Jio, Airtel, "
        "Vi or BSNL; registration on one is shared with all). The entity ID it was given is "
        "needed for every template.",
    ),
    (
        "Template type",
        "Service Implicit for all 30. The Transactional type is for banks' OTPs; an OTP or "
        "alert from any other organisation is registered as Service Implicit. None of these "
        "texts is promotional.",
    ),
    (
        "Header (sender ID)",
        "Left blank: fill in the six-letter header registered for SPARC (for example SPARCI) "
        "on every row. Use one header for all 30 so the person always sees the same sender.",
    ),
    (
        "Category",
        "The portal asks for a category for each template. Choose the one that fits the "
        "organisation's business on your operator's list; it is the same for all 30.",
    ),
    (
        "Variables",
        "Every variable is typed: {#numeric#} (digits, at most 40), {#alphanumeric#} (at most "
        "40 characters, never a link) and {#url#} (a link, at most 120 characters). The "
        "application cuts a longer number or word to fit, so a text always matches its "
        "template; a link is never cut, since a cut link does not open, and a text whose link "
        "would make it too long is not sent. Keep the portal and console addresses short. If "
        "your operator's portal still shows only {#var#}, replace each typed tag with {#var#}; "
        "the words do not change.",
    ),
    (
        "Brand",
        "SPARC is fixed text at the end of every template. The application writes the "
        "ORGANISATION_NAME setting there: it must stay SPARC, or every template must be "
        "registered again.",
    ),
    (
        "Links to whitelist",
        "Every {#url#} is a link to the data principal portal (PUBLIC_BASE_URL) or the staff "
        "console (CONSOLE_BASE_URL), both on www.samsungsparc.com. Whitelist both, as on the "
        "Links to whitelist sheet, before the templates are approved, or texts with links "
        "will be blocked. Each link in a text starts with one of them.",
    ),
    (
        "Changing the words",
        "The office can change a text's words in the console (Message templates). A changed "
        "text no longer matches its registered template and will be blocked. Register the "
        "new words first, or leave the texts as they are.",
    ),
    (
        "After approval",
        "Each approved template gets a template ID. The application must send the entity ID "
        "and the template ID with each text (for Amazon SNS: the AWS.MM.SMS.EntityId and "
        "AWS.MM.SMS.TemplateId attributes). Keep the IDs against the template names in this "
        "sheet; the application does not send them yet.",
    ),
    (
        "Consent templates",
        "None is needed: these texts are service messages about the person's own account, "
        "consent or request, sent to the number they gave for it.",
    ),
]

LINKS: list[tuple[str, str, str, str]] = []


def links(data: list[Row]) -> list[tuple[str, str, str, str]]:
    """Which texts carry a link to which app, read from the samples."""
    console = [r.n for r in data if "console.example.org" in r.sample]
    portal = [r.n for r in data if "portal.example.org" in r.sample]

    def listed(ns: list[int]) -> str:
        return "Texts " + ", ".join(map(str, ns)) if ns else "None"

    return [
        ("Data principal portal", "PUBLIC_BASE_URL", "https://www.samsungsparc.com", listed(portal)),
        ("Staff console", "CONSOLE_BASE_URL", "https://www.samsungsparc.com/console", listed(console)),
    ]


# --------------------------------------------------------------------- xlsx
def write_xlsx(data: list[Row]) -> Path:
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter

    wb = Workbook()
    ws = wb.active
    ws.title = "Templates"
    head = [
        "S. No.",
        "Template name",
        "Template type",
        "Content type",
        "Category",
        "Header (sender ID)",
        "Template content (register exactly)",
        "Variables",
        "Sample message",
        "Template ID (after approval)",
        "Sent to",
    ]
    ws.append(head)
    for r in data:
        ws.append(
            [
                r.n,
                r.name,
                TEMPLATE_TYPE,
                CONTENT_TYPE,
                CATEGORY,
                "",
                r.dlt,
                "\n".join(f"{{#{t}#}} = {name}: {d}" for t, name, d in r.variables) or "None",
                r.sample,
                "",
                r.to,
            ]
        )
    widths = [7, 28, 16, 12, 18, 16, 70, 48, 70, 20, 40]
    fill = PatternFill("solid", fgColor="132A4A")
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    for cell in ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = fill
        cell.alignment = Alignment(wrap_text=True, vertical="center")
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.alignment = Alignment(wrap_text=True, vertical="top")
    ws.freeze_panes = "C2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(head))}{len(data) + 1}"

    notes = wb.create_sheet("Notes")
    notes.append(["Topic", "Note"])
    for t, n in NOTES:
        notes.append([t, n])
    notes.column_dimensions["A"].width = 22
    notes.column_dimensions["B"].width = 120
    for cell in notes[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = fill
    for row in notes.iter_rows(min_row=2):
        for cell in row:
            cell.alignment = Alignment(wrap_text=True, vertical="top")

    links = wb.create_sheet("Links to whitelist")
    links.append(["Link", "Setting", "Link to whitelist", "Used in"])
    for row in LINKS:
        links.append(list(row))
    for i, w in enumerate([26, 20, 40, 70], 1):
        links.column_dimensions[get_column_letter(i)].width = w
    for cell in links[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = fill

    path = OUT / f"{STEM}.xlsx"
    wb.save(path)
    return path


# --------------------------------------------------------------------- docx
def write_docx(data: list[Row]) -> Path:
    from docx import Document
    from docx.enum.section import WD_ORIENT
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.shared import Mm, Pt, RGBColor

    doc = Document()
    sec = doc.sections[0]
    sec.orientation = WD_ORIENT.LANDSCAPE
    sec.page_width, sec.page_height = Mm(297), Mm(210)
    for side in ("left_margin", "right_margin", "top_margin", "bottom_margin"):
        setattr(sec, side, Mm(14))
    style = doc.styles["Normal"]
    style.font.name = "Arial"
    style.font.size = Pt(9)

    def shade(cell: object, color: str) -> None:
        tc = cell._tc  # type: ignore[attr-defined]
        pr = tc.get_or_add_tcPr()
        shd = OxmlElement("w:shd")
        shd.set(qn("w:val"), "clear")
        shd.set(qn("w:fill"), color)
        pr.append(shd)

    doc.add_heading("SPARC: SMS content templates for DLT registration", 0)
    doc.add_paragraph(
        f"{len(data)} templates, all of type {TEMPLATE_TYPE}. Register the template content "
        "exactly as written, including spaces and punctuation. SPARC is fixed text; each "
        "{#...#} is a variable. The header (sender ID) and category are filled in on the "
        "portal; see the notes at the end."
    )

    head = ["#", "Template name", "Template content (register exactly)", "Variables", "Sample message"]
    table = doc.add_table(rows=1, cols=len(head))
    table.style = "Table Grid"
    for i, h in enumerate(head):
        c = table.rows[0].cells[i]
        c.text = ""
        run = c.paragraphs[0].add_run(h)
        run.bold = True
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        shade(c, "132A4A")
    for r in data:
        cells = table.add_row().cells
        cells[0].text = str(r.n)
        cells[1].text = f"{r.name}\n({r.title})"
        cells[2].text = r.dlt
        cells[3].text = "\n".join(f"{{#{t}#}} {name}" for t, name, _ in r.variables) or "None"
        cells[4].text = r.sample
    for row in table.rows:
        for i, w in enumerate([Mm(8), Mm(45), Mm(95), Mm(45), Mm(76)]):
            row.cells[i].width = w

    doc.add_heading("Notes for registration", 1)
    for t, n in NOTES:
        p = doc.add_paragraph()
        p.add_run(t + ". ").bold = True
        p.add_run(n)
    doc.add_heading("Links to whitelist", 1)
    lt = doc.add_table(rows=1, cols=4)
    lt.style = "Table Grid"
    for i, h in enumerate(["Link", "Setting", "Link to whitelist", "Used in"]):
        lt.rows[0].cells[i].text = h
    for row in LINKS:
        cells = lt.add_row().cells
        for i, v in enumerate(row):
            cells[i].text = v

    path = OUT / f"{STEM}.docx"
    doc.save(path)
    return path


# --------------------------------------------------------------------- html
CSS = """
@page { size: A4 landscape; margin: 12mm; }
body { font-family: "Noto Sans", "DejaVu Sans", Arial, sans-serif; font-size: 9pt; color: #1b2430; }
h1 { color: #132A4A; font-size: 17pt; border-bottom: 3px solid #0E7C7B; padding-bottom: 5px; margin: 0 0 8px; }
h2 { color: #132A4A; font-size: 12pt; margin-top: 16px; page-break-after: avoid; }
p.lead { margin: 4px 0 10px; }
table { border-collapse: collapse; width: 100%; }
th { background: #132A4A; color: #fff; text-align: left; padding: 4px 6px; }
td { border: 1px solid #cfd8e3; padding: 4px 6px; vertical-align: top; }
tr { page-break-inside: avoid; }
tr:nth-child(even) td { background: #f3f6fa; }
td.dlt { font-family: "DejaVu Sans Mono", monospace; font-size: 8.3pt; }
.k { font-family: "DejaVu Sans Mono", monospace; font-size: 8pt; color: #0E7C7B; }
dl dt { font-weight: bold; color: #132A4A; margin-top: 6px; }
dl dd { margin: 2px 0 0 0; }
"""


def write_html(data: list[Row]) -> Path:
    e = html.escape
    body = [
        "<h1>SPARC: SMS content templates for DLT registration</h1>",
        f"<p class='lead'>{len(data)} templates, all of type <b>{TEMPLATE_TYPE}</b>. Register the "
        "template content exactly as written, including spaces and punctuation. "
        "<b>SPARC</b> is fixed text; each <span class='k'>{#...#}</span> is a variable. "
        "The header (sender ID) and category are filled in on the portal; see the notes "
        "at the end.</p>",
        "<table><thead><tr><th>#</th><th>Template name</th><th>Template content (register "
        "exactly)</th><th>Variables</th><th>Sample message</th></tr></thead><tbody>",
    ]
    for r in data:
        variables = "<br>".join(
            f"<span class='k'>{{#{t}#}}</span> {e(name)}" for t, name, _ in r.variables
        )
        body.append(
            f"<tr><td>{r.n}</td><td><span class='k'>{e(r.name)}</span><br>{e(r.title)}</td>"
            f"<td class='dlt'>{e(r.dlt)}</td><td>{variables or 'None'}</td>"
            f"<td>{e(r.sample)}</td></tr>"
        )
    body.append("</tbody></table><h2>Notes for registration</h2><dl>")
    for t, n in NOTES:
        body.append(f"<dt>{e(t)}</dt><dd>{e(n)}</dd>")
    body.append(
        "</dl><h2>Links to whitelist</h2><table><thead><tr><th>Link</th><th>Setting</th>"
        "<th>Link to whitelist</th><th>Used in</th></tr></thead><tbody>"
    )
    for row in LINKS:
        body.append("<tr>" + "".join(f"<td>{e(v)}</td>" for v in row) + "</tr>")
    body.append("</tbody></table>")
    page = (
        "<!doctype html><html><head><meta charset='utf-8'><title>SPARC DLT SMS templates"
        f"</title><style>{CSS}</style></head><body>{''.join(body)}</body></html>"
    )
    path = OUT / f"{STEM}.html"
    path.write_text(page)
    return path


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    data = rows()
    LINKS[:] = links(data)
    for path in (write_xlsx(data), write_docx(data), write_html(data)):
        print("wrote", path.relative_to(ROOT))


if __name__ == "__main__":
    main()
