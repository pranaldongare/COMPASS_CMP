/**
 * A figure on a card: its icon in a round disc, its name, the number and one line
 * about it, with the way it came there drawn small in the corner. Pressed, it opens
 * the page the number is counted from.
 */
import { AlertTriangle, ArrowUpRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { MiniTrend } from "@/components/charts/mini";
import { cn } from "@/lib/format";

export function FactTile({
  name,
  value,
  hint,
  alarm = false,
  trend,
  icon: Icon,
  href,
  order,
}: {
  name: string;
  value: string;
  hint?: string | null;
  /** The hint says something is late or waiting. */
  alarm?: boolean;
  /** The number month by month, the newest last. */
  trend?: number[];
  icon: LucideIcon;
  href?: string;
  order: number;
}) {
  const body = (
    <>
      <span className="fact-top flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="tile-disc grid size-8 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-text"
          data-alarm={alarm || undefined}
        >
          <Icon className="size-4" />
        </span>
        <span className="tile-name min-w-0 flex-1 text-xs leading-tight font-medium text-text-muted">
          {name}
        </span>
        {href && (
          <ArrowUpRight
            className="size-4 shrink-0 text-accent-text opacity-0 transition-[opacity,translate] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 group-focus-visible:opacity-100 max-md:hidden"
            aria-hidden="true"
          />
        )}
      </span>
      <span className="tile-value tabular mt-2.5 block text-4xl leading-none font-bold tracking-tight text-text">
        {value}
      </span>
      {hint && (
        <span
          className={cn(
            "tile-hint relative z-1 mt-2 flex items-center gap-1 text-xs",
            alarm ? "font-semibold text-accent-text" : "text-text-muted",
          )}
        >
          {alarm && <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />}
          {hint}
        </span>
      )}
      {trend && trend.length > 1 && (
        <span className="absolute right-3 bottom-3 w-[44%] max-w-32 max-md:hidden">
          <MiniTrend values={trend} />
        </span>
      )}
    </>
  );
  const box =
    "fact-tile chart-in relative block overflow-hidden rounded-2xl border border-border bg-surface px-[18px] pt-4 pb-3.5 shadow-[var(--shadow-xs)]";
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
