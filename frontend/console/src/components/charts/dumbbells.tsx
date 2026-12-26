/**
 * Two counts of one thing, side by side for many: a dot for each on one scale,
 * and between them the bar that says how far apart they are.
 */
"use client";

import Link from "next/link";
import * as React from "react";

import { NoData, number, PRESS } from "@/components/charts/panel";
import { cn } from "@/lib/format";

export interface Pair {
  key: string;
  name: string;
  /** Null where the count is withheld: no dot, and `withheld` in its words. */
  from: number | null;
  to: number | null;
  href?: string;
}

const FROM = "bg-[var(--surface)] ring-[3px] ring-inset ring-[var(--part-3)]";
const TO = "bg-[var(--part-1)]";

export function Dumbbells({
  pairs,
  from,
  to,
  empty,
  say: words = number,
  withheld = "withheld",
  most: whole,
  lit,
  onLit,
}: {
  pairs: Pair[];
  /** What the two dots count: "Links opened", "Consents given". */
  from: string;
  to: string;
  empty: string;
  /** How a count is written, where it is not a plain number. */
  say?: (n: number) => string;
  /** What stands for a count too small to show: "< 5". */
  withheld?: string;
  /** The most there can be, where there is a most: 100 for a share. */
  most?: number;
  lit?: string | null;
  onLit?: (key: string | null) => void;
}) {
  const largest = Math.max(0, ...pairs.flatMap((p) => [p.from ?? 0, p.to ?? 0]));
  const most = whole ?? largest;
  const say = (n: number | null) => (n === null ? withheld : words(n));
  // Nothing but withheld counts is still something, not nothing.
  if (largest === 0 && !pairs.some((p) => p.from === null || p.to === null))
    return <NoData>{empty}</NoData>;
  const pointing = pairs.some((p) => p.key === lit);
  const at = (n: number) => (most > 0 ? (n / most) * 100 : 0);
  return (
    <div className="flex flex-1 flex-col">
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
        {[
          { says: from, look: FROM },
          { says: to, look: TO },
        ].map(({ says, look }) => (
          <li key={says} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn("size-3 rounded-full", look)} />
            {says}
          </li>
        ))}
      </ul>
      <ul
        className={cn(
          "-mx-2 flex flex-1 flex-col",
          pairs.length > 5 ? "justify-between" : "justify-center gap-3",
        )}
        onPointerLeave={() => onLit?.(null)}
      >
        {pairs.map((p) => {
          const known = [p.from, p.to].filter((n) => n !== null);
          const both = known.length === 2;
          const [low, high] = [Math.min(...known), Math.max(...known)];
          const row = (
            <>
              <span className="text-xs leading-tight text-text">{p.name}</span>
              <span aria-hidden="true" className="relative mx-2 h-6">
                <span className="absolute inset-x-0 top-1/2 h-px bg-[var(--viz-grid)]" />
                {both && (
                  <span
                    className="absolute top-1/2 h-1.5 -translate-y-1/2 bg-[var(--part-2)] transition-[left,width] duration-500"
                    style={{ left: `${at(low)}%`, width: `${at(high) - at(low)}%` }}
                  />
                )}
                {/* The second is smaller, so two on one spot are both seen. */}
                {p.from !== null && (
                  <span
                    className={cn(
                      "absolute top-1/2 size-[1.125rem] -translate-1/2 rounded-full transition-[left] duration-500",
                      FROM,
                    )}
                    style={{ left: `${at(p.from)}%` }}
                  />
                )}
                {p.to !== null && (
                  <span
                    className={cn(
                      "absolute top-1/2 size-2.5 -translate-1/2 rounded-full transition-[left] duration-500",
                      TO,
                    )}
                    style={{ left: `${at(p.to)}%` }}
                  />
                )}
              </span>
              <span className="tabular text-right text-xs font-semibold text-text">
                {say(p.from)} → {say(p.to)}
              </span>
            </>
          );
          const box =
            "grid w-full grid-cols-[minmax(0,13rem)_minmax(0,1fr)_4.5rem] items-center gap-3 rounded-lg px-2 py-1 text-left max-sm:grid-cols-[minmax(0,8rem)_minmax(0,1fr)_4.5rem]";
          return (
            <li
              key={p.key}
              onPointerEnter={() => onLit?.(p.key)}
              className={cn(
                "transition-opacity",
                pointing && p.key !== lit && "opacity-35",
              )}
            >
              {p.href ? (
                <Link
                  href={p.href}
                  aria-label={`${p.name}: ${from} ${say(p.from)}, ${to} ${say(p.to)}`}
                  className={cn(box, PRESS)}
                  onFocus={() => onLit?.(p.key)}
                  onBlur={() => onLit?.(null)}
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
