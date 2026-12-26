/**
 * A column's heading (2026-12-24). It sets how wide the column is, by what the
 * words say it holds, and leaves the words on the table for a phone.
 */
import * as React from "react";

import { Th as PlainTh } from "@/components/ui/primitives";

/**
 * What a column needs, in rem, by what it holds: a date is as wide on Projects
 * as on Exports, so the eye finds it in the same measure on every list.
 */
const WIDTHS: [RegExp, number][] = [
  [/^actions$/i, 13],
  [/^action$/i, 8.6],
  [/ id$|^id$/i, 6.2],
  [/^(purposes|subjects|declared|mapped|version)$/i, 6.2],
  [/^data subject$|^email or mobile$|^contact$/i, 16],
  [/^reference$|sha-/i, 9.6],
  [/^internal name$/i, 9.4],
  [/^code$/i, 10],
  [/^type$|^person type$|^country$|^retention$/i, 7],
  [/^languages$|^active links$|^registrations$|^uses$|^rows$/i, 8.4],
  [/^(processors|hr pocs|templates|consents|people|answers|activities)$/i, 8.4],
  [/^falls due$/i, 9],
  [/^project status$/i, 10.2],
  [/status$|^state$/i, 9],
  [
    /^(updated|published|expires|received|recorded|generated|uploaded|when|made|changed|queued)$/i,
    10.4,
  ],
  [/^(approved on|registered|collected|created|given|due)$|confirmed$/i, 9],
  [/ by$/i, 9.2],
  [/^role$/i, 11],
  [/^lawful basis$/i, 9.4],
  [/^site$|^location$|^accountable$|^authoritative for$/i, 11],
];

export function columnWidth(label: string): number {
  return WIDTHS.find(([words]) => words.test(label.trim()))?.[1] ?? 13;
}

/**
 * The columns that give way when a list is short of room: names and long text,
 * which take another line. A reference, a date, a state, a count or a button
 * keeps its whole width.
 */
const LONG_TEXT =
  /^(project|projects\/hr activity|site|source|processor|contact|who|name|legal name|email or mobile|data subject|operated by|location|data collected|contract|event|actor|record|notice|purpose|internal name|category|activity|template)$/i;

/**
 * The columns whose value may take two short lines where the window is narrower
 * than a laptop's: a date and its time, a hash, a person's two names, a kind and
 * its section of the Act.
 */
const TWO_LINES =
  /^(updated|published|expires|received|recorded|generated|uploaded|when|queued|made|changed|due|kind|exchange|data collection owner)$|sha-| by$/i;
/** What such a column then takes of its width; the stylesheet's `--t-two`. */
const TWO_LINES_SHARE = 0.68;

/**
 * Tells the table what the stylesheet needs of its columns: each heading as
 * `--c1`, `--c2`..., to label the values when a phone shows a row as a block,
 * and the widths added up (`--sum`, of which `--soft` is long text, over
 * `--cols` columns), to share out the room.
 */
function tellTable(el: HTMLElement | null) {
  const row = el?.closest("tr");
  const table = row?.closest("table");
  if (!row || !table) return;
  let sum = 0;
  let soft = 0;
  let tight = 0;
  const two: number[] = [];
  Array.from(row.cells).forEach((th, i) => {
    const width = Number(th.style.getPropertyValue("--w")) || 10;
    const wraps = !th.dataset.soft && TWO_LINES.test((th.textContent ?? "").trim());
    sum += width;
    tight += wraps ? width * TWO_LINES_SHARE : width;
    if (wraps) two.push(i + 1);
    if (th.dataset.soft) soft += width;
    table.style.setProperty(`--c${i + 1}`, JSON.stringify((th.textContent ?? "").trim()));
  });
  table.style.setProperty("--sum", sum.toFixed(2));
  table.style.setProperty("--sum-tight", tight.toFixed(2));
  table.dataset.two = two.join(" ");
  table.style.setProperty("--soft", Math.max(soft, 1).toFixed(2));
  table.style.setProperty("--cols", String(row.cells.length));
}

export function Th({
  children,
  width,
  style,
  ...props
}: React.ComponentProps<typeof PlainTh> & {
  /** In rem, where the words do not say how much the column holds. */
  width?: number;
}) {
  const label = typeof children === "string" ? children : "";
  return (
    <PlainTh
      style={{ "--w": width ?? columnWidth(label), ...style } as React.CSSProperties}
      data-soft={LONG_TEXT.test(label.trim()) || undefined}
      {...props}
    >
      <span ref={tellTable} className="col-label block truncate">
        {children}
      </span>
    </PlainTh>
  );
}
