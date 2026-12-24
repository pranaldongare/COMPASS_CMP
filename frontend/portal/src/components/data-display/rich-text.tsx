/**
 * A text shown with the formatting it was written with (ADR 0052).
 *
 * Plain text is shown as before: its line breaks kept, its web addresses
 * clickable. Formatted text becomes elements one by one from the tree
 * `lib/rich-text` reads - nothing is set as HTML. What it looks like is
 * `styles/rich-text.css`, which the editor uses too, so what was written is
 * what is read.
 */
import * as React from "react";

import { LinkedText } from "@/components/data-display/linked-text";
import { cn } from "@/lib/format";
import { isRich, parseRich, type Element, type Node } from "@/lib/rich-text";

const LIST_STYLE = {
  a: "lower-alpha",
  A: "upper-alpha",
  i: "lower-roman",
  I: "upper-roman",
};

/** A notice's headings sit inside a page that has its own, so they start at
 *  the third level; the class keeps the look the author chose. */
const HEADINGS = { h1: "h3", h2: "h4", h3: "h5" } as const;

function show(nodes: Node[], inLink = false): React.ReactNode {
  return nodes.map((node, i) =>
    typeof node === "string" ? (
      <React.Fragment key={i}>{inLink ? node : <LinkedText text={node} />}</React.Fragment>
    ) : (
      <Shown key={i} node={node} inLink={inLink} />
    ),
  );
}

function Shown({ node, inLink }: { node: Element; inLink: boolean }) {
  const { tag } = node;
  if (tag === "br") return <br />;
  const children = show(node.children, inLink || tag === "a");
  switch (tag) {
    case "a":
      return node.href ? (
        <a
          href={node.href}
          target="_blank"
          rel="noopener noreferrer"
          className="break-words text-accent-text underline underline-offset-2"
        >
          {children}
        </a>
      ) : (
        <>{children}</>
      );
    case "h1":
    case "h2":
    case "h3": {
      const Heading = HEADINGS[tag];
      return (
        <Heading className={`rt-${tag}`} data-align={node.align} data-indent={node.indent}>
          {children}
        </Heading>
      );
    }
    case "p":
      return (
        <p data-align={node.align} data-indent={node.indent}>
          {node.children.length ? children : <br />}
        </p>
      );
    case "ol":
      return (
        <ol
          start={node.start}
          style={node.kind ? { listStyleType: LIST_STYLE[node.kind] } : undefined}
        >
          {children}
        </ol>
      );
    case "table":
      // Wide tables scroll in place; the page never does.
      return (
        <div className="rt-table">
          <table>
            <tbody>{children}</tbody>
          </table>
        </div>
      );
    case "td":
    case "th": {
      const CellTag = tag;
      return (
        <CellTag colSpan={node.colSpan} rowSpan={node.rowSpan}>
          {children}
        </CellTag>
      );
    }
    default: {
      const Tag = tag;
      return <Tag>{children}</Tag>;
    }
  }
}

export function RichText({
  text,
  className,
  lang,
}: {
  text: string | null | undefined;
  className?: string;
  lang?: string;
}) {
  const nodes = React.useMemo(
    () => (text && isRich(text) ? parseRich(text) : null),
    [text],
  );
  if (!text) return null;
  if (!nodes)
    return (
      <div lang={lang} className={cn("whitespace-pre-wrap", className)}>
        <LinkedText text={text} />
      </div>
    );
  return (
    <div lang={lang} className={cn("rich-text", className)}>
      {show(nodes)}
    </div>
  );
}
