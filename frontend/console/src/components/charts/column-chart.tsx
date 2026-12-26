/**
 * How much of each: columns side by side, one colour because it is one measure,
 * each with its number on top and its name under it.
 */
"use client";

import * as React from "react";

import { NoData, number, percent, PRESS, TIP } from "@/components/charts/panel";
import { useSize } from "@/components/charts/size";
import { cn } from "@/lib/format";

export interface Column {
  key: string;
  count: number;
  name: string;
  /** What it belongs to, said in the note: an event's area. */
  of?: string;
  onPick?: () => void;
  picked?: boolean;
}

/** A letter of a name under its column, in pixels, and the gap beside it. */
const LETTER = 6.5;
const GAP = 4;
/** What the smallest phone shows: under this, a long word breaks instead. */
const LEAST = 4;

/** How many columns a width has room for, with no word of a name cut in two. */
function roomFor(columns: Column[], width: number): number {
  let word = 0;
  let room = 0;
  for (const c of columns) {
    word = Math.max(word, ...c.name.split(" ").map((w) => w.length));
    if ((room + 1) * (word * LETTER + GAP) > width) break;
    room += 1;
  }
  return Math.max(LEAST, room);
}

export function ColumnChart({
  columns,
  total,
  empty,
}: {
  columns: Column[];
  /** What the shares are of. */
  total: number;
  empty: string;
}) {
  const most = Math.max(0, ...columns.map((c) => c.count));
  if (most === 0) return <NoData>{empty}</NoData>;
  return <Columns columns={columns} total={total} most={most} />;
}

/** The columns themselves, apart, so their frame is there to be measured. */
function Columns({
  columns,
  total,
  most,
}: {
  columns: Column[];
  total: number;
  most: number;
}) {
  const host = React.useRef<HTMLUListElement>(null);
  const { w } = useSize(host);
  const room = w ? roomFor(columns, w) : columns.length;
  const shown = columns.filter((c, i) => i < room || c.picked);
  return (
    <ul
      ref={host}
      className="grid min-h-48 flex-1 auto-cols-[minmax(0,8rem)] grid-flow-col grid-rows-[minmax(0,1fr)_auto] justify-center"
    >
      {shown.map((c, i) => {
        const column = (
          <>
            {/* The two rows are shared by all: the feet stand on one line, and
                the names have the height of the longest. */}
            <span className="flex flex-col items-center justify-end border-b border-border-strong">
              <span className="tabular mb-1 text-xs font-bold text-text">
                {number(c.count)}
              </span>
              <span
                className="w-6 rounded-t-[4px] bg-linear-to-t from-[var(--bar-from)] to-[var(--viz-one)] transition-[filter] group-hover:brightness-95"
                style={{ height: `${c.count ? Math.max(1.5, (c.count / most) * 80) : 0}%` }}
              />
            </span>
            <span className="mt-2 min-h-9 text-center text-2xs leading-tight tracking-tight wrap-break-word text-text-muted group-hover:text-text">
              {c.name}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                TIP,
                // Over the chart, clear of the numbers beside it, and never
                // past the card's edge.
                "bottom-full hidden text-left group-hover:block group-focus-visible:block",
                i < shown.length / 2 ? "left-0" : "right-0",
              )}
            >
              <span className="block font-bold text-text">
                {number(c.count)} · {percent(c.count, total)}
              </span>
              <span className="block text-text-muted">
                {c.of ? `${c.of}: ${c.name}` : c.name}
              </span>
            </span>
          </>
        );
        const box = cn(
          "group relative row-span-2 grid w-full grid-cols-1 grid-rows-subgrid rounded-lg pt-1",
          c.picked && "bg-accent-subtle",
        );
        const said = `${c.of ? `${c.of}: ` : ""}${c.name}, ${number(c.count)}`;
        return (
          <li key={c.key} className="row-span-2 grid min-w-0 grid-cols-1 grid-rows-subgrid">
            {c.onPick ? (
              <button
                type="button"
                aria-label={said}
                aria-pressed={c.picked}
                onClick={c.onPick}
                className={cn(box, PRESS)}
              >
                {column}
              </button>
            ) : (
              <div className={box}>{column}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
