/** How large a chart's frame is, in pixels, for one laid out by its size. */
"use client";

import * as React from "react";

export function useSize(host: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  React.useEffect(() => {
    const frame = host.current;
    if (!frame) return;
    const seen = new ResizeObserver(([entry]) =>
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    seen.observe(frame);
    return () => seen.disconnect();
  }, [host]);
  return size;
}

/** A letter of a chart's small text, in pixels, a little over its average. */
export const LETTER = 6.8;

/** What of a name goes on so many lines of a width: whole words, then dots. */
export function fitWords(name: string, width: number, lines: number): string {
  const across = Math.floor(width / LETTER);
  const kept: string[] = [];
  let line = 1;
  let used = 0;
  for (const word of name.split(" ")) {
    if (used && used + 1 + word.length > across) {
      if (line === lines) return `${kept.join(" ").replace(/[,·-]$/, "")}…`;
      line += 1;
      used = word.length;
    } else used += (used ? 1 : 0) + word.length;
    kept.push(word);
  }
  return name;
}
