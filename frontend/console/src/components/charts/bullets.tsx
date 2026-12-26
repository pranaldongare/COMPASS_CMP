/**
 * Each value against what it should be: a bar as long as the value, and a mark
 * where the target is. Whether it is met is said by its sign, not by colour.
 */
"use client";

import { Check, CircleDashed, type LucideIcon, Minus, X } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { NoData, PRESS } from "@/components/charts/panel";
import { cn } from "@/lib/format";

export type Standing = "met" | "near" | "missed" | "none";

export interface Bullet {
  key: string;
  name: string;
  /** Null where there is nothing to count, or it is withheld. */
  value: number | null;
  /** The value in its own unit: "18.2%", "4 days". */
  text: string;
  target: number | null;
  /** "at most 5%". */
  aim?: string;
  standing: Standing;
  /** The most there can be, where there is a most: 100 for a share. */
  most?: number;
  href?: string;
}

const SIGN: Record<Standing, { icon: LucideIcon; says: string; look: string }> = {
  met: { icon: Check, says: "On target", look: "bg-accent-subtle text-accent-text" },
  near: {
    icon: Minus,
    says: "Close to the target",
    look: "bg-accent-subtle text-accent-text ring-1 ring-[var(--accent-border)]",
  },
  missed: { icon: X, says: "Off target", look: "bg-accent text-white" },
  none: { icon: CircleDashed, says: "Not judged", look: "bg-bg-inset text-text-subtle" },
};

export function Bullets({
  rows,
  name,
  empty,
  lit,
  onLit,
}: {
  rows: Bullet[];
  /** What the chart is of, for a screen reader. */
  name: string;
  empty: string;
  lit?: string | null;
  onLit?: (key: string | null) => void;
}) {
  if (rows.length === 0) return <NoData>{empty}</NoData>;
  const pointing = rows.some((r) => r.key === lit);
  // A list of words and no numbers has nothing to draw a bar of.
  const bare = rows.every((r) => r.value === null && r.target === null);
  return (
    <ul
      aria-label={name}
      className={cn(
        "-mx-2 flex flex-1 flex-col",
        rows.length > 4 ? "justify-between gap-0.5" : "justify-center gap-2",
      )}
      onPointerLeave={() => onLit?.(null)}
    >
      {rows.map((r) => {
        const sign = SIGN[r.standing];
        // Room past the larger of the two, so a bar and its mark are both seen.
        const top = r.most ?? (Math.max(r.value ?? 0, r.target ?? 0) * 1.2 || 1);
        const at = (n: number) => `${Math.min(100, (n / top) * 100)}%`;
        const row = (
          <>
            <span
              title={sign.says}
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full",
                sign.look,
              )}
            >
              <sign.icon className="size-3.5" aria-hidden="true" />
              <span className="sr-only">{sign.says}: </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2 text-xs">
                <span className="min-w-0 flex-1 leading-tight text-text">{r.name}</span>
                {r.aim && (
                  <span className="shrink-0 text-2xs text-text-subtle">{r.aim}</span>
                )}
                <span className="tabular shrink-0 font-semibold text-text">{r.text}</span>
              </span>
              {!bare && (
                <span
                  aria-hidden="true"
                  className="relative mt-1.5 block h-2 rounded-full bg-[var(--viz-track)]"
                >
                  {r.value !== null && r.value > 0 && (
                    <span
                      className="block h-full min-w-2 rounded-full bg-linear-to-r from-[var(--bar-from)] to-[var(--viz-one)] transition-[width] duration-500"
                      style={{ width: at(r.value) }}
                    />
                  )}
                  {r.target !== null && (
                    <span
                      className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-[var(--part-1)] ring-2 ring-[var(--surface)]"
                      style={{ left: at(r.target) }}
                    />
                  )}
                </span>
              )}
            </span>
          </>
        );
        const box = "flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left";
        return (
          <li
            key={r.key}
            onPointerEnter={() => onLit?.(r.key)}
            className={cn("transition-opacity", pointing && r.key !== lit && "opacity-40")}
          >
            {r.href ? (
              <Link
                href={r.href}
                className={cn(box, PRESS)}
                onFocus={() => onLit?.(r.key)}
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
  );
}
