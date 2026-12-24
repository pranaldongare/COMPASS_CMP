import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { RichEditor, type RichEditorHandle } from "@/components/rich-editor";
import { pasteInto } from "@/test/rich";

function Box({
  start = "",
  said = () => {},
  ...props
}: { start?: string; said?: (v: string) => void } & Partial<
  React.ComponentProps<typeof RichEditor>
>) {
  const [value, setValue] = React.useState(start);
  return (
    <>
      <RichEditor
        {...props}
        label="Notice text"
        value={value}
        onChange={(v) => {
          setValue(v);
          said(v);
        }}
      />
      <button onClick={() => setValue("Another language")}>switch</button>
    </>
  );
}

describe("RichEditor", () => {
  it("keeps the formatting of a paste", async () => {
    const said = vi.fn();
    render(<Box said={said} />);
    pasteInto(await screen.findByRole("textbox", { name: "Notice text" }), {
      html: `<p align=center style="text-align:center"><b>Notice</b> <span style="background:yellow">read this</span></p><table><tr><td>a</td><td>b</td></tr></table>`,
    });
    const last = said.mock.lastCall![0] as string;
    expect(last).toContain(
      '<p data-align="center"><strong>Notice</strong> <mark>read this</mark></p>',
    );
    expect(last).toContain("<table");
  });

  it("holds only emphasis and lists when light, and no buttons for more", async () => {
    const said = vi.fn();
    render(<Box said={said} profile="light" />);
    pasteInto(await screen.findByRole("textbox"), {
      html: `<h1>Title</h1><p style="text-align:center"><mark>a</mark> <b>b</b></p><ul><li>c</li></ul>`,
    });
    const last = said.mock.lastCall![0] as string;
    expect(last).toContain("<strong>b</strong>");
    expect(last).toContain("<ul>");
    expect(last).not.toMatch(/<h1|<mark|data-align/);
    expect(screen.queryByRole("button", { name: "Highlight" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Centre" })).toBeNull();
    expect(screen.getByRole("button", { name: "Bold" })).toBeInTheDocument();
  });

  it("opens plain text as paragraphs, and says nothing until it is changed", async () => {
    const said = vi.fn();
    render(<Box said={said} start={"One <b>\nline\n\nTwo"} />);
    const box = await screen.findByRole("textbox");
    expect(box.querySelectorAll("p")).toHaveLength(2);
    expect(box).toHaveTextContent("One <b>");
    expect(said).not.toHaveBeenCalled();
  });

  it("shows a value given from outside", async () => {
    render(<Box start="<p><strong>English</strong></p>" />);
    expect(await screen.findByText("English")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "switch" }));
    expect(await screen.findByText("Another language")).toBeInTheDocument();
  });

  it("puts a slot in whole", async () => {
    const said = vi.fn();
    const ref = React.createRef<RichEditorHandle>();
    render(<RichEditor ref={ref} label="Locked text" value="" onChange={said} />);
    await screen.findByRole("textbox");
    act(() => ref.current!.insert("{{purposes}}"));
    expect(said).toHaveBeenLastCalledWith("<p>{{purposes}}</p>");
  });

  it("formats from the toolbar", async () => {
    const said = vi.fn();
    render(<Box said={said} start="Words" />);
    await screen.findByRole("textbox");
    await userEvent.click(screen.getByRole("button", { name: "Centre" }));
    expect(said).toHaveBeenLastCalledWith('<p data-align="center">Words</p>');
    await userEvent.click(screen.getByRole("button", { name: "Clear formatting" }));
    expect(said).toHaveBeenLastCalledWith("<p>Words</p>");
  });
});
