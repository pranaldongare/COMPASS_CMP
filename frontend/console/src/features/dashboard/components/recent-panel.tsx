/**
 * What has happened lately, on the records this person can see: one line for
 * each entry of the trail, and the whole entry behind it.
 */
"use client";

import { ChevronRight, History } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { type At, ChartPanel, number, PRESS } from "@/components/charts";
import { AuditDetailDialog, entityLabel } from "@/components/data-display/audit-detail";
import { kindIcon } from "@/features/audit/icons";
import { eventWords } from "@/features/audit/words";
import { cn, formatDateTime, formatRelative, humanise } from "@/lib/format";
import type { AuditEntry } from "@/types";

const FEW = 6;

/** What it was about: the record, or for a refusal the page that was asked for. */
function about(e: AuditEntry): string {
  const asked = (e.detail as Record<string, unknown> | null)?.resource;
  if (e.event_type === "auth.access_denied" && typeof asked === "string")
    return humanise(
      asked
        .replace(/^\w+ \//, "")
        .split("/")[0]
        .replace(/-/g, "_"),
    );
  // "project_export - In-cabin Driver Monitoring": the kind is the event's own.
  return entityLabel(e).replace(/^[a-z_]+ — /, "") || (e.entity_noun ?? "");
}

export function RecentPanel({
  items,
  all,
  at,
}: {
  items: AuditEntry[];
  /** The whole trail, for a role that has it. */
  all?: string;
  at: At;
}) {
  const [open, setOpen] = React.useState(false);
  const [entry, setEntry] = React.useState<AuditEntry | null>(null);
  const shown = open ? items : items.slice(0, FEW);
  return (
    <ChartPanel
      icon={History}
      title="Recent activity"
      aside={
        all && (
          <Link
            href={all}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-full border border-border px-3 font-semibold text-accent-text",
              PRESS,
            )}
          >
            Audit trail
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        )
      }
      {...at}
    >
      <ol className="@container -mx-2">
        {shown.map((e) => {
          const Icon = kindIcon(e.event_type);
          return (
            <li key={e.log_uuid} className="border-b border-border/60 last:border-b-0">
              <button
                type="button"
                onClick={() => setEntry(e)}
                className={cn(
                  "group grid min-h-12 w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-1.5 text-left text-[0.8125rem] transition-colors @lg:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_6.5rem]",
                  PRESS,
                )}
              >
                <span
                  aria-hidden="true"
                  className="grid size-8 place-items-center rounded-full bg-accent-subtle text-accent-text"
                >
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-text">
                    {eventWords(e.event_type.replace(/^auth\./, ""))}
                  </span>
                  <span className="block truncate text-xs text-text-muted @lg:hidden">
                    {about(e)}
                  </span>
                </span>
                <span
                  className="hidden min-w-0 truncate text-text-muted @lg:block"
                  title={about(e)}
                >
                  {about(e)}
                </span>
                <span className="hidden min-w-0 truncate text-text-muted @lg:block">
                  {e.actor_name ?? "System"}
                </span>
                <time
                  dateTime={e.occurred_at}
                  title={formatDateTime(e.occurred_at)}
                  className="text-right text-xs whitespace-nowrap text-text-subtle"
                >
                  {formatRelative(e.occurred_at)}
                </time>
              </button>
            </li>
          );
        })}
      </ol>
      {items.length > FEW && (
        <div className="mt-auto pt-3 text-xs font-semibold text-accent-text">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className={cn("rounded-full px-2 py-1", PRESS)}
          >
            {open ? "Show fewer" : `${number(items.length - FEW)} more`}
          </button>
        </div>
      )}
      <AuditDetailDialog entry={entry} onClose={() => setEntry(null)} />
    </ChartPanel>
  );
}
