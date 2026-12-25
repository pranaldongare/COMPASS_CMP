/**
 * How many each month, and of what: a column to a month, its parts one on the
 * other. The pointer, or the arrow keys, read a month in full; a name in the key
 * lights that part alone. The staff console's columns, without its ranges.
 */
"use client";

import * as React from "react";

import { NoData, number, TIP } from "@/components/charts/panel";
import { type Slot, slotColor } from "@/components/charts/ring-chart";
import { cn } from "@/lib/format";

export interface Month {
  key: string;
  /** In the note: "December 2026". */
  name: string;
  /** On the axis: "Dec". */
  short: string;
}

export interface Layer {
  key: string;
  name: string;
  slot: Slot;
  /** One for each month. */
  values: number[];
}

/** Round gridlines from nought to past the top, four at most. */
function gridlines(max: number): number[] {
  const raw = Math.max(1, max) / 3;
  const size = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * size).find((s) => s >= raw) ?? raw);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

export function MonthColumns({
  months,
  layers,
  name,
  empty,
}: {
  months: Month[];
  /** From the baseline up. */
  layers: Layer[];
  /** What the chart is of, for a screen reader: "Updates by month". */
  name: string;
  empty: string;
}) {
  const [at, setAt] = React.useState<number | null>(null);
  const [lit, setLit] = React.useState<string | null>(null);
  const last = months.length - 1;
  const totals = months.map((_, i) => layers.reduce((n, l) => n + l.values[i], 0));
  const most = Math.max(0, ...totals);
  if (most === 0) return <NoData>{empty}</NoData>;

  const lines = gridlines(most);
  const top = lines[lines.length - 1];
  const x = (i: number) => ((i + 0.5) / months.length) * 100;
  const y = (n: number) => (n / top) * 100;
  const read = at ?? last;

  return (
    <div className="flex min-h-64 flex-1 flex-col">
      <ul className="-ml-2 flex flex-wrap gap-1" onPointerLeave={() => setLit(null)}>
        {layers.map((l) => (
          <li
            key={l.key}
            onPointerEnter={() => setLit(l.key)}
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs text-text-muted"
          >
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full"
              style={{ background: slotColor(l.slot) }}
            />
            {l.name}
            <span className="tabular font-semibold text-text">
              {number(l.values.reduce((n, v) => n + v, 0))}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-1 pt-8">
        <div className="relative w-7 shrink-0" aria-hidden="true">
          {lines.map((n) => (
            <span
              key={n}
              className="tabular absolute right-2.5 translate-y-1/2 text-2xs text-text-subtle"
              style={{ bottom: `${y(n)}%` }}
            >
              {number(n)}
            </span>
          ))}
        </div>
        <div
          // Moved along with the arrow keys, a month at a time, and read out.
          role="slider"
          tabIndex={0}
          aria-label={name}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={read}
          aria-valuetext={`${months[read].name}: ${number(totals[read])}`}
          className="relative min-w-0 flex-1 touch-pan-y rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-border)]"
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const i = Math.floor(((e.clientX - box.left) / box.width) * months.length);
            setAt(Math.max(0, Math.min(last, i)));
          }}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setAt(null);
            const to = {
              ArrowLeft: read - 1,
              ArrowDown: read - 1,
              ArrowRight: read + 1,
              ArrowUp: read + 1,
              Home: 0,
              End: last,
            }[e.key];
            if (to === undefined) return;
            e.preventDefault();
            setAt(Math.max(0, Math.min(last, to)));
          }}
        >
          {lines.map((n) => (
            <span
              key={n}
              aria-hidden="true"
              className="absolute inset-x-0 h-px"
              style={{
                bottom: `${y(n)}%`,
                background: n === 0 ? "var(--border-strong)" : "var(--viz-grid)",
              }}
            />
          ))}
          {at !== null && (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 rounded-md bg-accent-subtle opacity-60"
              style={{
                left: `${(at / months.length) * 100}%`,
                width: `${100 / months.length}%`,
              }}
            />
          )}
          {months.map((m, i) => (
            <span
              key={m.key}
              aria-hidden="true"
              className="chart-rise absolute bottom-0 flex -translate-x-1/2 flex-col-reverse gap-0.5"
              style={{
                left: `${x(i)}%`,
                width: `min(2.25rem, ${56 / months.length}%)`,
                height: `${y(totals[i])}%`,
              }}
            >
              {layers
                .filter((l) => l.values[i] > 0)
                .map((l) => (
                  <span
                    key={l.key}
                    className="min-h-0.5 transition-opacity last:rounded-t-md"
                    style={{
                      flexGrow: l.values[i],
                      flexBasis: 0,
                      background: slotColor(l.slot),
                      opacity: lit && lit !== l.key ? 0.18 : 1,
                    }}
                  />
                ))}
            </span>
          ))}
          {at === null
            ? totals.map(
                (n, i) =>
                  n > 0 && (
                    <span
                      key={months[i].key}
                      aria-hidden="true"
                      className="tabular absolute mb-1 -translate-x-1/2 rounded-sm bg-surface px-1 text-2xs font-bold text-text"
                      style={{ left: `${x(i)}%`, bottom: `${y(n)}%` }}
                    >
                      {number(n)}
                    </span>
                  ),
              )
            : months[at] && (
                <span
                  aria-hidden="true"
                  className={cn(TIP, "top-0 min-w-44")}
                  style={
                    x(at) > 50
                      ? { right: `calc(${100 - (at / months.length) * 100}% + 0.5rem)` }
                      : { left: `calc(${((at + 1) / months.length) * 100}% + 0.5rem)` }
                  }
                >
                  <span className="flex justify-between gap-6 font-bold text-text">
                    {months[at].name}
                    <span className="tabular">{number(totals[at])}</span>
                  </span>
                  {[...layers].reverse().map((l) => (
                    <span
                      key={l.key}
                      className="mt-1 flex items-center gap-1.5 text-text-muted"
                    >
                      <span
                        className="size-2 rounded-full"
                        style={{ background: slotColor(l.slot) }}
                      />
                      <span className="flex-1">{l.name}</span>
                      <span className="tabular pl-4 text-text">{number(l.values[at])}</span>
                    </span>
                  ))}
                </span>
              )}
        </div>
      </div>
      <div className="relative ml-7 h-6" aria-hidden="true">
        {months.map((m, i) => (
          <span
            key={m.key}
            className={cn(
              "absolute top-2 -translate-x-1/2 text-2xs whitespace-nowrap text-text-subtle",
              // A phone has room for every other one.
              months.length > 8 && (last - i) % 2 === 1 && "max-sm:hidden",
            )}
            style={{ left: `${x(i)}%` }}
          >
            {m.short}
          </span>
        ))}
      </div>
      {/* In a box of its own: a table is as wide as its words, hidden or not. */}
      <div className="sr-only">
        <table>
          <caption>{name}</caption>
          <thead>
            <tr>
              <th scope="col">Month</th>
              {layers.map((l) => (
                <th key={l.key} scope="col">
                  {l.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {months.map((m, i) => (
              <tr key={m.key}>
                <th scope="row">{m.name}</th>
                {layers.map((l) => (
                  <td key={l.key}>{l.values[i]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
