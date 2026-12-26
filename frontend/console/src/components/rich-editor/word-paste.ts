/**
 * What Word, Google Docs and web pages put on the clipboard, as the markup the
 * editor holds (ADR 0052).
 *
 * Word does not say `<ul>` or `<mark>`. A list item is a paragraph whose style
 * says which list and level it is in, with its number typed in front; a
 * highlight is a background colour; a centred title may be centred only by a
 * class defined in a `<style>` block. Pasted as it stands, all of that is lost.
 * This reads those hints and writes plain `<ol>`, `<mark>` and `data-align`.
 *
 * It decides how things look, not what is safe: the editor's schema drops what
 * it has no place for, and the API reads what is saved into its own model.
 */

const HALF_INCH = 36; // points: one step of indent
const SKIP = new Set(["STYLE", "SCRIPT", "META", "LINK", "TITLE", "XML", "IMG", "OBJECT", "SVG", "BUTTON", "INPUT", "SELECT", "TEXTAREA", "HEAD"]); // prettier-ignore
const BLOCK =
  /^(P|DIV|H[1-6]|UL|OL|LI|TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|BLOCKQUOTE|SECTION|ARTICLE|MAIN|HEADER|FOOTER|PRE|DL|DT|DD|BODY|HR|CENTER|CAPTION|COLGROUP|COL)$/;

type Style = Record<string, string>;
type Marks = { strong?: boolean; em?: boolean; u?: boolean; s?: boolean; mark?: boolean };

function declarations(css: string): Style {
  const out: Style = {};
  for (const part of css.split(";")) {
    const at = part.indexOf(":");
    if (at > 0) out[part.slice(0, at).trim().toLowerCase()] = part.slice(at + 1).trim();
  }
  return out;
}

/** The pasted document's own classes: `p.MsoTitle { text-align: center }`. */
function classes(doc: Document): Map<string, Style> {
  const out = new Map<string, Style>();
  for (const sheet of Array.from(doc.querySelectorAll("style"))) {
    const css = (sheet.textContent ?? "")
      .replace(/<!--|-->/g, "")
      .replace(/\/\*[\s\S]*?\*\//g, "");
    for (const rule of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
      for (const selector of rule[1]!.split(",")) {
        const name = selector.trim().match(/^[a-z0-9]*\.([\w-]+)$/i)?.[1];
        if (name) out.set(name, { ...out.get(name), ...declarations(rule[2]!) });
      }
    }
  }
  return out;
}

function points(value: string | undefined): number {
  const m = value?.match(/^(-?[\d.]+)(pt|px|in|cm|mm)?/);
  if (!m) return 0;
  const per = { pt: 1, px: 0.75, in: 72, cm: 28.35, mm: 2.835 }[m[2] ?? "px"] ?? 0.75;
  return Number(m[1]) * per;
}

function painted(style: Style): boolean {
  const value = (
    style["mso-highlight"] ??
    style["background-color"] ??
    style["background"] ??
    ""
  ).toLowerCase();
  if (!value) return false;
  return !/^(none|transparent|white|inherit|initial|unset|auto|windowtext|window|#fff(fff)?\b|rgba?\(\s*255,\s*255,\s*255|rgba\([^)]*,\s*0\))/.test(
    value,
  );
}

const escape = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** What a typed list marker says: `3.` is a number, `b)` a letter, `·` a bullet. */
export function marker(text: string): { ordered: boolean; kind: string; start: number } {
  const bare = text.replace(/[\s\u00a0]+/g, "");
  const m = bare.match(/^\(?(?:\d+\.)*(\d+|[a-z]+)[.)]*$/i);
  if (!m || !/[\d.)]/.test(bare)) return { ordered: false, kind: "1", start: 1 };
  const said = m[1]!;
  if (/^\d+$/.test(said)) return { ordered: true, kind: "1", start: Number(said) };
  const lower = said.toLowerCase();
  const upper = said !== lower;
  // `i` opens a roman list far more often than it is the ninth letter.
  if (lower === "i" || (lower.length > 1 && /^[ivxlc]+$/.test(lower))) {
    const value = { i: 1, v: 5, x: 10, l: 50, c: 100 } as Record<string, number>;
    const at = (n: number) => value[lower[n] ?? ""] ?? 0;
    let total = 0;
    for (let n = 0; n < lower.length; n += 1) total += at(n) < at(n + 1) ? -at(n) : at(n);
    return { ordered: true, kind: upper ? "I" : "i", start: total };
  }
  if (lower.length > 1) return { ordered: false, kind: "1", start: 1 };
  return { ordered: true, kind: upper ? "A" : "a", start: lower.charCodeAt(0) - 96 };
}

type Item = { level: number; list: string; html: string } & ReturnType<typeof marker>;

/** Word's flat list paragraphs, as lists inside lists. */
function nest(items: Item[]): string {
  let out = "";
  const open: Item[] = [];
  const close = () => {
    out += `</li></${open.pop()!.ordered ? "ol" : "ul"}>`;
  };
  for (const item of items) {
    while (
      open.length &&
      (open.at(-1)!.level > item.level ||
        (open.at(-1)!.level === item.level && open.at(-1)!.ordered !== item.ordered))
    )
      close();
    if (open.length && open.at(-1)!.level === item.level) out += "</li>";
    else {
      const start = item.ordered && item.start > 1 ? ` start="${item.start}"` : "";
      const kind = item.ordered && item.kind !== "1" ? ` type="${item.kind}"` : "";
      out += item.ordered ? `<ol${start}${kind}>` : "<ul>";
      open.push(item);
    }
    out += `<li>${item.html}`;
  }
  while (open.length) close();
  return out;
}

class Reader {
  constructor(private readonly known: Map<string, Style>) {}

  private style(el: HTMLElement): Style {
    let out: Style = {};
    for (const name of Array.from(el.classList)) out = { ...out, ...this.known.get(name) };
    return { ...out, ...declarations(el.getAttribute("style") ?? "") };
  }

  private marks(el: HTMLElement, held: Marks): Marks {
    const out = { ...held };
    const style = this.style(el);
    const tag = el.tagName;
    if (tag === "B" || tag === "STRONG") out.strong = true;
    if (tag === "I" || tag === "EM") out.em = true;
    if (tag === "U" || tag === "INS") out.u = true;
    if (tag === "S" || tag === "STRIKE" || tag === "DEL") out.s = true;
    if (tag === "MARK") out.mark = true;
    const weight = style["font-weight"];
    if (weight)
      out.strong = weight === "bold" || weight === "bolder" || Number(weight) >= 600;
    const slant = style["font-style"];
    if (slant) out.em = slant === "italic" || slant === "oblique";
    const line = `${style["text-decoration"] ?? ""} ${style["text-decoration-line"] ?? ""}`;
    if (/underline/.test(line)) out.u = true;
    if (/line-through/.test(line)) out.s = true;
    // A cell or a paragraph with a background is a shaded box, not a highlight.
    if (!BLOCK.test(tag) && painted(style)) out.mark = true;
    return out;
  }

  private words(text: string, marks: Marks): string {
    let html = escape(text.replace(/[\r\n\t]+/g, " ").replace(/\u00a0/g, " "));
    if (!html) return "";
    if (marks.mark) html = `<mark>${html}</mark>`;
    if (marks.s) html = `<s>${html}</s>`;
    if (marks.u) html = `<u>${html}</u>`;
    if (marks.em) html = `<em>${html}</em>`;
    if (marks.strong) html = `<strong>${html}</strong>`;
    return html;
  }

  private inline(node: Node, marks: Marks): string {
    if (node.nodeType === 3) return this.words(node.textContent ?? "", marks);
    if (!(node instanceof HTMLElement) || SKIP.has(node.tagName)) return "";
    if (node.tagName === "BR") return "<br>";
    const style = this.style(node);
    if (/ignore/i.test(style["mso-list"] ?? "") || style["display"] === "none") return "";
    const inner = this.marks(node, marks);
    const href = node.tagName === "A" ? (node.getAttribute("href") ?? "") : "";
    const link = /^(https?:\/\/|mailto:)/i.test(href);
    // A link is underlined by being one.
    if (link) inner.u = false;
    const html = Array.from(node.childNodes, (c) => this.inline(c, inner)).join("");
    return link && html ? `<a href="${escape(href)}">${html}</a>` : html;
  }

  private isInline(node: Node): boolean {
    if (!(node instanceof HTMLElement)) return true;
    return (
      !BLOCK.test(node.tagName) &&
      Array.from(node.childNodes).every((c) => this.isInline(c))
    );
  }

  private marker(el: HTMLElement): string {
    const spans = Array.from(el.querySelectorAll<HTMLElement>("[style]"));
    const found = spans.find((s) =>
      /mso-list:\s*ignore/i.test(s.getAttribute("style") ?? ""),
    );
    return found?.textContent ?? "";
  }

  private paragraph(el: HTMLElement, marks: Marks, centred: boolean): string {
    const style = this.style(el);
    const name = Array.from(el.classList).join(" ");
    let level = Number(el.tagName.match(/^H([1-6])$/)?.[1] ?? 0);
    if (/\bMsoTitle/i.test(name)) level = 1;
    else if (/\bMsoSubtitle/i.test(name)) level = 2;
    level = Math.min(level, 3);
    const said = (style["text-align"] ?? el.getAttribute("align") ?? "").toLowerCase();
    const align = /^(center|right|justify)$/.test(said)
      ? said
      : centred && !said
        ? "center"
        : "";
    const indent = Math.min(6, Math.round(points(style["margin-left"]) / HALF_INCH));
    // A heading is bold by being one.
    const own = this.marks(el, marks);
    if (level) own.strong = false;
    let html = Array.from(el.childNodes, (c) => this.inline(c, own)).join("");
    if (level) {
      html = html.replace(/<\/?strong>/g, "");
      const number = this.marker(el)
        .replace(/[\s\u00a0]+/g, " ")
        .trim();
      if (number) html = `${escape(number)} ${html}`;
    }
    html = html.replace(/^(?:\s|<br>)+|(?:\s|<br>)+$/g, "");
    const attrs =
      (align ? ` data-align="${align}"` : "") +
      (indent > 0 ? ` data-indent="${indent}"` : "");
    const tag = level ? `h${level}` : "p";
    return `<${tag}${attrs}>${html}</${tag}>`;
  }

  private list(el: HTMLElement, marks: Marks): string {
    const tag = el.tagName.toLowerCase();
    let attrs = "";
    if (tag === "ol") {
      const css = this.style(el)["list-style-type"] ?? "";
      const kind =
        ({ "lower-alpha": "a", "lower-latin": "a", "upper-alpha": "A", "upper-latin": "A", "lower-roman": "i", "upper-roman": "I" } as Record<string, string>)[css] ??
        el.getAttribute("type") ??
        ""; // prettier-ignore
      const start = el.getAttribute("start") ?? "";
      if (/^\d+$/.test(start) && start !== "1") attrs += ` start="${start}"`;
      if (/^[aAiI]$/.test(kind)) attrs += ` type="${kind}"`;
    }
    let items = "";
    for (const child of Array.from(el.children)) {
      if (!(child instanceof HTMLElement)) continue;
      if (child.tagName === "LI") {
        items += `<li>${this.blocks(child.childNodes, this.marks(child, marks)) || "<p></p>"}</li>`;
      } else if (child.tagName === "UL" || child.tagName === "OL") {
        // Word on the web puts a deeper list beside its item, not in it.
        const inner = this.list(child, marks);
        items = items.endsWith("</li>")
          ? `${items.slice(0, -5)}${inner}</li>`
          : `${items}<li>${inner}</li>`;
      }
    }
    return items ? `<${tag}${attrs}>${items}</${tag}>` : "";
  }

  private table(el: HTMLElement, marks: Marks): string {
    const rows = Array.from(el.querySelectorAll("tr")).filter(
      (r) => r.closest("table") === el,
    );
    const body = rows.map((row) => {
      const cells = Array.from(row.children).filter(
        (c): c is HTMLElement => c instanceof HTMLElement && /^T[DH]$/.test(c.tagName),
      );
      const html = cells.map((cell) => {
        const tag = cell.tagName.toLowerCase();
        const span = ["colspan", "rowspan"]
          .map((n) => [n, cell.getAttribute(n) ?? ""] as const)
          .filter(([, v]) => /^\d+$/.test(v) && v !== "1")
          .map(([n, v]) => ` ${n}="${v}"`)
          .join("");
        const inside = this.blocks(cell.childNodes, this.marks(cell, marks)) || "<p></p>";
        return `<${tag}${span}>${inside}</${tag}>`;
      });
      return html.length ? `<tr>${html.join("")}</tr>` : "";
    });
    const html = body.join("");
    return html ? `<table><tbody>${html}</tbody></table>` : "";
  }

  blocks(nodes: ArrayLike<Node>, marks: Marks = {}, centred = false): string {
    let out = "";
    let loose = "";
    let items: Item[] = [];
    const flush = () => {
      const html = loose.replace(/^(?:\s|<br>)+|(?:\s|<br>)+$/g, "");
      if (html) out += centred ? `<p data-align="center">${html}</p>` : `<p>${html}</p>`;
      loose = "";
    };
    const listed = () => {
      if (items.length) out += nest(items);
      items = [];
    };
    for (const node of Array.from(nodes)) {
      if (this.isInline(node)) {
        const html = this.inline(node, marks);
        // The space between two blocks is layout, not words.
        if (html.trim() || loose) {
          if (html.trim()) listed();
          loose += html;
        }
        continue;
      }
      const el = node as HTMLElement;
      flush();
      const list = this.style(el)["mso-list"]?.match(/^(\S+)\s+level(\d+)/i);
      if (list && el.tagName === "P") {
        const own = this.marks(el, marks);
        const html = Array.from(el.childNodes, (c) => this.inline(c, own)).join("");
        const text = html.replace(/^(?:\s|<br>)+|(?:\s|<br>)+$/g, "");
        items.push({
          level: Number(list[2]),
          list: list[1]!,
          html: `<p>${text}</p>`,
          ...marker(this.marker(el)),
        });
        continue;
      }
      listed();
      if (
        /^(P|H[1-6])$/.test(el.tagName) &&
        Array.from(el.childNodes).every((c) => this.isInline(c))
      )
        out += this.paragraph(el, marks, centred);
      else if (el.tagName === "UL" || el.tagName === "OL") out += this.list(el, marks);
      else if (el.tagName === "TABLE") out += this.table(el, marks);
      else if (el.tagName !== "HR") {
        const middle =
          centred || el.tagName === "CENTER" || el.getAttribute("align") === "center" ||
          this.style(el)["text-align"] === "center"; // prettier-ignore
        out += this.blocks(el.childNodes, this.marks(el, marks), middle);
      }
    }
    flush();
    listed();
    return out;
  }
}

export function fromClipboard(html: string): string {
  // Copied from the editor itself: already what it holds.
  if (/data-pm-slice/.test(html)) return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  const known = classes(doc);
  return new Reader(known)
    .blocks(doc.body.childNodes)
    .replace(/(?:<p><\/p>){2,}/g, "<p></p>");
}
