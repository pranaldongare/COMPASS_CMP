/** What Word really puts on the clipboard, reduced to what the editor holds. */
import { describe, expect, it } from "vitest";

import { fromClipboard, marker } from "./word-paste";

const word = (body: string, css = "") =>
  `<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta name=Generator content="Microsoft Word 15"><style><!--
 /* Style Definitions */
 p.MsoNormal, li.MsoNormal {margin:0cm; font-size:11.0pt;}
 p.MsoTitle, li.MsoTitle {margin:0cm; text-align:center; font-size:28.0pt;}
 ${css}
--></style></head><body lang=EN-IN><!--StartFragment-->${body}<!--EndFragment--></body></html>`;

const item = (text: string, sign: string, level = 1, lfo = 1) =>
  `<p class=MsoListParagraphCxSpMiddle style='margin-left:${level * 36}.0pt;text-indent:-18.0pt;mso-list:l0 level${level} lfo${lfo}'><![if !supportLists]><span style='mso-list:Ignore'>${sign}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span><![endif]>${text}<o:p></o:p></p>`;

describe("a paste from Word", () => {
  it("keeps bold, italic, underline, strikethrough and highlight", () => {
    expect(
      fromClipboard(
        word(
          `<p class=MsoNormal><b>Bold</b> <i>italic</i> <u>under</u> <s>gone</s> <span style='background:yellow;mso-highlight:yellow'>seen</span><o:p></o:p></p>`,
        ),
      ),
    ).toBe(
      "<p><strong>Bold</strong> <em>italic</em> <u>under</u> <s>gone</s> <mark>seen</mark></p>",
    );
  });

  it("keeps alignment and indent, whether on the paragraph or its class", () => {
    expect(
      fromClipboard(
        word(
          `<p class=MsoTitle>Title</p><p class=MsoNormal align=center style='text-align:center'>Mid</p><p class=MsoNormal style='text-align:justify;margin-left:72.0pt'>In</p><p class=Clause>Own</p>`,
          "p.Clause {text-align:right; font-weight:bold;}",
        ),
      ),
    ).toBe(
      '<h1 data-align="center">Title</h1><p data-align="center">Mid</p>' +
        '<p data-align="justify" data-indent="2">In</p><p data-align="right"><strong>Own</strong></p>',
    );
  });

  it("makes lists of Word's list paragraphs, nested and numbered as they were", () => {
    expect(
      fromClipboard(
        word(
          item("One", "1.") + item("Under", "a)", 2) + item("Two", "2.") +
            `<p class=MsoNormal>Between</p>` + item("Dot", "·", 1, 2) + item("Three", "3."), // prettier-ignore
        ),
      ),
    ).toBe(
      '<ol><li><p>One</p><ol type="a"><li><p>Under</p></li></ol></li><li><p>Two</p></li></ol>' +
        '<p>Between</p><ul><li><p>Dot</p></li></ul><ol start="3"><li><p>Three</p></li></ol>',
    );
  });

  it("keeps a heading's number as words", () => {
    expect(
      fromClipboard(
        word(
          `<h2 style='mso-list:l1 level2 lfo3'><![if !supportLists]><span style='mso-list:Ignore'>2.1<span>&nbsp; </span></span><![endif]><b>Your rights</b></h2>`,
        ),
      ),
    ).toBe("<h2>2.1 Your rights</h2>");
  });

  it("keeps tables with their merged cells, and links", () => {
    expect(
      fromClipboard(
        word(
          `<table class=MsoTableGrid><tr><td colspan=2 style='background:#D9E2F3'><p class=MsoNormal><b>Data</b></p></td></tr><tr><td><p class=MsoNormal><a href="https://www.example.org/"><span style='color:blue'><u>Site</u></span></a></p></td><td></td></tr></table>`,
        ),
      ),
    ).toBe(
      '<table><tbody><tr><td colspan="2"><p><strong>Data</strong></p></td></tr>' +
        '<tr><td><p><a href="https://www.example.org/"><u>Site</u></a></p></td><td><p></p></td></tr></tbody></table>',
    );
  });

  it("drops pictures, scripts and links that are not addresses", () => {
    expect(
      fromClipboard(
        word(
          `<p class=MsoNormal>a<img src="file:///C:/x.png"><script>x()</script><a href="javascript:x()">b</a></p>`,
        ),
      ),
    ).toBe("<p>ab</p>");
  });
});

describe("a paste from elsewhere", () => {
  it("reads Google Docs, whose whole paste sits in a <b> that is not bold", () => {
    expect(
      fromClipboard(
        `<b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr" style="text-align:center"><span style="font-weight:700;background-color:transparent">Head</span><span style="font-weight:400"> line</span></p><ul><li dir="ltr"><p><span style="background-color:#ffff00">x</span></p></li></ul></b>`,
      ),
    ).toBe(
      '<p data-align="center"><strong>Head</strong> line</p><ul><li><p><mark>x</mark></p></li></ul>',
    );
  });

  it("leaves what was copied from the editor itself alone", () => {
    const own = '<p data-pm-slice="1 1 []" data-align="center">x</p>';
    expect(fromClipboard(own)).toBe(own);
  });
});

describe("a typed list marker", () => {
  it.each([
    ["1.", true, "1", 1],
    ["12)", true, "1", 12],
    ["(c)", true, "a", 3],
    ["B.", true, "A", 2],
    ["iv.", true, "i", 4],
    ["i.", true, "i", 1],
    ["·", false, "1", 1],
    ["o", false, "1", 1],
    ["§", false, "1", 1],
    ["-", false, "1", 1],
  ])("%s", (text, ordered, kind, start) => {
    expect(marker(text)).toEqual({ ordered, kind, start });
  });
});
