/**
 * How a value moves - a share, a number of days - against its target: a line,
 * for a value does not add up as a count does. A moment with nothing to measure
 * is a gap in it, not a nought. The pointer, or the arrow keys, read one moment.
 */
"use client";

import * as React from "react";

import { NoData, TIP } from "@/components/charts/panel";
import type { Moment } from "@/components/charts/stacked-area";
import { cn } from "@/lib/format";

export function RateLine({
  moments,
  values,
  target,
  most,
  say,
  name,
  empty,
}: {
  moments: Moment[];
  /** One for each moment; null where there is none. */
  values: (number | null)[];
  target: number | null;
  /** The most there can be, where there is a most: 100 for a share. */
  most?: number;
  say: (n: number) => string;
  name: string;
  empty: string;
}) {
  const [at, setAt] = React.useState<number | null>(null);
  const known = values.flatMap((v, i) => (v === null ? [] : [{ i, v }]));
  if (known.length < 2) return <NoData>{empty}</NoData>;
  const last = moments.length - 1;
  const top = most ?? (Math.max(...known.map((k) => k.v), target ?? 0) * 1.15 || 1);
  const x = (i: number) => (i / last) * 100;
  const y = (v: number) => 100 - (v / top) * 100;
  const lines = [0, top / 2, top];
  const read = at ?? known[known.length - 1].i;
  // Drawn through the ones that are, a gap where one after another is missing.
  const path = known
    .map(({ i, v }, k) => `${k > 0 && known[k - 1].i === i - 1 ? "L" : "M"}${x(i)} ${y(v)}`)
    .join("");
  const every = Math.ceil(moments.length / 7);
  const shown = values[read];
  return (
    <div className="flex min-h-72 flex-1 flex-col">
      <div className="flex flex-1 pt-3">
        <div className="relative w-14 shrink-0" aria-hidden="true">
          {lines.map((n) => (
            <span
              key={n}
              className="tabular absolute right-2.5 translate-y-1/2 text-2xs whitespace-nowrap text-text-subtle"
              style={{ bottom: `${100 - y(n)}%` }}
            >
              {say(Math.round(n * 10) / 10)}
            </span>
          ))}
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={name}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={read}
          aria-valuetext={`${moments[read].name}: ${shown === null ? "none" : say(shown)}`}
          className="relative mr-3 min-w-0 flex-1 touch-pan-y rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-border)]"
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const i = Math.round(((e.clientX - box.left) / box.width) * last);
            setAt(Math.max(0, Math.min(last, i)));
          }}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const to = { ArrowLeft: read - 1, ArrowRight: read + 1, Home: 0, End: last }[
              e.key
            ];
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
                top: `${y(n)}%`,
                background: n === 0 ? "var(--border-strong)" : "var(--viz-grid)",
              }}
            />
          ))}
          {target !== null && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 border-t-2 border-dashed border-[var(--part-1)]"
              style={{ top: `${y(target)}%` }}
            >
              <span className="absolute right-0 bottom-1 rounded bg-surface px-1 text-2xs font-semibold text-accent-text">
                target {say(target)}
              </span>
            </span>
          )}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="chart-wipe absolute inset-0 size-full overflow-visible"
          >
            <path
              d={path}
              fill="none"
              stroke="var(--viz-one)"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {known.map(({ i, v }) => (
            <span
              key={i}
              aria-hidden="true"
              className={cn(
                "absolute -translate-1/2 rounded-full bg-[var(--viz-one)] ring-2 ring-[var(--surface)]",
                i === read ? "size-3" : "size-2",
              )}
              style={{ left: `${x(i)}%`, top: `${y(v)}%` }}
            />
          ))}
          {at !== null && (
            <span
              aria-hidden="true"
              className={cn(TIP, "top-0")}
              style={
                x(at) > 50
                  ? { right: `calc(${100 - x(at)}% + 0.75rem)` }
                  : { left: `calc(${x(at)}% + 0.75rem)` }
              }
            >
              <span className="block font-bold text-text">
                {shown === null ? "None" : say(shown)}
              </span>
              <span className="block text-text-muted">{moments[at].name}</span>
            </span>
          )}
        </div>
      </div>
      <div className="@container relative mr-3 ml-14 h-5" aria-hidden="true">
        {moments.map((m, i) =>
          (last - i) % every === 0 ? (
            <span
              key={m.key}
              className={cn(
                "absolute top-2 text-2xs whitespace-nowrap text-text-subtle",
                ((last - i) / every) % 2 === 1 && "@max-[31rem]:hidden",
                i === last ? "-translate-x-full" : i > 0 && "-translate-x-1/2",
              )}
              style={{ left: `${x(i)}%` }}
            >
              {m.short}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}
