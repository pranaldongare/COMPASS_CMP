/**
 * Reading formatted text (ADR 0052).
 *
 * A notice, a purpose or a project's description is plain text, or a small
 * canonical markup the API writes (`cmp.core.richtext`): it starts with a block
 * tag, and holds only the tags below. This reads that markup into a tree. It
 * never hands a string to the browser as HTML: a tag or an attribute not named
 * here has no node to become, so it is dropped whatever the server sent.
 */

export type Tag =
  | "p" | "h1" | "h2" | "h3" | "ul" | "ol" | "li"
  | "table" | "tr" | "th" | "td"
  | "strong" | "em" | "u" | "s" | "mark" | "a" | "br"; // prettier-ignore

export type Element = {
  tag: Tag;
  align?: "center" | "right" | "justify";
  indent?: number;
  start?: number;
  kind?: "a" | "A" | "i" | "I";
  colSpan?: number;
  rowSpan?: number;
  href?: string;
  children: Node[];
};
export type Node = string | Element;

const TAGS = new Set<string>([
  "p", "h1", "h2", "h3", "ul", "ol", "li", "table", "tr", "th", "td",
  "strong", "em", "u", "s", "mark", "a", "br",
]); // prettier-ignore

const RICH = /^\s*<(?:p|h[1-3]|ul|ol|table)(?:\s[^<>]*)?>/i;
const TOKEN = /<(\/?)([a-z][a-z0-9]*)((?:\s+[a-z-]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)|</gi;
const ATTRIBUTE = /([a-z-]+)="([^"]*)"/gi;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#x27": "'", "#39": "'", nbsp: " " }; // prettier-ignore

export function isRich(text: string | null | undefined): boolean {
  return Boolean(text) && RICH.test(text ?? "");
}

function decode(text: string): string {
  return text.replace(
    /&(amp|lt|gt|quot|#x27|#39|nbsp);/g,
    (_, name: string) => ENTITIES[name] ?? "",
  );
}

function whole(value: string | undefined, max: number): number | undefined {
  const n = value && /^\d{1,4}$/.test(value) ? Number(value) : 0;
  return n >= 1 && n <= max ? n : undefined;
}

function element(tag: Tag, attributes: string): Element {
  const given: Record<string, string> = {};
  for (const m of attributes.matchAll(ATTRIBUTE))
    given[m[1]!.toLowerCase()] = decode(m[2]!);
  const node: Element = { tag, children: [] };
  const align = given["data-align"];
  if (align === "center" || align === "right" || align === "justify") node.align = align;
  node.indent = whole(given["data-indent"], 6);
  if (tag === "ol") {
    node.start = whole(given["start"], 9999);
    const kind = given["type"];
    if (kind === "a" || kind === "A" || kind === "i" || kind === "I") node.kind = kind;
  }
  if (tag === "td" || tag === "th") {
    node.colSpan = whole(given["colspan"], 50);
    node.rowSpan = whole(given["rowspan"], 50);
  }
  if (tag === "a" && /^(?:https?:\/\/|mailto:)[^\s<>"']+$/i.test(given["href"] ?? ""))
    node.href = given["href"];
  return node;
}

export function parseRich(text: string): Node[] {
  const root: Node[] = [];
  const open: Element[] = [];
  const add = (node: Node) => (open.at(-1)?.children ?? root).push(node);
  for (const m of text.matchAll(TOKEN)) {
    if (m[4] !== undefined || !m[2]) {
      add(decode(m[4] ?? m[0]));
      continue;
    }
    const tag = m[2].toLowerCase();
    if (!TAGS.has(tag)) continue;
    if (m[1]) {
      const at = open.map((n) => n.tag as string).lastIndexOf(tag);
      if (at >= 0) open.length = at;
      continue;
    }
    const node = element(tag as Tag, m[3] ?? "");
    add(node);
    if (tag !== "br") open.push(node);
  }
  return root;
}

/** Plain text as the editor's paragraphs: the same reading the API gives it. */
export function toMarkup(text: string): string {
  if (!text || isRich(text)) return text;
  const safe = text
    .replace(/\r\n?/g, "\n")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return safe
    .split("\n\n")
    .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** How many characters somebody wrote, as the API counts them. */
export function writtenLength(text: string): number {
  if (!isRich(text)) return text.trim().length;
  let total = 0;
  const walk = (nodes: Node[]) => {
    for (const node of nodes) {
      if (typeof node === "string") total += node.length;
      else if (node.tag === "br") total += 1;
      else walk(node.children);
    }
  };
  walk(parseRich(text));
  return total;
}
