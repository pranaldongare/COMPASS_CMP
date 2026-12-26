/**
 * The register of rights requests.
 *
 * The DPO's most time-bound work: every request runs on a published clock,
 * and this list exists to answer "what is due soonest, and what is already
 * late" before anything else: a list of cards, each with the time it has left
 * (request-card.tsx). Overdue ones are marked; the filter chips read the query
 * string so a dashboard count lands on the rows it counted.
 *
 * For an administrator the same page shows only grievances escalated away
 * from the DPO - the server scopes it, this page does not.
 *
 * Each office's officer sees its own office's requests and the shared
 * intake's (0055); an intake card carries a Claim button.
 */
"use client";

import { Inbox, MailPlus } from "lucide-react";
import * as React from "react";

import {
  FilterBar,
  FilterDate,
  FilterSelect,
  ResourceList,
  SearchBox,
  useCursorStack,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { PageHeader } from "@/components/layout/app-shell";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyRecords } from "@/components/ui/graphics";
import { Button } from "@/components/ui/primitives";
import { REQUEST_TYPE_COPY } from "@/features/rights/components/copy";
import { ShortLabel } from "@/components/ui/short-label";
import { LogRequestForm } from "@/features/rights/components/log-request-form";
import { RequestCard } from "@/features/rights/components/request-card";
import { useRequests } from "@/features/rights/queries";
import { useAuth } from "@/providers";
import type { RightsRequestRow } from "@/types";
import { RIGHTS_REQUEST_STATUSES, RIGHTS_REQUEST_TYPES_TAKEN } from "@/types";

const STATUS_LABELS: Record<string, string> = {
  received: "Received",
  in_progress: "In progress",
  awaiting_holders: "Awaiting holders",
  collating: "Collating",
  closed: "Closed",
};

function RequestsPageView() {
  const { me } = useAuth();
  const stack = useCursorStack();
  const [status, setStatus] = useFilterParam("status");
  const [type, setType] = useFilterParam("type");
  const [overdue, setOverdue] = useFilterParam("overdue");
  const [dueSoon, setDueSoon] = useFilterParam("due_soon");
  // One "Clock" control over two filters the API keeps apart.
  const clock = overdue ? "overdue" : dueSoon ? "due_soon" : "";
  const [unread, setUnread] = useFilterParam("unread");
  const [intake, setIntake] = useFilterParam("intake");
  // Words, and a period - as a figure on Analytics counts them (2026-11-30).
  const [q, setQ] = useFilterParam("q");
  const [from, setFrom] = useFilterParam("from");
  const [to, setTo] = useFilterParam("to");
  const [dated, setDated] = useFilterParam("date");
  const [logging, setLogging] = React.useState(false);

  const query = useRequests({
    status: status || undefined,
    type: type || undefined,
    overdue: overdue ? true : undefined,
    due_soon: dueSoon ? true : undefined,
    unread: unread ? true : undefined,
    intake: intake ? true : undefined,
    q: q || undefined,
    // Whole days, India time: from the start of the first to the end of the last.
    from: from ? `${from}T00:00:00+05:30` : undefined,
    to: to ? `${to}T23:59:59.999+05:30` : undefined,
    date: dated === "closed" ? "closed" : undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });

  const isAdmin = me?.role === "admin";

  return (
    <>
      <PageHeader
        title={isAdmin ? "Grievances about the DPO" : "Rights requests"}
        description={
          isAdmin
            ? "Grievances about the DPO, escalated to you as the independent reviewer. Accountability cannot review itself."
            : "Access, erasure and grievance - sections 11 to 13, and a nominee acting under section 14. Every request runs on the published clock from the moment it arrives."
        }
        actions={
          !isAdmin ? (
            <Button variant="primary" onClick={() => setLogging(true)}>
              <MailPlus className="size-4" />
              <ShortLabel short="Log request">Log a request received by email</ShortLabel>
            </Button>
          ) : null
        }
      />

      <FilterBar>
        <SearchBox
          label="Search"
          value={q}
          instant={false}
          placeholder="Reference, a name, or a whole email or mobile"
          onSubmit={(term) => {
            setQ(term);
            stack.reset();
          }}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            stack.reset();
          }}
          options={RIGHTS_REQUEST_STATUSES.map((s) => ({
            value: s,
            label: STATUS_LABELS[s],
          }))}
          allLabel="All statuses"
        />
        <FilterSelect
          label="Kind"
          value={type}
          onChange={(v) => {
            setType(v);
            stack.reset();
          }}
          options={RIGHTS_REQUEST_TYPES_TAKEN.map((t) => ({
            value: t,
            label: REQUEST_TYPE_COPY[t].label,
          }))}
          allLabel="All kinds"
        />
        <FilterSelect
          label="Clock"
          value={clock}
          onChange={(v) => {
            setOverdue(v === "overdue" ? "1" : "");
            setDueSoon(v === "due_soon" ? "1" : "");
            stack.reset();
          }}
          options={[
            { value: "overdue", label: "Overdue only" },
            { value: "due_soon", label: "Due within 7 days" },
          ]}
          allLabel="Any"
        />
        <FilterSelect
          label="Tickets"
          value={unread}
          onChange={(v) => {
            setUnread(v);
            stack.reset();
          }}
          options={[{ value: "1", label: "Unread from a team" }]}
          allLabel="Any"
        />
        {!isAdmin && (
          <FilterSelect
            label="Office"
            value={intake}
            onChange={(v) => {
              setIntake(v);
              stack.reset();
            }}
            options={[{ value: "1", label: "In the shared intake" }]}
            allLabel="Mine and the intake"
          />
        )}
        <FilterSelect
          label="Dated by"
          value={dated}
          onChange={(v) => {
            setDated(v);
            stack.reset();
          }}
          options={[{ value: "closed", label: "Date closed" }]}
          allLabel="Date received"
        />
        <FilterDate
          label="From"
          value={from}
          max={to || undefined}
          onChange={(v) => {
            setFrom(v);
            stack.reset();
          }}
        />
        <FilterDate
          label="To"
          value={to}
          min={from || undefined}
          onChange={(v) => {
            setTo(v);
            stack.reset();
          }}
        />
      </FilterBar>

      <ResourceList<RightsRequestRow>
        query={query}
        stack={stack}
        caption="Rights requests in scope, with their deadlines"
        asList
        keyOf={(r) => r.request_uuid}
        empty={{
          illustration: <EmptyRecords />,
          title:
            status || type || clock || unread || intake || q || from || to
              ? "No requests match"
              : "No requests yet",
          description: isAdmin
            ? "A grievance escalated away from the DPO appears here."
            : "A request made from the dashboard, the notice link or an email you log appears here with its clock.",
        }}
        row={(r) => <RequestCard request={r} />}
      />

      <Dialog open={logging} onOpenChange={(open) => !open && setLogging(false)}>
        <DialogContent
          icon={Inbox}
          title="Log a request received by email"
          description="The clock starts when it was received."
        >
          <LogRequestForm
            onDone={() => setLogging(false)}
            onCancel={() => setLogging(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function RequestsPage() {
  return (
    <React.Suspense fallback={<PageSkeleton />}>
      <RequestsPageView />
    </React.Suspense>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="shimmer h-8 w-64 rounded-lg" />
      <div className="shimmer h-14 rounded-xl" />
      <div className="shimmer h-72 rounded-xl" />
    </div>
  );
}
