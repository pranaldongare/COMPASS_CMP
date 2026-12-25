/**
 * Notifications.
 *
 * Derived from the audit trail rather than stored in a table of their own. There
 * is no notifications table among the 22, and deriving the feed means it can
 * never disagree with the record it is describing - a notification claiming
 * something happened that the audit trail does not show would be worse than no
 * notification at all.
 */
"use client";

import {
  Bell,
  ChevronLeft,
  ChevronRight,
  FileText,
  KeyRound,
  type LucideIcon,
  Scale,
  Share2,
  ShieldAlert,
  UserRound,
  UserRoundCheck,
} from "lucide-react";
import * as React from "react";

import { PageHeader } from "@/components/layout/app-shell";
import {
  AuditDetailDialog,
  EntityRef,
  eventSentence,
} from "@/components/data-display/audit-detail";
import { EmptyQueue } from "@/components/ui/graphics";
import { Alert, Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { useNotifications } from "@/features/notifications";
import type { AuditEntry } from "@/types";
import { formatDateTime, formatRelative, humanise } from "@/lib/format";

/** As many to a page, as on the staff console's lists. */
const PAGE = 25;

/** What an update is about, in a picture. */
function iconOf(event: string): LucideIcon {
  if (/breach|incident/.test(event)) return ShieldAlert;
  if (/nominat/.test(event)) return UserRoundCheck;
  if (/right|request|ticket/.test(event)) return Scale;
  if (/consent|withdraw/.test(event)) return FileText;
  if (/export|disclos/.test(event)) return Share2;
  if (/auth|login|session|sign/.test(event)) return KeyRound;
  if (/user|account|contact|profile/.test(event)) return UserRound;
  return Bell;
}

export default function NotificationsPage() {
  const query = useNotifications();
  const [open, setOpen] = React.useState<AuditEntry | null>(null);

  const [page, setPage] = React.useState(0);

  const items = query.data?.items ?? [];
  const from = page * PAGE;
  const shown = items.slice(from, from + PAGE);

  function turn(to: number) {
    setPage(to);
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      <PageHeader
        title="Updates"
        description="What has happened that concerns you, taken from the audit trail itself."
      />

      {query.error && (
        <Alert tone="danger" title="Could not load your updates">
          {query.error.userMessage()}
        </Alert>
      )}

      {query.isLoading && (
        <div className="grid gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      )}

      {query.data && items.length === 0 && (
        <Card>
          <EmptyState
            illustration={<EmptyQueue />}
            title="Nothing to report"
            description="Events that concern you will appear here as they happen."
          />
        </Card>
      )}

      {items.length > 0 && (
        <>
          <ul className="pick-list">
            {shown.map((item) => {
              const name = humanise(item.event_type.replace(/\./g, " "));
              const sentence = eventSentence(item);
              const Icon = iconOf(item.event_type);
              return (
                <li key={item.log_uuid} className="min-w-0">
                  {/* Each entry opens the same detail view the audit trail uses.
                      "Notice published" with no way to see *which* notice, or what
                      was recorded about it, is a bell without a message. */}
                  <button
                    type="button"
                    onClick={() => setOpen(item)}
                    className="pick group"
                  >
                    <span aria-hidden="true" className="pick-disc">
                      <Icon />
                    </span>
                    <span className="pick-name">{name}</span>
                    <span className="pick-end items-center gap-2 text-xs text-text-subtle">
                      <time
                        dateTime={item.occurred_at}
                        title={formatDateTime(item.occurred_at)}
                      >
                        {formatRelative(item.occurred_at)}
                      </time>
                      <ChevronRight
                        className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="pick-facts">
                      {sentence !== name && <span className="text-text">{sentence}</span>}
                      <EntityRef entry={item} />
                      {item.actor_name && <span>by {item.actor_name}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {items.length > PAGE && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-text-muted">
              <span className="tabular">
                {from + 1}–{from + shown.length} of {items.length}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => turn(page - 1)}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  Newer
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={from + PAGE >= items.length}
                  onClick={() => turn(page + 1)}
                >
                  Older
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <AuditDetailDialog entry={open} onClose={() => setOpen(null)} />
    </>
  );
}
