/**
 * What is left at each step: a band as tall as the step's count, narrowing into
 * the next. A step can be larger than the one before it, and the band widens.
 */
"use client";

import Link from "next/link";
import * as React from "react";

import { NoData, number, PRESS } from "@/components/charts/panel";
import { cn } from "@/lib/format";

export interface Step {
  key: string;
  name: string;
  count: number;
  /** In place of the count, where it is withheld: "< 5". */
  text?: string;
  /** The share carried from the step before, where it is a part of it. */
  carried?: string;
  href?: string;
}

export function Funnel({ steps, empty }: { steps: Step[]; empty: string }) {
  const [over, setOver] = React.useState<string | null>(null);
  const most = Math.max(0, ...steps.map((s) => s.count));
  if (most === 0 && !steps.some((s) => s.text)) return <NoData>{empty}</NoData>;
  const wide = 100 / steps.length;
  /** Half the band, of the hundred the drawing is tall. */
  const half = (n: number) => Math.max(1.5, (n / (most || 1)) * 50);
  return (
    <div className="flex min-h-64 flex-1 flex-col">
      <div className="relative min-h-40 flex-1">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="chart-wipe absolute inset-0 size-full"
        >
          {steps.map((s, i) => {
            const next = steps[i + 1];
            const [x0, x1] = [i * wide, (i + 1) * wide];
            const turn = x0 + wide * 0.62;
            const mid = (turn + x1) / 2;
            const [a, b] = [half(s.count), half(next?.count ?? s.count)];
            return (
              <path
                key={s.key}
                d={`M${x0} ${50 - a}H${turn}C${mid} ${50 - a} ${mid} ${50 - b} ${x1} ${50 - b}V${50 + b}C${mid} ${50 + b} ${mid} ${50 + a} ${turn} ${50 + a}H${x0}Z`}
                fill="var(--viz-one)"
                fillOpacity={0.9 - (i / steps.length) * 0.66}
                className="transition-opacity"
                opacity={over && over !== s.key ? 0.4 : 1}
              />
            );
          })}
        </svg>
        {/* The share carried stands on the turn from one step to the next. */}
        {steps.map(
          (s, i) =>
            s.carried && (
              <span
                key={s.key}
                className="tabular absolute top-1/2 -translate-1/2 rounded-full border border-border bg-surface px-1.5 py-0.5 text-2xs font-semibold text-accent-text shadow-[var(--shadow-xs)]"
                style={{ left: `${i * wide}%` }}
              >
                {s.carried}
              </span>
            ),
        )}
      </div>
      <ol
        className="mt-3 grid"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
        onPointerLeave={() => setOver(null)}
      >
        {steps.map((s) => {
          const words = (
            <>
              <span className="tabular block text-lg leading-tight font-bold text-text">
                {s.text ?? number(s.count)}
              </span>
              <span className="block text-2xs leading-tight text-text-muted">{s.name}</span>
            </>
          );
          const box = "block h-full rounded-lg px-1.5 py-1";
          return (
            <li key={s.key} onPointerEnter={() => setOver(s.key)}>
              {s.href ? (
                <Link
                  href={s.href}
                  className={cn(box, PRESS)}
                  onFocus={() => setOver(s.key)}
                  onBlur={() => setOver(null)}
                >
                  {words}
                </Link>
              ) : (
                <div className={box}>{words}</div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
