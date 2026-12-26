# 0052: Text people read keeps its formatting

- Status: accepted
- Date: 2026-12-24
- Related: [0033](0033-hr-consent-is-governed-by-an-approved-template-version.md) (a template version's locked text and its slots),
  [0031](0031-a-consent-record-is-issued-as-a-pdf-naming-the-person.md) (the
  record that prints the notice), [0049](0049-the-platform-is-called-sparc-and-its-typeface-is-configurable.md)
  (the platform's own typeface)

## Context

Notices are written in Word and pasted into a notice template, a notice or a
form. The boxes were plain text, so bold, highlighting, centred titles, lists
and tables were lost, and the person reading the notice got a wall of words.
The office asked for the formatting to be kept, as in a Word document.

A notice's text is hashed when it is saved, and the hash is the evidence of
what was shown. Notices already published must keep their text and their hash.

## Decision

**What is kept.** Bold, italic, underline, strikethrough, highlight, three
heading sizes, left / centre / right / justified alignment, indents, bulleted
and numbered lists, links and tables. The typeface, size and colours stay the
platform's, so every notice reads the same and stays legible.

**Where.** The text people outside read: notice templates, locked texts and
notice texts, and a project's description, in full; a purpose's description and
what it allows, its narrowing on a notice, and an HR activity's description
take bold, italic, underline and lists only. Those last ones are placed inside
or beside a notice, and must not stand out more than the notice does. Notes,
reasons and comments stay plain.

**How it is stored.** In the same column, as a small, fixed subset of HTML
that the API writes itself (`cmp.core.richtext`). Whatever arrives is read into
a model of paragraphs, lists and tables and written out again, so an unknown
tag, a style, a script or an unsafe link has nowhere to go. The same look
always gives the same characters, whichever program it came from. A text with
no formatting is stored as plain text, exactly as before; one that starts with
one of the subset's tags is formatted. No column says which.

**The hash covers the formatting.** A changed highlight is a changed notice: it
clears the language's approval, as a changed word does.

**A slot takes the look of its template.** A formatted locked text is filled
with formatted purposes and description; a plain one gives the same characters
it always gave. A slot formatted only in part is refused at approval, by name.

**Files.** A `.docx` upload keeps the same formatting as a paste. A PDF or text
file brings its words only. The consent record PDF shows the notice as it was
shown.

**Showing it.** The portals build elements from the stored tags and never hand
a string to the browser as HTML. The console's editor is TipTap (MIT); the
portal carries only the renderer.

## Consequences

- Published notices are unchanged, text and hash.
- Length limits count the words written, not the markup. Migration 0080 raises
  the database's own limit on an activity's description to make room for it.
- Pictures, text colours, fonts, page headers and columns are dropped on paste.
- The purposes in an uploaded `.docx` table keep their words only.
- Anything that shows one of these fields must use `RichText` (portals),
  `Formatted` (PDF) or `richtext.to_plain` (everywhere else), or it shows tags.
- Six bold and two italic Noto Sans files ship with the API for the PDF. The
  Indian scripts have no italic; their italic text is upright.

## Revisit when

A notice needs a picture, or an office needs its own typeface in a notice.
