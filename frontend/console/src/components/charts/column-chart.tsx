/**
 * How much of each: columns side by side, one colour because it is one measure,
 * each with its number on top and its name under it.
 */
"use client";

import { NoData, number, percent, PRESS, TIP } from "@/components/charts/panel";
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
  return (
    <ul className="flex min-h-48 flex-1 items-stretch justify-center">
      {columns.map((c, i) => {
        const column = (
          <>
            {/* The height is shared by all, so the feet stand on one line. */}
            <span className="flex w-full flex-1 flex-col items-center justify-end border-b border-border-strong">
              <span className="tabular mb-1 text-xs font-bold text-text">
                {number(c.count)}
              </span>
              <span
                className="w-6 rounded-t-[4px] bg-linear-to-t from-[var(--bar-from)] to-[var(--viz-one)] transition-[filter] group-hover:brightness-95"
                style={{ height: `${c.count ? Math.max(1.5, (c.count / most) * 80) : 0}%` }}
              />
            </span>
            <span className="mt-2 flex h-9 items-start justify-center text-center text-2xs leading-tight tracking-tight text-text-muted group-hover:text-text">
              {c.name}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                TIP,
                // Over the chart, clear of the numbers beside it, and never
                // past the card's edge.
                "bottom-full hidden text-left group-hover:block group-focus-visible:block",
                i < columns.length / 2 ? "left-0" : "right-0",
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
          "group relative flex h-full w-full flex-col items-center rounded-lg pt-1",
          c.picked && "bg-accent-subtle",
        );
        const said = `${c.of ? `${c.of}: ` : ""}${c.name}, ${number(c.count)}`;
        return (
          <li
            key={c.key}
            // A phone has room for the names of five, a tablet for eight.
            className={cn(
              "max-w-32 min-w-0 flex-1",
              i > 4 && "max-sm:hidden",
              i > 7 && "max-lg:hidden",
            )}
          >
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
