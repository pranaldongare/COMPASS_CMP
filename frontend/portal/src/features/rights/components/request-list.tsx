/**
 * Her requests, in the look of her consents and of the office's own register: search
 * and filters over a card to each. The line says what she asked, how far it has gone
 * and how long is left; pressed, it opens in place on what she wrote and what she was
 * told; its name opens the request.
 */
"use client";

import { Check, CircleDot, Download, Plus, Shapes, ShieldQuestion } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { FilterBar } from "@/components/data-display/filter-bar";
import {
  FilterDate,
  FilterSelect,
  SearchBox,
  withinDays,
} from "@/components/data-display/filters";
import { LoadFailed } from "@/components/data-display/load-failed";
import {
  RecordCard,
  RecordWait,
  StateFact,
  When,
  WhenFact,
} from "@/components/data-display/record-card";
import { RecordList } from "@/components/data-display/record-list";
import { useAddress, useFilters } from "@/components/data-display/url-state";
import { EmptyRecords } from "@/components/ui/graphics";
import { Button, Card, EmptyState } from "@/components/ui/primitives";
import {
  REQUEST_ICON,
  REQUEST_TYPE_COPY,
  RequestStatusBadge,
} from "@/features/rights/components/copy";
import { CHANNEL, CHECKED, sectionOf } from "@/features/rights/components/request-words";
import { matches } from "@/features/rights/components/request-filter";
import { answeredAt, answerOf } from "@/features/rights/components/request-parts";
import { isOpen } from "@/features/rights/pace";
import { useMyRequests } from "@/features/rights/queries";
import { excerpt } from "@/features/rights/relate";
import { formatDate } from "@/lib/format";
import type { MyRequest, RightsRequestType } from "@/types";

const FILTERS = ["q", "view", "kind", "from", "to"] as const;

/** `ready` is where "responses are ready to download" links. */
const VIEWS: Record<string, { label: string; holds: (r: MyRequest) => boolean }> = {
  open: { label: "Open", holds: isOpen },
  closed: { label: "Closed", holds: (r) => !isOpen(r) },
  ready: { label: "Ready to download", holds: (r) => r.download_available },
};
const KINDS = Object.keys(REQUEST_TYPE_COPY) as RightsRequestType[];

export function RequestList({ onAsk }: { onAsk: () => void }) {
  const requests = useMyRequests();
  const { values, set, clear, any } = useFilters(FILTERS);
  const address = useAddress("/my-requests");

  if (requests.isLoading) return <RecordWait rows={4} />;
  if (requests.error && !requests.data) {
    return (
      <LoadFailed
        what="your requests"
        error={requests.error}
        retry={() => requests.refetch()}
      />
    );
  }

  const all = requests.data ?? [];
  const shown = all.filter(
    (r) =>
      // In the browser: a search sent to the server would put the words she typed
      // into requests and logs for nothing.
      matches(r, values.q) &&
      (VIEWS[values.view]?.holds(r) ?? true) &&
      (!values.kind || r.request_type === values.kind) &&
      withinDays(r.received_at, values.from, values.to),
  );

  return (
    <>
      <FilterBar
        actions={
          <Button variant="primary" onClick={onAsk}>
            <Plus aria-hidden="true" />
            Make a request
          </Button>
        }
      >
        <SearchBox
          label="Search your requests"
          placeholder="Reference, kind or words"
          value={values.q}
          onSubmit={(term) => set("q", term)}
        />
        <FilterSelect
          icon={CircleDot}
          label="Status"
          value={values.view}
          onChange={(v) => set("view", v)}
          options={Object.entries(VIEWS).map(([value, { label }]) => ({ value, label }))}
          allLabel="All"
        />
        <FilterSelect
          icon={Shapes}
          label="Kind"
          value={values.kind}
          onChange={(v) => set("kind", v)}
          options={KINDS.map((value) => ({
            value,
            label: REQUEST_TYPE_COPY[value].label,
          }))}
          allLabel="All"
        />
        <FilterDate
          label="From"
          value={values.from}
          max={values.to || undefined}
          onChange={(v) => set("from", v)}
        />
        <FilterDate
          label="To"
          value={values.to}
          min={values.from || undefined}
          onChange={(v) => set("to", v)}
        />
        {any && (
          <div>
            <Button variant="ghost" size="sm" onClick={clear}>
              Clear filters
            </Button>
          </div>
        )}
      </FilterBar>

      {shown.length === 0 ? (
        <Card>
          <EmptyState
            illustration={<EmptyRecords />}
            title={any ? "No requests match" : "No requests yet"}
            description={
              any
                ? "Try another word, or clear the filters."
                : "When you make one, its reference, its deadline and its progress appear here."
            }
          />
        </Card>
      ) : (
        <RecordList
          items={shown}
          label="Your requests"
          keyOf={(r) => r.request_uuid}
          row={(r) => (
            <RequestCard request={r} href={address({ request: r.request_uuid })} />
          )}
        />
      )}
    </>
  );
}

function RequestCard({ request: r, href }: { request: MyRequest; href: string }) {
  const kind = REQUEST_TYPE_COPY[r.request_type];
  return (
    <RecordCard
      icon={REQUEST_ICON[r.request_type]}
      title={kind.label}
      nameWidth={10.5}
      href={href}
      openLabel={`Open ${r.reference}`}
      late={isOpen(r) && r.clock.overdue}
      code={r.reference}
      codeWidth={7.75}
      flags={
        <>
          {r.download_available && (
            <span className="flag is-near">
              <Download aria-hidden="true" /> Ready to download
            </span>
          )}
          {r.verification_status === "pending" && isOpen(r) && (
            <span className="flag is-near">
              <ShieldQuestion aria-hidden="true" /> Confirm it was you
            </span>
          )}
          {r.consent_uuid && <span className="flag">One consent</span>}
        </>
      }
      line={r.request_text}
      lineWidth={[14, 26]}
      cols={[11.25, [8.5, 13]]}
      end={<Deadline request={r} />}
      endWidth={13.5}
      details={[
        ["Right", `${kind.label}, ${sectionOf(r).toLowerCase()}`],
        ["Sent through", CHANNEL[r.channel]],
        ["Identity", CHECKED[r.verification_status]],
        [
          "About one consent",
          r.consent_uuid && (
            <Link key="c" href={`/my-consents?consent=${r.consent_uuid}`}>
              {r.consent_project ?? r.consent_notice_code ?? "Yes"}
            </Link>
          ),
        ],
        ["Sent", <When key="s" at={r.received_at} />],
        ["Due", <When key="d" at={r.due_at} />],
        ["Answered", <When key="a" at={answeredAt(r)} />],
        [
          "Linked request",
          r.linked_request_uuid ? (
            <Link key="l" href={`/my-requests?request=${r.linked_request_uuid}`}>
              {r.linked_reference}
            </Link>
          ) : (
            r.linked_reference
          ),
        ],
        ["You asked", excerpt(r.request_text, 400), "wide"],
        ["Our answer", excerpt(answerOf(r), 400), "wide"],
      ]}
    >
      <StateFact>
        <RequestStatusBadge status={r.status} outcome={r.outcome} voice="self" />
      </StateFact>
      <WhenFact at={r.received_at} label="Sent" />
    </RecordCard>
  );
}

/** How long is left, drawn: a ring that empties as the clock runs, and is filled when
 *  it has run out. The office's register has the same. */
function Deadline({ request: r }: { request: MyRequest }) {
  const open = isOpen(r);
  const days = Math.abs(r.clock.days_remaining);
  const answered = answeredAt(r);
  const level = !open
    ? "closed"
    : r.clock.overdue
      ? "late"
      : r.clock.at_risk
        ? "near"
        : "clear";
  return (
    <div className="rec-clock" data-level={level}>
      <span aria-hidden="true" className="rec-ring">
        <svg viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="17" />
          <circle
            cx="20"
            cy="20"
            r="17"
            pathLength={100}
            strokeDasharray={`${open ? Math.round((1 - r.clock.progress) * 100) : 100} 100`}
          />
        </svg>
        {open ? <b>{days}</b> : <Check />}
      </span>
      <div className="rec-fact" data-both="true">
        <p className="rec-main">
          {open ? (
            <>
              <span className="sr-only">{days} </span>
              {days === 1 ? "day" : "days"} {r.clock.overdue ? "late" : "left"}
            </>
          ) : (
            "Closed"
          )}
        </p>
        <p className="rec-line">
          {!open && answered ? formatDate(answered) : `Due ${formatDate(r.due_at)}`}
        </p>
      </div>
    </div>
  );
}
