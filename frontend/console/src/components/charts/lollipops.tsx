/**
 * Who did the most: a stem as long as the count, and the person at its end.
 */
"use client";

import { NoData, number, PRESS } from "@/components/charts/panel";
import { cn, initials } from "@/lib/format";

export interface Person {
  key: string;
  name: string;
  /** Under the name: their role. */
  detail?: string;
  count: number;
  onPick?: () => void;
}

export function Lollipops({
  people,
  empty,
  faint,
  onPoint,
}: {
  people: Person[];
  empty: string;
  /** Not what the page is pointing at. */
  faint?: (key: string) => boolean;
  onPoint?: (key: string | null) => void;
}) {
  const most = Math.max(0, ...people.map((p) => p.count));
  if (most === 0) return <NoData>{empty}</NoData>;
  return (
    <ol
      className={cn(
        "-mx-2 flex flex-1 flex-col",
        people.length > 5 ? "justify-between" : "justify-center gap-3",
      )}
      onPointerLeave={() => onPoint?.(null)}
    >
      {people.map((p) => {
        const row = (
          <>
            <span className="min-w-0">
              <span className="block text-xs leading-tight font-semibold text-text">
                {p.name}
              </span>
              <span className="block text-2xs leading-tight text-text-subtle">
                {p.detail}
              </span>
            </span>
            <span className="flex items-center">
              <span
                aria-hidden="true"
                className="h-0.5 rounded-full bg-linear-to-r from-[var(--bar-from)] to-[var(--viz-one)] transition-[width] duration-300"
                // Room at the end for the circle and the number.
                style={{ width: `calc((100% - 4.25rem) * ${p.count / most})` }}
              />
              <span
                aria-hidden="true"
                className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-2xs font-bold text-white"
              >
                {initials(p.name)}
              </span>
              <span className="tabular pl-1.5 text-xs font-semibold text-text">
                {number(p.count)}
              </span>
            </span>
          </>
        );
        const box =
          "grid w-full grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)] items-center gap-3 rounded-lg px-2 py-1 text-left";
        return (
          <li
            key={p.key}
            onPointerEnter={() => onPoint?.(p.key)}
            className={cn("transition-opacity", faint?.(p.key) && "opacity-35")}
          >
            {p.onPick ? (
              <button type="button" onClick={p.onPick} className={cn(box, PRESS)}>
                {row}
              </button>
            ) : (
              <div className={box}>{row}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
