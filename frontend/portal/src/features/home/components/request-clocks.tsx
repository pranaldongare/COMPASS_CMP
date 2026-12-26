/**
 * How long each request has taken against the time there is for it: a bar as long
 * as the days, and a mark at the deadline. How it stands is said by its sign and in
 * words, not by colour.
 */
import { Check, Clock, type LucideIcon, X } from "lucide-react";
import Link from "next/link";

import { NoData, PRESS } from "@/components/charts";
import type { Clocked } from "@/features/home/figures";
import { REQUEST_TYPE_COPY } from "@/features/rights/components/copy";
import type { Pace } from "@/features/rights/pace";
import { cn } from "@/lib/format";

const SIGN: Record<Pace, { icon: LucideIcon; says: string; look: string }> = {
  met: { icon: Check, says: "Answered in time", look: "bg-accent-subtle text-accent-text" },
  running: {
    icon: Clock,
    says: "Still in time",
    look: "bg-accent-subtle text-accent-text ring-1 ring-[var(--accent-border)]",
  },
  late: { icon: X, says: "Past its deadline", look: "bg-accent text-white" },
};

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export function RequestClocks({ rows, empty }: { rows: Clocked[]; empty: string }) {
  if (rows.length === 0) return <NoData>{empty}</NoData>;
  // One scale for all of them, with room past the longest.
  const top = Math.max(...rows.map((r) => Math.max(r.days, r.allowed))) * 1.08 || 1;
  const at = (n: number) => `${Math.min(100, (n / top) * 100)}%`;
  return (
    <ul
      aria-label="Days taken by request"
      className="clock-rows -mx-2 flex flex-1 flex-col justify-evenly gap-1"
    >
      {rows.map(({ request, days: taken, allowed, pace }) => {
        const sign = SIGN[pace];
        return (
          <li key={request.request_uuid}>
            <Link
              href={`/my-requests?request=${request.request_uuid}`}
              className={cn("flex items-center gap-3 rounded-xl px-2 py-2", PRESS)}
            >
              <span
                title={sign.says}
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full",
                  sign.look,
                )}
              >
                <sign.icon className="size-4" aria-hidden="true" />
                <span className="sr-only">{sign.says}: </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2 text-xs">
                  <span className="min-w-0 flex-1 leading-snug font-medium text-text">
                    {REQUEST_TYPE_COPY[request.request_type].label}
                    <span className="text-xs font-normal text-text-muted max-sm:block sm:ml-2">
                      {request.reference}
                    </span>
                  </span>
                  <span className="tabular shrink-0 font-semibold text-text">
                    {days(taken)}
                  </span>
                  <span className="tabular shrink-0 text-xs text-text-muted">
                    of {allowed}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="relative mt-2 block h-2 rounded-full bg-[var(--viz-track)]"
                >
                  <span
                    className="block h-full min-w-2 rounded-full bg-[var(--viz-one)]"
                    style={{ width: at(taken) }}
                  />
                  <span
                    className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-[var(--part-1)] ring-2 ring-[var(--surface)]"
                    style={{ left: at(allowed) }}
                  />
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
