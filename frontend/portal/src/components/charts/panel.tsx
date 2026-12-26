/**
 * A card of the home page, and what its cards share: how a number and a share are
 * written, the look of a row that is pressed, and the line for a card with nothing
 * in it. The staff console has the same card; the two are kept alike by eye.
 */
"use client";

import type { LucideIcon } from "lucide-react";
import * as React from "react";

import { Card } from "@/components/ui/primitives";
import { cn } from "@/lib/format";

export const number = (n: number) => n.toLocaleString("en-IN");

/** A share in words: a sliver is not nothing. */
export function percent(part: number, whole: number): string {
  if (whole <= 0 || part <= 0) return "0%";
  const share = (part / whole) * 100;
  return share < 1 ? "<1%" : `${Math.round(share)}%`;
}

/** The note over a mark. */
export const TIP =
  "pointer-events-none absolute z-10 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs whitespace-nowrap shadow-[var(--shadow-pop)]";

/** A mark, or a row of a chart's list, that can be pressed. */
export const PRESS =
  "cursor-pointer hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none";

export function ChartPanel({
  icon: Icon,
  title,
  answer,
  aside,
  order = 0,
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  /** What the chart says, before it is read: "38%", "by DPO". */
  answer?: { value: string; words: string };
  /** At the right of the title: a choice, or one fact. */
  aside?: React.ReactNode;
  /** Its place on the page, for the order the cards arrive in. */
  order?: number;
  className?: string;
  children: React.ReactNode;
}) {
  const id = React.useId();
  return (
    <section
      aria-labelledby={id}
      className={cn("chart-panel chart-in min-w-0", className)}
      style={{ "--place": order } as React.CSSProperties}
    >
      <Card className="flex h-full flex-col rounded-2xl px-5 pt-4 pb-5 max-sm:px-4">
        <div className="chart-top flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h2
              id={id}
              className="flex items-center gap-2 text-sm font-semibold text-accent-text"
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {title}
            </h2>
            {answer && (
              <p className="mt-2.5 flex flex-wrap items-baseline gap-x-1.5">
                <span className="tabular text-2xl leading-none font-bold tracking-tight text-text">
                  {answer.value}
                </span>
                <span className="text-xs text-text-muted">{answer.words}</span>
              </p>
            )}
          </div>
          {aside && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
              {aside}
            </div>
          )}
        </div>
        <div className="chart-body mt-4 flex flex-1 flex-col">{children}</div>
      </Card>
    </section>
  );
}

export function NoData({ children }: { children: React.ReactNode }) {
  return <p className="my-auto py-6 text-center text-sm text-text-subtle">{children}</p>;
}
