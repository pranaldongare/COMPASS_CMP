/** One figure of many, small: its name, its number, and the page it opens. */
import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/format";

/** As many to a row as there is room for. */
export const FIGURE_GRID =
  "grid [grid-template-columns:repeat(auto-fill,minmax(min(100%,13.5rem),1fr))] gap-2.5";

export function FigureLink({
  href,
  name,
  value,
  note,
  none = false,
}: {
  href: string;
  name: string;
  value: string;
  note?: string | null;
  /** There is no number yet: said, and quieter. */
  none?: boolean;
}) {
  return (
    <Link
      href={href}
      className="group flex h-full items-center gap-2 rounded-xl border border-border px-3.5 py-3 transition-colors hover:border-accent-border hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-xs leading-tight text-text-muted" title={name}>
          {name}
        </span>
        <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span
            className={cn(
              "tabular leading-tight font-bold",
              none ? "text-sm text-text-subtle" : "text-lg text-text",
            )}
          >
            {value}
          </span>
          {note && <span className="text-2xs text-text-subtle">{note}</span>}
        </span>
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text"
        aria-hidden="true"
      />
    </Link>
  );
}
