/**
 * The formatted text box (ADR 0052): a text area that keeps what Word had.
 *
 * It takes and gives a string, like the text area it replaces: plain text, or
 * the markup `lib/rich-text` reads. The API has the last word on both - it
 * reads what is saved into its own model and stores plain text when nothing in
 * it is formatted.
 *
 * `light` is for what is shown inside or beside a notice - a purpose, an
 * activity's description: emphasis and lists only.
 */
"use client";

import { Slice } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table as TableIcon,
  Underline,
  Undo2,
} from "lucide-react";
import * as React from "react";

import { Button, Input } from "@/components/ui/primitives";
import { cn } from "@/lib/format";
import { toMarkup } from "@/lib/rich-text";

import { extensions, MAX_INDENT, type Profile } from "./extensions";
import { fromClipboard } from "./word-paste";

/** ProseMirror pours the first pasted paragraph into the one the cursor is in,
 *  which keeps its own alignment: a notice pasted into an empty box lost its
 *  centred title. Into an empty paragraph, what is pasted takes its place. */
function whole(slice: Slice, view: EditorView): Slice {
  const { $from, empty } = view.state.selection;
  const vacant = empty && $from.parent.isTextblock && $from.parent.content.size === 0;
  const first = slice.content.firstChild;
  const plain =
    slice.content.childCount === 1 &&
    first?.type.name === "paragraph" &&
    !first.attrs.align &&
    !first.attrs.indent;
  return vacant && !plain ? new Slice(slice.content, 0, 0) : slice;
}

const PASTE = { transformPastedHTML: fromClipboard, transformPasted: whole };

export interface RichEditorHandle {
  focus: () => void;
  /** Puts words where the cursor is. */
  insert: (text: string) => void;
}

interface RichEditorProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** Read out for the box: the field's label. */
  label: string;
  profile?: Profile;
  placeholder?: string;
  /** Lines shown before it scrolls or grows. */
  rows?: number;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

export const RichEditor = React.forwardRef<RichEditorHandle, RichEditorProps>(
  function RichEditor(
    {
      value,
      onChange,
      onBlur,
      label,
      profile = "full",
      placeholder,
      rows = 6,
      id,
      "aria-invalid": invalid,
      "aria-describedby": describedBy,
    },
    ref,
  ) {
    // What this box last said, so a value coming back round is not typed again
    // over the cursor, and one from elsewhere (another language) is.
    const said = React.useRef(value);
    const report = React.useRef({ onChange, onBlur });
    React.useEffect(() => {
      report.current = { onChange, onBlur };
    });

    const attributes = React.useMemo(
      () => ({
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        ...(id ? { id } : {}),
        ...(invalid ? { "aria-invalid": "true" } : {}),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        class: "rich-text px-3 py-2 text-sm leading-relaxed text-text",
        style: `min-height: ${rows * 1.6 + 1}rem`,
      }),
      [label, id, invalid, describedBy, rows],
    );

    const editor = useEditor(
      {
        extensions: extensions(profile),
        content: toMarkup(value),
        parseOptions: { preserveWhitespace: "full" },
        injectCSS: false,
        // Rendered on the client only: the server has no document to edit.
        immediatelyRender: false,
        editorProps: { attributes, ...PASTE },
        onUpdate: ({ editor: e }) => {
          said.current = e.isEmpty ? "" : e.getHTML();
          report.current.onChange(said.current);
        },
        onBlur: () => report.current.onBlur?.(),
      },
      [profile],
    );

    React.useEffect(() => {
      editor?.setOptions({
        editorProps: { attributes, ...PASTE },
      });
    }, [editor, attributes]);

    React.useEffect(() => {
      if (!editor || value === said.current) return;
      said.current = value;
      editor.commands.setContent(toMarkup(value), {
        emitUpdate: false,
        parseOptions: { preserveWhitespace: "full" },
      });
    }, [editor, value]);

    React.useImperativeHandle(
      ref,
      () => ({
        focus: () => void editor?.commands.focus(),
        insert: (text) =>
          void editor?.chain().focus().insertContent({ type: "text", text }).run(),
      }),
      [editor],
    );

    const empty = useEditorState({
      editor,
      selector: ({ editor: e }) => (e ? e.isEmpty : !value),
    });

    return (
      <div
        className={cn(
          "rich-editor overflow-hidden rounded-[0.625rem] border bg-surface shadow-[var(--shadow-xs)]",
          "border-border-strong transition-[border-color,box-shadow] duration-150",
          "focus-within:border-accent focus-within:ring-3 focus-within:ring-[var(--accent-border)]/45",
          invalid && "border-danger ring-3 ring-[var(--danger-subtle)]",
        )}
      >
        {editor && <Toolbar editor={editor} profile={profile} label={label} />}
        <div className="relative max-h-[32rem] overflow-y-auto">
          {empty && placeholder && (
            <p
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap text-text-subtle"
            >
              {placeholder}
            </p>
          )}
          <EditorContent editor={editor} />
        </div>
      </div>
    );
  },
);

/* ------------------------------------------------------------------ toolbar */
function Tool({
  label,
  active,
  disabled,
  onPress,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      // The selection stays in the text while the button is pressed.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPress}
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-md text-text-muted transition-colors [&_svg]:size-4",
        "hover:bg-bg-inset hover:text-text focus-visible:outline-2 focus-visible:outline-[var(--focus)]",
        "disabled:pointer-events-none disabled:opacity-40",
        active && "bg-accent-subtle text-accent-text",
      )}
    >
      {children}
    </button>
  );
}

const Rule = () => (
  <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-border" />
);

const ALIGN = [
  { value: null, label: "Align left", Icon: AlignLeft },
  { value: "center", label: "Centre", Icon: AlignCenter },
  { value: "right", label: "Align right", Icon: AlignRight },
  { value: "justify", label: "Justify", Icon: AlignJustify },
] as const;

function Toolbar({
  editor,
  profile,
  label,
}: {
  editor: Editor;
  profile: Profile;
  label: string;
}) {
  const full = profile === "full";
  const [linking, setLinking] = React.useState(false);
  const at = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const attrs = e.isActive("heading")
        ? e.getAttributes("heading")
        : e.getAttributes("paragraph");
      return {
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        underline: e.isActive("underline"),
        strike: e.isActive("strike"),
        highlight: e.isActive("highlight"),
        bullets: e.isActive("bulletList"),
        numbers: e.isActive("orderedList"),
        link: e.isActive("link"),
        table: e.isActive("table"),
        heading: e.isActive("heading") ? String(e.getAttributes("heading").level) : "0",
        align: (attrs.align as string | null | undefined) ?? null,
        indent: Number(attrs.indent ?? 0),
        undo: e.can().undo(),
        redo: e.can().redo(),
      };
    },
  });
  const run = () => editor.chain().focus();
  const listed = at.bullets || at.numbers;

  /** On every paragraph and heading the selection touches. */
  function lay(attrs: { align?: string | null; indent?: number }) {
    run().updateAttributes("paragraph", attrs).updateAttributes("heading", attrs).run();
  }
  function indent(by: 1 | -1) {
    if (listed) {
      if (by > 0) run().sinkListItem("listItem").run();
      else run().liftListItem("listItem").run();
    } else lay({ indent: Math.min(MAX_INDENT, Math.max(0, at.indent + by)) });
  }

  return (
    <div className="border-b border-border bg-bg-subtle">
      <div
        role="toolbar"
        aria-label={`Formatting: ${label}`}
        className="flex flex-wrap items-center gap-0.5 px-1.5 py-1"
      >
        {full && (
          <>
            <select
              aria-label="Text style"
              value={at.heading}
              onChange={(e) => {
                const level = Number(e.target.value);
                if (level)
                  run()
                    .setHeading({ level: level as 1 | 2 | 3 })
                    .run();
                else run().setParagraph().run();
              }}
              className="h-7 rounded-md border border-border bg-surface px-1.5 text-xs text-text"
            >
              <option value="0">Normal</option>
              <option value="1">Title</option>
              <option value="2">Heading</option>
              <option value="3">Subheading</option>
            </select>
            <Rule />
          </>
        )}
        <Tool label="Bold" active={at.bold} onPress={() => run().toggleBold().run()}>
          <Bold />
        </Tool>
        <Tool label="Italic" active={at.italic} onPress={() => run().toggleItalic().run()}>
          <Italic />
        </Tool>
        <Tool
          label="Underline"
          active={at.underline}
          onPress={() => run().toggleUnderline().run()}
        >
          <Underline />
        </Tool>
        {full && (
          <>
            <Tool
              label="Strikethrough"
              active={at.strike}
              onPress={() => run().toggleStrike().run()}
            >
              <Strikethrough />
            </Tool>
            <Tool
              label="Highlight"
              active={at.highlight}
              onPress={() => run().toggleHighlight().run()}
            >
              <Highlighter />
            </Tool>
            <Rule />
            {ALIGN.map(({ value, label: name, Icon }) => (
              <Tool
                key={name}
                label={name}
                active={at.align === value}
                onPress={() => lay({ align: value })}
              >
                <Icon />
              </Tool>
            ))}
          </>
        )}
        <Rule />
        <Tool
          label="Bulleted list"
          active={at.bullets}
          onPress={() => run().toggleBulletList().run()}
        >
          <List />
        </Tool>
        <Tool
          label="Numbered list"
          active={at.numbers}
          onPress={() => run().toggleOrderedList().run()}
        >
          <ListOrdered />
        </Tool>
        <Tool
          label="Decrease indent"
          disabled={!listed && at.indent === 0}
          onPress={() => indent(-1)}
        >
          <IndentDecrease />
        </Tool>
        <Tool
          label="Increase indent"
          disabled={!listed && (!full || at.indent >= MAX_INDENT)}
          onPress={() => indent(1)}
        >
          <IndentIncrease />
        </Tool>
        {full && (
          <>
            <Rule />
            <Tool label="Link" active={at.link} onPress={() => setLinking((on) => !on)}>
              <LinkIcon />
            </Tool>
            <Tool
              label="Insert a table"
              disabled={at.table}
              onPress={() =>
                run().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
              }
            >
              <TableIcon />
            </Tool>
          </>
        )}
        <Rule />
        <Tool
          label="Clear formatting"
          onPress={() => {
            run().unsetAllMarks().clearNodes().run();
            if (full) lay({ align: null, indent: 0 });
          }}
        >
          <RemoveFormatting />
        </Tool>
        <Tool label="Undo" disabled={!at.undo} onPress={() => run().undo().run()}>
          <Undo2 />
        </Tool>
        <Tool label="Redo" disabled={!at.redo} onPress={() => run().redo().run()}>
          <Redo2 />
        </Tool>
      </div>
      {linking && <LinkRow editor={editor} onDone={() => setLinking(false)} />}
      {at.table && (
        <div className="flex flex-wrap items-center gap-1 border-t border-border px-1.5 py-1">
          {(
            [
              ["Add row", () => run().addRowAfter().run()],
              ["Add column", () => run().addColumnAfter().run()],
              ["Delete row", () => run().deleteRow().run()],
              ["Delete column", () => run().deleteColumn().run()],
              ["Delete table", () => run().deleteTable().run()],
            ] as const
          ).map(([name, press]) => (
            <Button key={name} type="button" variant="ghost" size="sm" onClick={press}>
              {name}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

function LinkRow({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const [href, setHref] = React.useState<string>(
    (editor.getAttributes("link").href as string | undefined) ?? "",
  );
  const [error, setError] = React.useState<string | null>(null);

  function apply() {
    const typed = href.trim();
    if (!typed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      onDone();
      return;
    }
    const full = /^(https?:\/\/|mailto:)/i.test(typed)
      ? typed
      : /^[^\s/@]+@[^\s/@]+$/.test(typed)
        ? `mailto:${typed}`
        : `https://${typed}`;
    if (/[\s<>"'{}]/.test(full) || !/[.:@]/.test(typed)) {
      setError("That is not a web or email address.");
      return;
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !editor.isActive("link"))
      chain
        .insertContent({
          type: "text",
          text: typed,
          marks: [{ type: "link", attrs: { href: full } }],
        })
        .run();
    else chain.setLink({ href: full }).run();
    onDone();
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border px-2 py-1.5">
      <Input
        autoFocus
        aria-label="Link address"
        placeholder="www.example.org"
        value={href}
        onChange={(e) => {
          setHref(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            // Not the form this box sits in.
            e.preventDefault();
            apply();
          }
          if (e.key === "Escape") {
            e.stopPropagation();
            onDone();
          }
        }}
        className="h-8 max-w-xs flex-1 text-xs"
      />
      <Button type="button" size="sm" variant="secondary" onClick={apply}>
        {href.trim() ? "Apply link" : "Remove link"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
