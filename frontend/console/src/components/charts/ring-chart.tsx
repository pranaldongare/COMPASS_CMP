/**
 * How a whole divides: a ring, and beside it every part by name with its number
 * and share. The ring has four parts at most; rows that share a slot are drawn
 * as one, and each still has its own line in the list.
 *
 * A slot is a colour that belongs to the thing, not to its rank, so a filter
 * never repaints what is left. See `--part-1` to `--part-4` in
 * console-content.css: strong and pale by turns, so neighbours are told apart.
 */
"use client";

import * as React from "react";

import { NoData, number, percent, PRESS } from "@/components/charts/panel";
import { cn } from "@/lib/format";

export type Slot = 1 | 2 | 3 | 4;

export const slotColor = (slot: Slot) => `var(--part-${slot})`;

/** As many rows as are listed at first. */
const FEW = 6;

export interface RingRow {
  key: string;
  name: string;
  count: number;
  slot: Slot;
  onPick?: () => void;
  picked?: boolean;
}

export function RingChart({
  rows,
  centre,
  empty,
  lit,
  onLit,
}: {
  rows: RingRow[];
  /** What the total counts: "entries". */
  centre: string;
  empty: string;
  /** The row the page is pointing at, here or in another chart. */
  lit: string | null;
  onLit: (key: string | null) => void;
}) {
  const [all, setAll] = React.useState(false);
  const total = rows.reduce((n, r) => n + r.count, 0);
  if (total === 0) return <NoData>{empty}</NoData>;

  const R = 56;
  const ROUND = 2 * Math.PI * R;
  const parts = ([1, 2, 3, 4] as const)
    .map((slot) => ({
      slot,
      count: rows.reduce((n, r) => n + (r.slot === slot ? r.count : 0), 0),
    }))
    .filter((p) => p.count > 0);
  const starts = parts.map((_, i) =>
    parts.slice(0, i).reduce((n, p) => n + (p.count / total) * ROUND, 0),
  );
  // The one the page is asked for stays lit until the pointer is on another.
  const shown = rows.find((r) => r.key === lit) ?? rows.find((r) => r.picked);
  // The first few, and the one asked for wherever it stands; the rest on a press.
  const listed =
    all || rows.length <= FEW + 1 ? rows : rows.filter((r, i) => i < FEW || r.picked);
  const more = rows.length - listed.length;
  const long = listed.length > FEW + 1;

  return (
    <div className="flex flex-1 flex-wrap items-center gap-x-6 gap-y-4">
      <div className={cn("relative mx-auto shrink-0", long ? "size-40" : "size-46")}>
        <svg viewBox="0 0 140 140" className="size-full -rotate-90" aria-hidden="true">
          {parts.map((p, i) => {
            const length = (p.count / total) * ROUND;
            const drawn = Math.max(1, length - (parts.length > 1 ? 2.5 : 0));
            return (
              <circle
                key={p.slot}
                cx="70"
                cy="70"
                r={R}
                fill="none"
                stroke={slotColor(p.slot)}
                strokeWidth="17"
                strokeDasharray={`${drawn} ${ROUND - drawn}`}
                strokeDashoffset={-starts[i]}
                className="transition-opacity"
                opacity={shown && shown.slot !== p.slot ? 0.3 : 1}
              />
            );
          })}
        </svg>
        <p className="absolute inset-0 grid place-content-center text-center">
          <span className="text-2xl leading-tight font-bold text-text">
            {number(shown?.count ?? total)}
          </span>
          <span className="mx-auto max-w-20 text-2xs leading-tight text-text-muted">
            {shown?.name ?? centre}
          </span>
        </p>
      </div>
      <ul
        className={cn("flex-1", long ? "min-w-52" : "min-w-46")}
        onPointerLeave={() => onLit(null)}
      >
        {listed.map((r) => {
          const row = (
            <>
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: slotColor(r.slot) }}
              />
              <span className="min-w-0 flex-1 leading-tight text-text">{r.name}</span>
              <span className="tabular font-semibold text-text">{number(r.count)}</span>
              <span className="tabular w-8 text-right text-text-muted">
                {percent(r.count, total)}
              </span>
            </>
          );
          const box = cn(
            "flex w-full items-center gap-2 rounded-md px-2 text-left text-xs",
            long ? "py-1" : "py-2",
            r.picked && "bg-accent-subtle",
          );
          return (
            <li key={r.key} onPointerEnter={() => onLit(r.key)}>
              {r.onPick ? (
                <button
                  type="button"
                  aria-pressed={r.picked}
                  onClick={r.onPick}
                  onFocus={() => onLit(r.key)}
                  onBlur={() => onLit(null)}
                  className={cn(box, PRESS)}
                >
                  {row}
                </button>
              ) : (
                <div className={box}>{row}</div>
              )}
            </li>
          );
        })}
        {(more > 0 || all) && (
          <li>
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll(!all)}
              className={cn(
                "mt-1 rounded-md px-2 py-1 text-xs font-semibold text-accent-text",
                PRESS,
              )}
            >
              {all ? "Show fewer" : `${more} more`}
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
