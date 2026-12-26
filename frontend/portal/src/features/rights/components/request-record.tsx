/**
 * One request in full, in the look of a consent's own page: how long it has taken and
 * what is known of it, then her answer first, where it stands and what she asked, a
 * card to each. Everything recorded about it is the second tab.
 */
"use client";

import {
  CalendarClock,
  CalendarDays,
  Fingerprint,
  History as HistoryIcon,
  LayoutGrid,
  MailCheck,
  MessageSquareWarning,
  Scale,
  Send,
} from "lucide-react";
import * as React from "react";

import { ActivityFeed } from "@/components/data-display/activity-feed";
import { LoadFailed } from "@/components/data-display/load-failed";
import { RecordHeader, type RecordLead } from "@/components/layout/record-header";
import { RecordSection } from "@/components/layout/record-section";
import { Button, Card } from "@/components/ui/primitives";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tabs";
import {
  REQUEST_ICON,
  REQUEST_TYPE_COPY,
  RequestStatusBadge,
} from "@/features/rights/components/copy";
import {
  Answer,
  answeredAt,
  answerOf,
  Asked,
  DisputeDialog,
  Linked,
  Progress,
  Unconfirmed,
} from "@/features/rights/components/request-parts";
import { CHANNEL, CHECKED, sectionOf } from "@/features/rights/components/request-words";
import { isOpen, timeTaken } from "@/features/rights/pace";
import { useMyRequestTrail } from "@/features/rights/queries";
import { formatDate } from "@/lib/format";
import type { MyRequest } from "@/types";

type RecordTab = "overview" | "history";

/** The figure she comes for: how long is left, or how long it took. */
function leadOf(r: MyRequest, now: number): RecordLead | undefined {
  const taken = timeTaken(r, now);
  if (!taken) return undefined;
  const count = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
  const share = taken.allowed > 0 ? taken.days / taken.allowed : 1;
  if (!isOpen(r)) return { value: count(taken.days), label: "To your answer", share };
  const left = r.clock.days_remaining;
  return r.clock.overdue
    ? { value: count(Math.abs(left)), label: "Past the deadline", share: 1 }
    : { value: count(left), label: "Left to answer you", share };
}

export function RequestRecord({
  request: r,
  about,
  followedBy,
  hrefOf,
}: {
  request: MyRequest;
  /** The request this one is about, when it is hers and in her list. */
  about: MyRequest | null;
  /** Her requests that point at this one: the grievance disputing it, or a re-run. */
  followedBy: MyRequest[];
  hrefOf: (uuid: string) => string;
}) {
  const [tab, setTab] = React.useState<RecordTab>("overview");
  const [disputing, setDisputing] = React.useState(false);
  const [now] = React.useState(() => Date.now());
  const grievance = r.request_type === "grievance";
  const answered = answeredAt(r);
  const answer = answerOf(r);

  return (
    <div id="request-detail">
      <RecordHeader
        icon={REQUEST_ICON[r.request_type]}
        title={REQUEST_TYPE_COPY[r.request_type].label}
        meta={
          <>
            <span className="tabular font-semibold text-accent-text">{r.reference}</span>
            <RequestStatusBadge status={r.status} outcome={r.outcome} voice="self" />
          </>
        }
        actions={
          answer &&
          !grievance && (
            <Button variant="secondary" onClick={() => setDisputing(true)}>
              <MessageSquareWarning aria-hidden="true" />
              Dispute this answer
            </Button>
          )
        }
        lead={leadOf(r, now)}
        facts={[
          { label: "Sent", value: formatDate(r.received_at), icon: CalendarDays },
          { label: "Due", value: formatDate(r.due_at), icon: CalendarClock },
          {
            label: grievance ? "Decided" : "Answered",
            value: answered ? formatDate(answered) : "Not yet",
            icon: MailCheck,
          },
          { label: "Right", value: sectionOf(r), icon: Scale },
          { label: "Sent through", value: CHANNEL[r.channel], icon: Send },
          {
            label: "Identity",
            value: CHECKED[r.verification_status],
            icon: Fingerprint,
          },
        ]}
      />

      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next as RecordTab)}
        label="This request"
        layout="underline"
      >
        <TabList className="tabs-line">
          <Tab value="overview" icon={LayoutGrid}>
            Overview
          </Tab>
          <Tab value="history" icon={HistoryIcon}>
            History
          </Tab>
        </TabList>

        <TabPanel value="overview" className="space-y-4">
          <Unconfirmed request={r} />
          {answer && (
            <RecordSection title={grievance ? "Our decision" : "Your answer"}>
              <Answer request={r} />
            </RecordSection>
          )}
          <RecordSection title="Where it is">
            <Progress request={r} />
          </RecordSection>
          <RecordSection title="You asked">
            <Asked request={r} />
          </RecordSection>
          {about && (
            <RecordSection
              title={grievance ? "What you disputed" : "Ordered by your grievance"}
            >
              <Linked request={about} href={hrefOf(about.request_uuid)} />
            </RecordSection>
          )}
          {followedBy.map((f) => (
            <RecordSection
              key={f.request_uuid}
              title={f.request_type === "grievance" ? "You disputed this" : "Run again"}
            >
              <Linked request={f} href={hrefOf(f.request_uuid)} />
            </RecordSection>
          ))}
        </TabPanel>

        <TabPanel value="history">
          {tab === "history" && <History uuid={r.request_uuid} />}
        </TabPanel>
      </Tabs>

      {disputing && <DisputeDialog request={r} onClose={() => setDisputing(false)} />}
    </div>
  );
}

function History({ uuid }: { uuid: string }) {
  const trail = useMyRequestTrail(uuid);
  if (trail.error && !trail.data) {
    return (
      <LoadFailed
        what="the history of this request"
        error={trail.error}
        retry={() => trail.refetch()}
      />
    );
  }
  return (
    <Card className="rounded-2xl p-5 max-sm:p-4">
      <ActivityFeed
        entries={trail.data}
        isLoading={trail.isLoading}
        order="oldest"
        emptyTitle="Nothing recorded yet"
      />
    </Card>
  );
}
