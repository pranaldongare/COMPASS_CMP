import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LinkedText, splitLinks } from "./linked-text";

describe("LinkedText", () => {
  it("makes a website in a notice clickable, and leaves the rest as text", () => {
    render(
      <p>
        <LinkedText text={"Contact us through https://www.samsungsparc.com. Or see www.example.org/privacy, today."} />
      </p>,
    );
    const links = screen.getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "https://www.samsungsparc.com",
      "https://www.example.org/privacy",
    ]);
    expect(links[0]).toHaveAttribute("target", "_blank");
    expect(links[0]).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText(/today\./)).toBeInTheDocument();
  });

  it("never makes a link of anything but http, https or www", () => {
    expect(splitLinks("javascript:alert(1) mailto:a@b.c ftp://x.y")).toEqual([
      { text: "javascript:alert(1) mailto:a@b.c ftp://x.y" },
    ]);
  });

  it("keeps a bracket the address opened, and drops one the sentence opened", () => {
    expect(splitLinks("(see https://w.org/a_(b))").map((p) => p.href).filter(Boolean)).toEqual([
      "https://w.org/a_(b)",
    ]);
    expect(splitLinks("(see https://w.org/a)").map((p) => p.href).filter(Boolean)).toEqual([
      "https://w.org/a",
    ]);
  });

  it("keeps the text whole", () => {
    const text = "Line one\nhttps://a.org/x?y=1, then more.";
    expect(splitLinks(text).map((p) => p.text).join("")).toBe(text);
  });
});
