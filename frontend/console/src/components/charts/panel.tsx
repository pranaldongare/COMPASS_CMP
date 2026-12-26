/**
 * A chart's card, and what the charts share: how a number and a share are
 * written, the note a pointer opens, the choice at a card's right, and the line
 * for a chart with nothing in it.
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

/** What the pointer is on, over the chart. */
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
      className={cn("chart-in min-w-0", className)}
      style={{ "--place": order } as React.CSSProperties}
    >
      <Card className="flex h-full flex-col rounded-2xl px-5 pt-4 pb-5 max-sm:px-4">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h2
              id={id}
              className="flex items-center gap-2 text-sm font-semibold text-accent-text"
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {title}
            </h2>
            {answer && (
              <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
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
        <div className="mt-4 flex flex-1 flex-col">{children}</div>
      </Card>
    </section>
  );
}

/** One of a few ways to see the same chart. */
export function ChartChoice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; name: string; icon?: LucideIcon }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex max-w-full flex-wrap rounded-[0.875rem] bg-bg-inset p-0.5"
    >
      {options.map(({ value: option, name, icon: Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          aria-label={Icon ? name : undefined}
          title={Icon ? name : undefined}
          onClick={() => onChange(option)}
          className={cn(
            "grid h-6 cursor-pointer place-items-center rounded-full text-xs font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none",
            Icon ? "w-7" : "px-2.5",
            option === value
              ? "bg-surface text-accent-text shadow-[var(--shadow-xs)]"
              : "text-text-muted hover:text-text",
          )}
        >
          {Icon ? <Icon className="size-3.5" aria-hidden="true" /> : name}
        </button>
      ))}
    </div>
  );
}

export function NoData({ children }: { children: React.ReactNode }) {
  return <p className="my-auto py-6 text-center text-sm text-text-subtle">{children}</p>;
}
