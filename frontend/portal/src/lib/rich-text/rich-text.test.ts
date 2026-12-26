import { describe, expect, it } from "vitest";

import { isRich, parseRich, toMarkup, writtenLength } from "@/lib/rich-text";

describe("formatted text", () => {
  it("says so itself", () => {
    expect(isRich("<p>x</p>")).toBe(true);
    expect(isRich('<ol start="2"><li>x</li></ol>')).toBe(true);
    for (const plain of ["", null, "x <p>", "<pre>x</pre>", "< p>", "<script>x</script>"])
      expect(isRich(plain)).toBe(false);
  });

  it("is counted in what was written, not in its markup", () => {
    expect(
      writtenLength("<p><strong>ab</strong> &amp;<br></p><ul><li><p>c</p></li></ul>"),
    ).toBe(6);
    expect(writtenLength("  plain ")).toBe(5);
  });

  it("opens plain text as paragraphs without reading it as markup", () => {
    expect(toMarkup("a < b\nc\n\nd")).toBe("<p>a &lt; b<br>c</p><p>d</p>");
    expect(toMarkup("<p>x</p>")).toBe("<p>x</p>");
  });

  it("survives markup left open or closed twice", () => {
    expect(parseRich("<p><strong>a</p></p>b < c")).toEqual([
      { tag: "p", children: [{ tag: "strong", children: ["a"] }] },
      "b ",
      "<",
      " c",
    ]);
  });
});
