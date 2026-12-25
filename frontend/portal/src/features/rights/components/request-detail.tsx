/**
 * One request inside another card, as a nominee sees what they raised (section 14).
 * Her own page shows the same parts, a card to each (`RequestRecord`).
 *
 * Disputing is the one thing a nominee does not get from here. A dispute makes a new
 * request in her name, which is acting rather than reading, and acting keeps its own
 * door: the nominee page and a code to the contact she recorded.
 */
"use client";

import { History, MailCheck, MessageSquareQuote, Route } from "lucide-react";
import * as React from "react";

import { ActivityFeed } from "@/components/data-display/activity-feed";
import { ChosenHead, Part } from "@/components/data-display/pick-list";
import { Button } from "@/components/ui/primitives";
import {
  REQUEST_ICON,
  RequestStatusBadge,
  RequestTypeBadge,
} from "@/features/rights/components/copy";
import {
  Answer,
  answeredAt,
  answerOf,
  Asked,
  Progress,
  Unconfirmed,
} from "@/features/rights/components/request-parts";
import { useMyRequestTrail } from "@/features/rights/queries";
import { formatDate, formatDateTime } from "@/lib/format";
import type { MyRequest } from "@/types";

export { progressSteps } from "@/features/rights/components/request-parts";

export function RequestDetail({ request: r }: { request: MyRequest }) {
  const [trailOpen, setTrailOpen] = React.useState(false);
  const trail = useMyRequestTrail(trailOpen ? r.request_uuid : undefined);
  const answered = answeredAt(r);
  const closed = r.status === "closed";

  return (
    <>
      <ChosenHead
        icon={REQUEST_ICON[r.request_type]}
        title={<span className="tabular">{r.reference}</span>}
        state={
          <>
            <RequestTypeBadge type={r.request_type} />
            <RequestStatusBadge status={r.status} outcome={r.outcome} voice="self" />
          </>
        }
        note={
          <>
            Sent {formatDateTime(r.received_at)}
            {closed && answered
              ? ` · answered ${formatDate(answered)}`
              : ` · you will hear by ${formatDate(r.due_at)}`}
            {r.linked_reference && ` · about ${r.linked_reference}`}
          </>
        }
      />
      <div className="chosen-body space-y-6">
        <Unconfirmed request={r} />
        {answerOf(r) && (
          <Part
            icon={MailCheck}
            title={r.request_type === "grievance" ? "Our decision" : "Your answer"}
          >
            <Answer request={r} />
          </Part>
        )}
        <Part icon={Route} title="Where it is">
          <Progress request={r} />
        </Part>
        <Part icon={MessageSquareQuote} title="You asked">
          <Asked request={r} />
        </Part>
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setTrailOpen((v) => !v)}
            aria-expanded={trailOpen}
          >
            <History className="size-4" />
            {trailOpen ? "Hide" : "Show"} what was recorded
          </Button>
          {trailOpen && (
            <div className="mt-2">
              <ActivityFeed
                entries={trail.data}
                isLoading={trail.isLoading}
                order="oldest"
                emptyTitle="Nothing recorded yet"
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
