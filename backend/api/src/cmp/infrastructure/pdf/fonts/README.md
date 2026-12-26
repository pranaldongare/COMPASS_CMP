# Fonts for generated PDFs

Noto Sans, from the Noto project (<https://github.com/notofonts>), under the
SIL Open Font License 1.1 (`OFL.txt`). Bundled so a PDF renders the same on
every server: a system font differs per machine, and most servers have no font
for an Indian script at all.

| File | Covers | Languages |
|---|---|---|
| `NotoSans-Regular.ttf`, `-Bold`, `-Italic`, `-BoldItalic` | Latin, digits, punctuation | English, and every label |
| `NotoSansDevanagari-Regular.ttf`, `-Bold` | Devanagari | Hindi, Marathi |
| `NotoSansBengali-Regular.ttf`, `-Bold` | Bengali | Bengali |
| `NotoSansGujarati-Regular.ttf`, `-Bold` | Gujarati | Gujarati |
| `NotoSansKannada-Regular.ttf`, `-Bold` | Kannada | Kannada |
| `NotoSansTamil-Regular.ttf`, `-Bold` | Tamil | Tamil |
| `NotoSansTelugu-Regular.ttf`, `-Bold` | Telugu | Telugu |

One per `language_code` the platform stores. A language added to that enum
needs its fonts here, or its text renders as empty boxes. A notice keeps its
formatting in the PDF (ADR 0052), so each script has a bold; none of the Indian
scripts has an italic, and their italic text is set upright.

Fetched 2026-10-15 (the added bold and italic files, 2026-12-24) from `notofonts/notofonts.github.io`, `fonts/<family>/hinted/ttf/`.
