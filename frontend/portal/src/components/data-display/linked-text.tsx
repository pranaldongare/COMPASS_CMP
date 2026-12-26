/**
 * Plain text with its web addresses made clickable (2026-12-08).
 *
 * A notice is stored and hashed as plain text, so it is shown as plain text -
 * but a website in it ("https://www.samsungsparc.com", "www.example.org")
 * should open when clicked. Only `http(s)://` and `www.` addresses become
 * links, always with an `http`/`https` href, opened in a new tab without a
 * referrer. Nothing else in the text is interpreted: no markup, no HTML.
 * Trailing punctuation that ends a sentence stays outside the link.
 */
import * as React from "react";

const ADDRESS = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
const TRAILING = /[.,;:!?)\]}'"]+$/;

export type Piece = { text: string; href?: string };

export function splitLinks(text: string): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(ADDRESS)) {
    const start = m.index ?? 0;
    let found = m[0];
    // A closing bracket that the address itself opened stays in it.
    const trail = found.match(TRAILING)?.[0] ?? "";
    let cut = trail;
    if (trail.startsWith(")") && found.includes("(")) cut = trail.slice(1);
    if (cut) found = found.slice(0, found.length - cut.length);
    if (found.replace(/^(?:https?:\/\/|www\.)/i, "").length === 0) continue;
    if (start > last) out.push({ text: text.slice(last, start) });
    const href = /^https?:\/\//i.test(found) ? found : `https://${found}`;
    out.push({ text: found, href });
    last = start + found.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export function LinkedText({ text }: { text: string | null | undefined }) {
  if (!text) return null;
  return (
    <>
      {splitLinks(text).map((p, i) =>
        p.href ? (
          <a
            key={i}
            href={p.href}
            target="_blank"
            rel="noopener noreferrer"
            className="wrap-anywhere text-accent-text underline underline-offset-2"
          >
            {p.text}
          </a>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        ),
      )}
    </>
  );
}
