/**
 * Notices about a personal data breach that may affect her data.
 *
 * Rule 7(1) says what she must be told, and names her account first among
 * the places she is told it. Each notice here says the five things in the
 * Rule's order; a later version is an update, sent when the facts changed,
 * and is shown above the earlier one. The notification that brought her here
 * is in her feed.
 */
"use client";

import {
  CircleHelp,
  ListChecks,
  type LucideIcon,
  ShieldAlert,
  UserRound,
  Wrench,
} from "lucide-react";

import { ChosenHead } from "@/components/data-display/pick-list";
import { PageHeader } from "@/components/layout/app-shell";
import { EmptyQueue } from "@/components/ui/graphics";
import { Alert, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { useMyBreachNotices } from "@/features/breach-notices";
import { formatDateTime } from "@/lib/format";
import type { MyBreachNotice } from "@/types";

const SECTIONS: Array<{ key: keyof MyBreachNotice; heading: string; icon: LucideIcon }> = [
  { key: "what_happened", heading: "What happened", icon: ShieldAlert },
  { key: "consequences", heading: "What it may mean for you", icon: UserRound },
  { key: "measures", heading: "What we have done, and are doing", icon: Wrench },
  { key: "protective_steps", heading: "What you can do", icon: ListChecks },
  { key: "contact", heading: "Questions", icon: CircleHelp },
];

export default function BreachNoticesPage() {
  const query = useMyBreachNotices();
  const notices = query.data ?? [];

  return (
    <>
      <PageHeader
        title="Personal data breach notices"
        description="When a breach may affect your personal data, we tell you here and by your registered email or mobile: what happened, what it may mean for you, what we are doing, what you can do, and whom to ask."
      />

      {query.error && (
        <Alert tone="danger" title="Could not load your notices">
          {query.error.userMessage()}
        </Alert>
      )}
      {query.isLoading && <Skeleton className="h-48" />}
      {query.data && notices.length === 0 && (
        <Card>
          <EmptyState
            illustration={<EmptyQueue />}
            title="No notices"
            description="No personal data breach has been notified to you."
          />
        </Card>
      )}

      <div className="space-y-4">
        {notices.map((n) => (
          <Card key={n.notice_uuid} className="chosen">
            <ChosenHead
              icon={ShieldAlert}
              title={
                <>
                  {n.reference}
                  {n.version > 1 && ` - update ${n.version - 1}`}
                </>
              }
              note={`Written to your account ${formatDateTime(n.delivered_at)}`}
            />
            <div className="chosen-body grid gap-5">
              {SECTIONS.map(({ key, heading, icon: Icon }) => (
                <section key={key} className="told">
                  <span aria-hidden="true" className="fact-disc">
                    <Icon />
                  </span>
                  <div className="min-w-0">
                    <h2>{heading}</h2>
                    <p className="mt-1 max-w-prose text-sm leading-relaxed whitespace-pre-wrap">
                      {String(n[key])}
                    </p>
                  </div>
                </section>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
