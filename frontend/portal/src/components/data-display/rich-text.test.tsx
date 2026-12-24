import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RichText } from "@/components/data-display/rich-text";

describe("RichText", () => {
  it("shows plain text as it always was: its lines, and its addresses as links", () => {
    const { container } = render(<RichText text={"One\n\nwww.example.org <b>"} />);
    expect(container.firstChild).toHaveClass("whitespace-pre-wrap");
    expect(screen.getByRole("link")).toHaveAttribute("href", "https://www.example.org");
    expect(container).toHaveTextContent("<b>");
  });

  it("shows formatting", () => {
    const { container } = render(
      <RichText
        text={
          '<h1 data-align="center">Notice &amp; more</h1><p data-indent="2"><strong>Bold</strong> <mark>seen</mark></p>' +
          '<ol start="3" type="a"><li><p>c</p></li></ol><table><tr><th colspan="2"><p>Head</p></th></tr></table>' +
          '<p><a href="https://example.org">here</a> www.example.com</p>'
        }
      />,
    );
    const heading = screen.getByRole("heading", { name: "Notice & more" });
    expect(heading.tagName).toBe("H3");
    expect(heading).toHaveAttribute("data-align", "center");
    expect(screen.getByText("Bold").tagName).toBe("STRONG");
    expect(screen.getByText("seen").tagName).toBe("MARK");
    expect(container.querySelector("ol")).toHaveAttribute("start", "3");
    expect(container.querySelector("ol")).toHaveStyle({ listStyleType: "lower-alpha" });
    expect(container.querySelector("th")).toHaveAttribute("colspan", "2");
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });

  it("makes nothing of what the renderer has no element for", () => {
    const { container } = render(
      <RichText
        text={
          '<p onclick="x()">a<script>b</script><img src="x" onerror="y()"><a href="javascript:z()">c</a></p>'
        }
      />,
    );
    expect(container.querySelector("script, img, a, [onclick]")).toBeNull();
    expect(container).toHaveTextContent("abc");
  });

  it("shows nothing for nothing", () => {
    const { container } = render(<RichText text={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
