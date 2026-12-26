/**
 * A few counts against the largest of them: rings within rings, the fullest
 * going three quarters of the way round, and every one named with its number.
 */
"use client";

import Link from "next/link";
import * as React from "react";

import { NoData, number, PRESS } from "@/components/charts/panel";
import { cn } from "@/lib/format";

export interface RadialRow {
  key: string;
  name: string;
  count: number;
  /** In place of the count, where it is withheld: "< 5". */
  text?: string;
  /** Where the ones behind the number are listed. */
  href?: string;
}

export function RadialBars({
  rows,
  empty,
}: {
  /** Six at most, the outermost first. */
  rows: RadialRow[];
  empty: string;
}) {
  const [over, setOver] = React.useState<string | null>(null);
  const most = Math.max(0, ...rows.map((r) => r.count));
  if (most === 0 && !rows.some((r) => r.text)) return <NoData>{empty}</NoData>;
  const WIDTH = 9;
  const shown = rows.find((r) => r.key === over);
  // One of them, not their sum: a thing can be counted in two.
  const said = shown ?? rows.find((r) => r.count === most);
  const radius = (i: number) => 74 - i * (WIDTH + 3);
  return (
    <div className="flex flex-1 flex-wrap items-center gap-x-6 gap-y-4">
      <div className="relative mx-auto size-46 shrink-0">
        <svg viewBox="0 0 160 160" className="size-full -rotate-90" aria-hidden="true">
          {rows.map((r, i) => {
            const round = 2 * Math.PI * radius(i);
            const track = round * 0.75;
            return (
              <g
                key={r.key}
                fill="none"
                strokeWidth={WIDTH}
                strokeLinecap="round"
                className="transition-opacity"
                opacity={shown && shown.key !== r.key ? 0.3 : 1}
                onPointerEnter={() => setOver(r.key)}
                onPointerLeave={() => setOver(null)}
              >
                <circle
                  cx="80"
                  cy="80"
                  r={radius(i)}
                  stroke="var(--viz-track)"
                  strokeDasharray={`${track} ${round}`}
                />
                {r.count > 0 && (
                  <circle
                    cx="80"
                    cy="80"
                    r={radius(i)}
                    stroke="var(--viz-one)"
                    strokeDasharray={`${Math.max(0.5, (r.count / (most || 1)) * track)} ${round}`}
                    className="transition-[stroke-dasharray] duration-500"
                  />
                )}
              </g>
            );
          })}
        </svg>
        {/* In the quarter the rings leave open. */}
        <p className="absolute top-0 left-0 grid h-1/2 w-[46%] place-content-center text-center">
          <span className="text-xl leading-tight font-bold text-text">
            {said?.text ?? number(said?.count ?? 0)}
          </span>
          <span className="text-2xs leading-tight text-text-muted">{said?.name}</span>
        </p>
      </div>
      <ul className="min-w-46 flex-1" onPointerLeave={() => setOver(null)}>
        {rows.map((r) => {
          const row = (
            <>
              <span className="min-w-0 flex-1 leading-tight text-text">{r.name}</span>
              <span className="tabular font-semibold text-text">
                {r.text ?? number(r.count)}
              </span>
            </>
          );
          const box = cn(
            "flex items-center gap-2 rounded-md px-2 py-2 text-xs",
            over === r.key && "bg-surface-hover",
          );
          return (
            <li key={r.key} onPointerEnter={() => setOver(r.key)}>
              {r.href ? (
                <Link
                  href={r.href}
                  className={cn(box, PRESS)}
                  onFocus={() => setOver(r.key)}
                  onBlur={() => setOver(null)}
                >
                  {row}
                </Link>
              ) : (
                <div className={box}>{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
