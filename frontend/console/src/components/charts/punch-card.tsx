/**
 * When it happens: the days of the week against the hours of the day, each hour
 * the deeper the more there was in it, and over them the hours of every day
 * together. A day that is one date can be opened.
 */
"use client";

import * as React from "react";

import { heatStep } from "@/components/charts/heat";
import { NoData, number } from "@/components/charts/panel";
import { useTip } from "@/components/charts/tip";
import { cn } from "@/lib/format";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function hourName(h: number): string {
  return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;
}

export function PunchCard({
  hours,
  one,
  many,
  empty,
  onPick,
}: {
  /** Seven days from Monday, each of 24 hours. */
  hours: number[][];
  one: string;
  many: string;
  empty: string;
  /** Opens a weekday; absent for one that is several dates. */
  onPick: (weekday: number) => (() => void) | undefined;
}) {
  const { host, on, note } = useTip();
  const [column, setColumn] = React.useState<number | null>(null);
  const most = Math.max(0, ...hours.flat());
  if (most === 0) return <NoData>{empty}</NoData>;
  const day = hours.findIndex((d) => d.includes(most));
  const busiest = `${DAYS[day]}, ${hourName(hours[day].indexOf(most))}`;
  const every = Array.from({ length: 24 }, (_, h) => hours.reduce((n, d) => n + d[h], 0));
  const tallest = Math.max(...every);
  const between = (h: number) => `${hourName(h)} to ${hourName((h + 1) % 24)}`;
  const said = (n: number) => `${number(n)} ${n === 1 ? one : many}`;
  return (
    <div ref={host} className="relative flex flex-1 flex-col justify-center">
      <div
        role="group"
        aria-label={`${many} by weekday and hour. The most: ${number(most)} on ${busiest}.`}
        className="grid grid-cols-[2.5rem_repeat(24,minmax(0,1fr))] gap-[3px]"
      >
        <span aria-hidden="true" />
        {every.map((n, h) => (
          <span
            key={h}
            aria-hidden="true"
            className="mb-1 flex h-11 items-end"
            {...on(said(n), `Every day, ${between(h)}`, (inside) =>
              setColumn(inside ? h : null),
            )}
          >
            <span
              className={cn(
                "chart-rise w-full rounded-t-[3px] bg-linear-to-t from-[var(--bar-from)] to-[var(--viz-one)] transition-opacity",
                column !== null && column !== h && "opacity-35",
              )}
              // By its root, as a quiet hour would else not be seen at all.
              style={{ height: `${n ? Math.max(6, Math.sqrt(n / tallest) * 100) : 0}%` }}
            />
          </span>
        ))}
        {hours.map((counts, d) => {
          const pick = counts.some((n) => n > 0) ? onPick(d) : undefined;
          return [
            pick ? (
              <button
                key={DAYS[d]}
                type="button"
                aria-label={`${DAYS[d]}: ${said(counts.reduce((n, c) => n + c, 0))}`}
                onClick={pick}
                className="cursor-pointer rounded text-left text-2xs font-semibold text-accent-text hover:underline focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none"
              >
                {DAYS[d].slice(0, 3)}
              </button>
            ) : (
              <span
                key={DAYS[d]}
                className="flex items-center text-2xs text-text-muted"
                aria-hidden="true"
              >
                {DAYS[d].slice(0, 3)}
              </span>
            ),
            ...counts.map((n, h) => (
              <span
                key={`${d}-${h}`}
                aria-hidden="true"
                className={cn(
                  "h-6 rounded-[5px] transition-[background-color,box-shadow,opacity] duration-300 hover:shadow-[0_0_0_2px_var(--accent-border)]",
                  pick && "cursor-pointer",
                  column !== null && column !== h && "opacity-35",
                )}
                style={{ background: `var(--heat-${heatStep(n, most)})` }}
                onClick={pick}
                {...on(said(n), `${DAYS[d]}, ${between(h)}`)}
              />
            )),
          ];
        })}
        <span aria-hidden="true" />
        {Array.from({ length: 8 }, (_, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="col-span-3 pt-0.5 text-2xs whitespace-nowrap text-text-subtle"
          >
            <span className={cn(i % 2 === 1 && "max-sm:hidden")}>{hourName(i * 3)}</span>
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 text-2xs text-text-muted">
        <span>
          Busiest: <span className="font-semibold text-text">{busiest}</span>
        </span>
        <span className="flex items-center gap-1" aria-hidden="true">
          Less
          {[1, 2, 3, 4, 5].map((s) => (
            <span
              key={s}
              className="size-3 rounded-[3px]"
              style={{ background: `var(--heat-${s})` }}
            />
          ))}
          More
        </span>
      </div>
      {note}
    </div>
  );
}
