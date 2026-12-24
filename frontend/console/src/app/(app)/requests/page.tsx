/**
 * The register of rights requests.
 *
 * The DPO's most time-bound work: every request runs on a published clock,
 * and this list exists to answer "what is due soonest, and what is already
 * late" before anything else. Overdue rows are marked; the filter chips read
 * the query string so a dashboard count lands on the rows it counted.
 *
 * For an administrator the same page shows only grievances escalated away
 * from the DPO - the server scopes it, this page does not.
 *
 * Each office's officer sees its own office's requests and the shared
 * intake's (0055); an intake row carries a Claim button.
 */
"use client";

import { MailPlus } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { When } from "@/components/data-display/cell-parts";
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
import { Button, Mono, Td, Tr, PersonCell } from "@/components/ui/primitives";
import { REQUEST_TYPE_COPY, RequestStatusBadge } from "@/features/rights/components/copy";
import { UnreadBadge } from "@/components/data-display/thread";
import { ShortLabel } from "@/components/ui/short-label";
import { LogRequestForm } from "@/features/rights/components/log-request-form";
import { ClaimButton } from "@/features/rights/components/office-card";
import { useRequests } from "@/features/rights/queries";
import { cn, formatDate } from "@/lib/format";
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
        columns={["Reference", "Who", "Kind", "Status", "Received", "Due"]}
        widths={{
          Reference: 9.87,
          Who: 14.8,
          Kind: 12.47,
          Status: 9.4,
          Received: 9.67,
          Due: 12.4,
        }}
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
        row={(r) => (
          <Tr className={cn(r.clock.overdue && "bg-danger-subtle/40")}>
            <Td>
              <span className="inline-flex flex-wrap items-center gap-2">
                <Link href={`/requests/${r.request_uuid}`} className="id-chip">
                  <Mono>{r.reference}</Mono>
                </Link>
                <UnreadBadge count={r.threads_unread} />
              </span>
              {r.about_dpo && (
                <p className="mt-0.5 text-2xs font-semibold tracking-wide text-warning-text uppercase">
                  about the office
                </p>
              )}
              {r.office === null && (
                <p className="mt-0.5 flex items-center gap-2 text-2xs font-semibold tracking-wide text-accent-text uppercase">
                  shared intake <ClaimButton request={r} />
                </p>
              )}
              {r.consent_uuid && (
                <p
                  className="mt-0.5 text-2xs font-semibold tracking-wide text-accent-text uppercase"
                  title={r.consent_project ?? undefined}
                >
                  one consent{r.consent_project ? ` · ${r.consent_project}` : ""}
                </p>
              )}
            </Td>
            <Td>
              <PersonCell
                label={r.subject_name ?? r.submitted_name ?? "?"}
                name={
                  <span className="font-medium text-text">
                    {r.subject_name ?? r.submitted_name ?? "Unmatched contact"}
                  </span>
                }
                secondary={r.submitted_contact}
              />
            </Td>
            <Td>
              {REQUEST_TYPE_COPY[r.request_type].label}{" "}
              <span className="cell-aside">
                {REQUEST_TYPE_COPY[r.request_type].section}
              </span>
            </Td>
            <Td>
              <div className="state flex flex-wrap gap-1">
                <RequestStatusBadge status={r.status} outcome={r.outcome} />
                {r.verification_status === "pending" && r.status !== "closed" && (
                  <span className="text-2xs text-warning-text">unverified</span>
                )}
              </div>
            </Td>
            <Td className="whitespace-nowrap text-text-muted">
              <When at={r.received_at} />
            </Td>
            <Td className="whitespace-nowrap">
              <span className="when">
                <span
                  className={cn(
                    "tabular",
                    r.clock.overdue
                      ? "font-medium text-danger-text"
                      : r.clock.at_risk
                        ? "text-warning-text"
                        : "text-text-muted",
                  )}
                >
                  {formatDate(r.due_at)}
                </span>
                {r.status !== "closed" && (
                  <span
                    className={cn(
                      "due-chip",
                      r.clock.overdue
                        ? "is-late"
                        : r.clock.at_risk
                          ? "is-near"
                          : "is-clear",
                    )}
                  >
                    {r.clock.overdue
                      ? `${Math.abs(r.clock.days_remaining)} day${Math.abs(r.clock.days_remaining) === 1 ? "" : "s"} late`
                      : `${r.clock.days_remaining} day${r.clock.days_remaining === 1 ? "" : "s"} left`}
                  </span>
                )}
              </span>
            </Td>
          </Tr>
        )}
      />

      <Dialog open={logging} onOpenChange={(open) => !open && setLogging(false)}>
        <DialogContent
          title="Log a request received by email"
          description="Same record as the dashboard and the notice link. The clock starts on receipt."
        >
          <LogRequestForm onDone={() => setLogging(false)} />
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
