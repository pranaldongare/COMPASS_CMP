/**
 * The figures over a chart, each the way to that chart: a press draws that one.
 * Its number, what to compare it with, and its own line. All look alike: the
 * chart's title says which one is drawn.
 */
"use client";

import { AlertTriangle, ArrowUpRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { number } from "@/components/charts/panel";
import { Sparkline } from "@/components/ui/charts";
import { cn } from "@/lib/format";

export interface Metric<T extends string> {
  key: T;
  name: string;
  count: number;
  /** After the number: "+" where there may be more. */
  more?: string;
  /** Said in place of the number, where it is withheld: "< 5". */
  text?: string;
  hint: string;
  icon: LucideIcon;
  /** Oldest first. */
  trend: number[];
}

/** A number that runs to its new value when it changes, not when it arrives. */
function Running({ value }: { value: number }) {
  const [shown, setShown] = React.useState(value);
  const from = React.useRef(value);
  React.useEffect(() => {
    const start = from.current;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let began: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      began ??= now;
      const t = still ? 1 : Math.min(1, (now - began) / 450);
      from.current = Math.round(start + (value - start) * (1 - (1 - t) ** 3));
      setShown(from.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{number(shown)}</>;
}

export function MetricTiles<T extends string>({
  metrics,
  value,
  onChange,
}: {
  metrics: Metric<T>[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Figure drawn below"
      className="grid grid-cols-2 gap-3 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none"
    >
      {metrics.map((m, i) => {
        const Icon = m.icon;
        return (
          <button
            key={m.key}
            type="button"
            aria-pressed={m.key === value}
            aria-label={`${m.name}: ${m.text ?? `${number(m.count)}${m.more ?? ""}`}, ${m.hint}`}
            onClick={() => onChange(m.key)}
            className="chart-in group @container relative cursor-pointer overflow-hidden rounded-2xl border border-border bg-surface px-[18px] pt-4 pb-3.5 text-left shadow-[var(--shadow-xs)] transition-[border-color,box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:border-accent-border hover:shadow-[var(--shadow-card)] focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none motion-reduce:hover:translate-y-0 max-sm:px-3.5"
            style={{ "--place": i } as React.CSSProperties}
          >
            <span className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-text"
              >
                <Icon className="size-4" />
              </span>
              <span className="text-xs leading-tight font-medium text-text-muted">
                {m.name}
              </span>
            </span>
            <span className="tabular mt-3 block text-4xl leading-none font-bold tracking-tight text-text">
              {m.text ?? <Running value={m.count} />}
              {m.more}
            </span>
            <span className="mt-2 block text-xs text-text-muted">{m.hint}</span>
            {m.trend.length > 1 && (
              <Sparkline
                values={m.trend}
                color="var(--viz-one)"
                className="absolute right-4 bottom-4 h-10 w-24 opacity-55 transition-opacity group-hover:opacity-100 @max-[18rem]:w-16 @max-[14.5rem]:hidden"
                label={m.name}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/** A figure on a card of the same look that draws nothing: it opens the page the
 *  number is counted from, or only says it. */
export function FactTile({
  name,
  value,
  hint,
  alarm = false,
  icon: Icon,
  trend = [],
  href,
  order,
}: {
  name: string;
  value: string;
  hint?: string | null;
  /** The hint says something is late or waiting. */
  alarm?: boolean;
  icon: LucideIcon;
  /** Oldest first. */
  trend?: number[];
  href?: string;
  order: number;
}) {
  const body = (
    <>
      <span className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-text"
        >
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1 text-xs leading-tight font-medium text-text-muted">
          {name}
        </span>
        {href && (
          <ArrowUpRight
            className="size-4 shrink-0 self-start text-text-subtle transition-[color,translate] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent-text max-sm:hidden"
            aria-hidden="true"
          />
        )}
      </span>
      <span className="tabular mt-3 block text-4xl leading-none font-bold tracking-tight text-text">
        {value}
      </span>
      {hint && (
        <span
          className={cn(
            "mt-2 flex items-center gap-1 text-xs",
            alarm ? "font-semibold text-accent-text" : "text-text-muted",
          )}
        >
          {alarm && <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />}
          {hint}
        </span>
      )}
      {trend.length > 1 && (
        <Sparkline
          values={trend}
          color="var(--viz-one)"
          className="absolute right-4 bottom-4 h-10 w-24 opacity-55 transition-opacity group-hover:opacity-100 @max-[18rem]:w-16 @max-[14.5rem]:hidden"
          label={name}
        />
      )}
    </>
  );
  const box =
    "chart-in @container relative block overflow-hidden rounded-2xl border border-border bg-surface px-[18px] pt-4 pb-3.5 shadow-[var(--shadow-xs)] max-sm:px-3.5";
  const place = { "--place": order } as React.CSSProperties;
  if (!href)
    return (
      <div className={box} style={place}>
        {body}
      </div>
    );
  return (
    <Link
      href={href}
      className={cn(
        box,
        "group transition-[border-color,box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:border-accent-border hover:shadow-[var(--shadow-card)] focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none motion-reduce:hover:translate-y-0",
      )}
      style={place}
    >
      {body}
    </Link>
  );
}
