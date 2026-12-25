/**
 * Her home: what she agreed to, and what she asked for, on one page.
 *
 * The portal used to open on My consents, with a strip of what was waiting
 * above them. This is that strip grown into a page of its own (the role
 * dashboards, 2026-10-11), drawn as the staff console's is (2026-12-25): four
 * figures, what needs her, her consents as a whole, the latest of each list,
 * and what has happened lately. Every number
 * and row is counted here from the same three reads the pages behind them
 * make - her consents, her requests, her updates - and opens the records it
 * counts. Nothing is invented: there is no trend data, so there are no
 * sparklines, and the updates feed has no read state, so nothing is "unread".
 */
"use client";

import {
  AlertTriangle,
  Bell,
  ChevronRight,
  CircleCheck,
  Download,
  FileText,
  FileX2,
  History,
  type LucideIcon,
  Plus,
  Scale,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import {
  ChartPanel,
  FactTile,
  number,
  PRESS,
  RingChart,
  type RingRow,
} from "@/components/charts";
import { eventSentence } from "@/components/data-display/audit-detail";
import { PageHeader } from "@/components/layout/app-shell";
import { Button, Skeleton } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import { useMyConsents } from "@/features/my-consents";
import { useNotifications } from "@/features/notifications";
import { REQUEST_TYPE_COPY } from "@/features/rights/components/copy";
import { useMyRequests, useNominationsNamingMe } from "@/features/rights/queries";
import { cn, formatDateTime, formatRelative } from "@/lib/format";
import { useAuth } from "@/providers";
import type { MyConsent, MyRequest } from "@/types";

/** The statuses a request is still open in, as on My requests. */
const OPEN = new Set(["received", "in_progress", "awaiting_holders", "collating"]);
/** How many rows each list shows before "See all". */
const ROWS = 5;
/** A download window closing within this many days is "due soon". */
const SOON_DAYS = 7;

const DAY_MONTH = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" });

type ConsentState = "active" | "partial" | "declined" | "withdrawn";

/** The same reading as the badge on My consents. */
function consentState(c: MyConsent): ConsentState {
  if (c.granted_count === 0) return c.is_withdrawal ? "withdrawn" : "declined";
  return c.granted_count < c.purpose_count ? "partial" : "active";
}

/** The badge each state has on My consents. */
const BADGE = {
  active: "consented",
  partial: "partial",
  declined: "declined",
  withdrawn: "withdrawn",
} as const;

const isOpen = (r: MyRequest) => OPEN.has(r.status);
const dayMonth = (iso: string) => DAY_MONTH.format(new Date(iso));

export default function HomePage() {
  const { me } = useAuth();
  const consents = useMyConsents();
  const requests = useMyRequests();
  const updates = useNotifications();
  const naming = useNominationsNamingMe();
  // Read once, so what is "due soon" does not change while the page is open.
  const [now] = React.useState(() => Date.now());

  const firstName = me?.full_name.trim().split(/\s+/)[0] ?? "";
  const allConsents = consents.data ?? [];
  const allRequests = requests.data ?? [];

  /* ------------------------------------------------------------ figures */

  const states = allConsents.map(consentState);
  const count = (s: ConsentState) => states.filter((x) => x === s).length;
  // Anything still granted is active - what is left after withdrawing one
  // purpose of several can still be withdrawn, so it counts.
  const active = allConsents.filter((c) => c.granted_count > 0);
  const [lit, setLit] = React.useState<string | null>(null);
  const projects = new Set(active.map((c) => c.project_uuid)).size;
  const withdrawn = allConsents
    .filter((c) => consentState(c) === "withdrawn")
    .sort((a, b) => b.affirmative_action_at.localeCompare(a.affirmative_action_at));
  const open = allRequests.filter(isOpen).sort((a, b) => a.due_at.localeCompare(b.due_at));
  const overdue = open.filter((r) => r.clock.overdue);
  const latestUpdate = updates.data?.items[0];

  /* ---------------------------------------------------- needs attention */

  const ready = allRequests.filter((r) => r.download_available);
  const readySoonest = ready
    .map((r) => r.download_expires_at)
    .filter((d): d is string => Boolean(d))
    .sort()[0];
  const readyCloses =
    readySoonest !== undefined &&
    new Date(readySoonest).getTime() - now < SOON_DAYS * 86_400_000;
  const asked = (naming.data ?? []).filter((n) => n.status === "pending");
  const attention: AttentionRow[] = [];
  if (overdue.length > 0) {
    attention.push({
      key: "overdue",
      count: overdue.length,
      label:
        overdue.length === 1
          ? "A request is past its deadline"
          : "Requests are past their deadline",
      severity: "late",
      icon: AlertTriangle,
      href:
        overdue.length === 1
          ? `/my-requests?request=${overdue[0]!.request_uuid}`
          : "/my-requests",
    });
  }
  if (ready.length > 0) {
    attention.push({
      key: "ready",
      count: ready.length,
      label:
        ready.length === 1
          ? "A response is ready to download"
          : "Responses are ready to download",
      severity: readyCloses ? "soon" : "todo",
      icon: Download,
      href:
        ready.length === 1
          ? `/my-requests?request=${ready[0]!.request_uuid}`
          : "/my-requests?view=ready",
    });
  }
  if (asked.length > 0) {
    attention.push({
      key: "naming",
      count: asked.length,
      label:
        asked.length === 1
          ? "Someone has named you to act for them"
          : "People have named you to act for them",
      severity: "todo",
      icon: UserRoundCheck,
      href: "/my-nominations",
    });
  }

  /* -------------------------------------------------------------- lists */

  const recentConsents = [...allConsents]
    .sort((a, b) => b.affirmative_action_at.localeCompare(a.affirmative_action_at))
    .slice(0, ROWS);
  // Open ones first, soonest due; then the closed, newest first.
  const shownRequests = [
    ...open,
    ...allRequests
      .filter((r) => !isOpen(r))
      .sort((a, b) => b.received_at.localeCompare(a.received_at)),
  ].slice(0, ROWS);

  // Each state keeps its colour whichever of them she has.
  const parts: RingRow[] = (
    [
      { key: "active", name: "Active", count: count("active"), slot: 1 },
      { key: "partial", name: "Partly active", count: count("partial"), slot: 3 },
      { key: "withdrawn", name: "Withdrawn", count: count("withdrawn"), slot: 2 },
      { key: "declined", name: "Declined", count: count("declined"), slot: 4 },
    ] satisfies RingRow[]
  )
    // Active and Withdrawn always; the others only when she has any.
    .filter((p) => p.count > 0 || p.key === "active" || p.key === "withdrawn");

  return (
    <>
      <PageHeader title="Home" description="What you agreed to, and what you asked for." />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="greeting">Good day{firstName ? `, ${firstName}` : ""}</p>
        <Button asChild variant="primary">
          <Link href="/my-requests?new=1">
            <Plus aria-hidden="true" />
            Make a request
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <FactTile
          name="Active consents"
          value={consents.data ? number(active.length) : "—"}
          hint={
            consents.data && active.length > 0
              ? `across ${projects} ${projects === 1 ? "project" : "projects"}`
              : undefined
          }
          icon={ShieldCheck}
          href="/my-consents"
          order={0}
        />
        <FactTile
          name="Withdrawn"
          value={consents.data ? number(withdrawn.length) : "—"}
          hint={
            withdrawn[0] ? `on ${dayMonth(withdrawn[0].affirmative_action_at)}` : undefined
          }
          icon={FileX2}
          href="/my-consents"
          order={1}
        />
        <FactTile
          name="Open requests"
          value={requests.data ? number(open.length) : "—"}
          hint={
            overdue.length > 0
              ? `${overdue.length} past ${overdue.length === 1 ? "its" : "their"} deadline`
              : open[0]
                ? `due ${dayMonth(open[0].due_at)}`
                : undefined
          }
          alarm={overdue.length > 0}
          icon={Scale}
          href="/my-requests"
          order={2}
        />
        <FactTile
          name="Updates"
          value={updates.data ? number(updates.data.total) : "—"}
          hint={
            latestUpdate ? `latest ${formatRelative(latestUpdate.occurred_at)}` : undefined
          }
          icon={Bell}
          href="/notifications"
          order={3}
        />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-12">
        <ChartPanel
          icon={AlertTriangle}
          title="Needs attention"
          className="lg:col-span-7"
          order={4}
        >
          {requests.isLoading || naming.isLoading ? (
            <Rows />
          ) : attention.length === 0 ? (
            <Quiet icon={CircleCheck}>Nothing needs you right now.</Quiet>
          ) : (
            <ul className="-mx-2">
              {attention.map((row) => (
                <Row
                  key={row.key}
                  href={row.href}
                  icon={row.icon}
                  name={row.label}
                  end={
                    <>
                      <span className="tabular text-base font-bold text-text">
                        {row.count}
                      </span>
                      <span
                        className={cn(
                          "flag",
                          row.severity === "late" && "is-late",
                          row.severity === "soon" && "is-near",
                        )}
                      >
                        {SEVERITY[row.severity]}
                      </span>
                    </>
                  }
                />
              ))}
            </ul>
          )}
        </ChartPanel>

        <ChartPanel
          icon={ShieldCheck}
          title="Your consents"
          className="lg:col-span-5"
          order={5}
        >
          {consents.isLoading ? (
            <Skeleton className="h-36 w-full" />
          ) : consents.error ? (
            <Quiet>Could not load your consents.</Quiet>
          ) : (
            <RingChart
              rows={parts}
              centre={allConsents.length === 1 ? "record" : "records"}
              empty="No consent records yet."
              lit={lit}
              onLit={setLit}
            />
          )}
        </ChartPanel>

        <ChartPanel
          icon={FileText}
          title="My consents"
          aside={<More href="/my-consents">See all</More>}
          className="lg:col-span-6"
          order={6}
        >
          {consents.isLoading ? (
            <Rows />
          ) : consents.error ? (
            <Quiet>Could not load your consents.</Quiet>
          ) : recentConsents.length === 0 ? (
            <Quiet>When you agree to a notice, it will appear here.</Quiet>
          ) : (
            <ul className="-mx-2">
              {recentConsents.map((c) => (
                <Row
                  key={c.consent_uuid}
                  href={`/my-consents?consent=${c.consent_uuid}`}
                  icon={FileText}
                  name={c.project_name}
                  note={c.notice_code}
                  end={<StatusBadge kind="consent" value={BADGE[consentState(c)]} />}
                />
              ))}
            </ul>
          )}
        </ChartPanel>

        <ChartPanel
          icon={Scale}
          title="My requests"
          aside={<More href="/my-requests">See all</More>}
          className="lg:col-span-6"
          order={7}
        >
          {requests.isLoading ? (
            <Rows />
          ) : requests.error ? (
            <Quiet>Could not load your requests.</Quiet>
          ) : shownRequests.length === 0 ? (
            <Quiet>When you make a request, its reference and deadline appear here.</Quiet>
          ) : (
            <ul className="-mx-2">
              {shownRequests.map((r) => {
                const due = dueWords(r);
                return (
                  <Row
                    key={r.request_uuid}
                    href={`/my-requests?request=${r.request_uuid}`}
                    icon={Scale}
                    name={REQUEST_TYPE_COPY[r.request_type].label}
                    note={r.reference}
                    end={<span className={cn("flag", due.level)}>{due.words}</span>}
                  />
                );
              })}
            </ul>
          )}
        </ChartPanel>

        <ChartPanel
          icon={History}
          title="Recent activity"
          aside={<More href="/notifications">All updates</More>}
          className="lg:col-span-12"
          order={8}
        >
          {updates.isLoading ? (
            <Rows />
          ) : updates.error ? (
            <Quiet>Could not load your updates.</Quiet>
          ) : !updates.data || updates.data.items.length === 0 ? (
            <Quiet>Events that concern you will appear here as they happen.</Quiet>
          ) : (
            <ul className="-mx-2">
              {updates.data.items.slice(0, ROWS).map((e) => (
                <Row
                  key={e.log_uuid}
                  href="/notifications"
                  icon={Bell}
                  name={eventSentence(e)}
                  end={
                    <time
                      dateTime={e.occurred_at}
                      title={formatDateTime(e.occurred_at)}
                      className="text-xs whitespace-nowrap text-text-subtle"
                    >
                      {formatRelative(e.occurred_at)}
                    </time>
                  }
                />
              ))}
            </ul>
          )}
        </ChartPanel>
      </div>
    </>
  );
}

interface AttentionRow {
  key: string;
  count: number;
  label: string;
  severity: "late" | "soon" | "todo";
  icon: LucideIcon;
  href: string;
}

const SEVERITY = { late: "Late", soon: "Due soon", todo: "To do" } as const;

/** The date a request is answered by, or that it has been. */
function dueWords(r: MyRequest): { words: string; level?: "is-late" | "is-near" } {
  if (!isOpen(r)) return { words: "Closed" };
  if (r.clock.overdue)
    return {
      words: `Overdue ${Math.abs(r.clock.days_remaining)} d`,
      level: "is-late",
    };
  return {
    words: `Due ${dayMonth(r.due_at)}`,
    level: r.clock.days_remaining <= SOON_DAYS ? "is-near" : undefined,
  };
}

/** One line of a card: what it is, and the page it opens. */
function Row({
  href,
  icon: Icon,
  name,
  note,
  end,
}: {
  href: string;
  icon: LucideIcon;
  name: string;
  /** Its reference, under the name. */
  note?: string;
  end: React.ReactNode;
}) {
  return (
    <li className="border-b border-border/60 last:border-b-0">
      <Link
        href={href}
        className={cn(
          "group flex min-h-12 items-center gap-3 rounded-xl px-2 py-1.5 text-[0.8125rem] transition-colors",
          PRESS,
        )}
      >
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-text"
        >
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-text" title={name}>
            {name}
          </span>
          {note && <span className="block truncate text-xs text-text-muted">{note}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-2.5">{end}</span>
        <ChevronRight
          className="size-4 shrink-0 text-text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}

/** From a card to the page that has all of it. */
function More({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-full border border-border px-3 font-semibold text-accent-text",
        PRESS,
      )}
    >
      {children}
      <ChevronRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

function Quiet({ icon: Icon, children }: { icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <p className="my-auto flex flex-col items-center gap-2 py-6 text-center text-sm text-text-muted">
      {Icon && <Icon className="size-7 text-accent-text" aria-hidden="true" />}
      {children}
    </p>
  );
}

function Rows() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-10 rounded-xl" />
      ))}
    </div>
  );
}
