/**
 * Her home: what she agreed to, and what she asked for, on one page.
 *
 * The portal used to open on My consents, with a strip of what was waiting
 * above them. This is that strip grown into a page of its own (the role
 * dashboards, 2026-10-11), drawn as the staff console's is (2026-12-25): four
 * figures; what needs her, and how much she allows, beside her year by month; the
 * latest of each list; how long her requests took; and what happened lately. Every
 * number and row is counted from the same reads the pages behind them make - her
 * consents, her requests, her updates (features/home/figures.ts) - and opens the
 * records it counts. Nothing is invented: the updates feed has no read state, so
 * nothing is "unread".
 */
"use client";

import {
  AlertTriangle,
  Bell,
  CalendarDays,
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
  Timer,
  UserRoundCheck,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import {
  ChartPanel,
  FactTile,
  MiniColumns,
  MiniRing,
  MonthColumns,
  number,
  PRESS,
} from "@/components/charts";
import { eventSentence } from "@/components/data-display/audit-detail";
import { PageHeader } from "@/components/layout/app-shell";
import { Button, Skeleton } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import {
  activityByMonth,
  Allowed,
  happenings,
  RequestClocks,
  requestClocks,
} from "@/features/home";
import { useMyConsents } from "@/features/my-consents";
import { useNotifications } from "@/features/notifications";
import { updateIcon } from "@/features/notifications/kind";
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
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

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
  const projects = new Set(active.map((c) => c.project_uuid)).size;
  const withdrawn = allConsents
    .filter((c) => consentState(c) === "withdrawn")
    .sort((a, b) => b.affirmative_action_at.localeCompare(a.affirmative_action_at));
  const open = allRequests.filter(isOpen).sort((a, b) => a.due_at.localeCompare(b.due_at));
  const overdue = open.filter((r) => r.clock.overdue);
  const latestUpdate = updates.data?.items[0];
  const activity = React.useMemo(
    () => activityByMonth(updates.data?.items ?? [], updates.data?.total ?? 0, now),
    [updates.data, now],
  );
  const clocks = requestClocks(allRequests, isOpen, now);
  const answered = clocks.filter((c) => !isOpen(c.request));
  const usual =
    answered.length > 0
      ? Math.round(answered.reduce((n, c) => n + c.days, 0) / answered.length)
      : null;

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
      note:
        overdue.length === 1
          ? `${overdue[0].reference} · ${Math.abs(overdue[0].clock.days_remaining)} days over`
          : undefined,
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
      note: ready.length === 1 ? ready[0].reference : undefined,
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

  // Active and Withdrawn always; the others only when she has any.
  const standing = [
    { key: "active", name: "Active", count: count("active") },
    { key: "partial", name: "Partly", count: count("partial") },
    { key: "withdrawn", name: "Withdrawn", count: count("withdrawn") },
    { key: "declined", name: "Declined", count: count("declined") },
  ].filter((p) => p.count > 0 || p.key === "active" || p.key === "withdrawn");
  const granted = allConsents.reduce((n, c) => n + c.granted_count, 0);
  const purposes = allConsents.reduce((n, c) => n + c.purpose_count, 0);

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
              : consents.data && "none yet"
          }
          picture={
            consents.data && <MiniRing part={active.length} whole={allConsents.length} />
          }
          icon={ShieldCheck}
          href="/my-consents"
          order={0}
        />
        <FactTile
          name="Withdrawn"
          value={consents.data ? number(withdrawn.length) : "—"}
          hint={
            withdrawn[0]
              ? `on ${dayMonth(withdrawn[0].affirmative_action_at)}`
              : consents.data && "none so far"
          }
          picture={
            consents.data && <MiniRing part={withdrawn.length} whole={allConsents.length} />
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
                : requests.data && "nothing waiting"
          }
          picture={
            requests.data && <MiniRing part={open.length} whole={allRequests.length} />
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
            latestUpdate
              ? `latest ${formatRelative(latestUpdate.occurred_at)}`
              : updates.data && "none yet"
          }
          picture={updates.data && <MiniColumns values={activity.totals.slice(-6)} />}
          icon={Bell}
          href="/notifications"
          order={3}
        />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-3 lg:col-span-4">
          <ChartPanel icon={AlertTriangle} title="Needs attention" order={4}>
            {requests.isLoading || naming.isLoading ? (
              <Rows few={1} />
            ) : attention.length === 0 && requests.error ? (
              <Quiet>Could not load your requests.</Quiet>
            ) : attention.length === 0 ? (
              <p className="flex items-center gap-3 text-[0.8125rem] text-text-muted">
                <CircleCheck
                  className="size-6 shrink-0 text-accent-text"
                  aria-hidden="true"
                />
                Nothing needs you right now.
              </p>
            ) : (
              <ul className="-mx-2 -mb-1.5">
                {attention.map((row) => (
                  <Row
                    key={row.key}
                    href={row.href}
                    icon={row.icon}
                    name={row.label}
                    note={row.note}
                    whole
                    end={
                      <>
                        {row.count > 1 && (
                          <span className="tabular text-base font-bold text-text">
                            {row.count}
                          </span>
                        )}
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
            title="What you allow"
            className="flex-1"
            order={5}
          >
            {consents.isLoading ? (
              <Skeleton className="h-36 w-full" />
            ) : consents.error ? (
              <Quiet>Could not load your consents.</Quiet>
            ) : allConsents.length === 0 ? (
              <Quiet>No consent records yet.</Quiet>
            ) : (
              <Allowed granted={granted} asked={purposes} states={standing} />
            )}
          </ChartPanel>
        </div>

        <ChartPanel
          icon={CalendarDays}
          title="Your activity"
          answer={
            activity.total > 0
              ? {
                  value: number(activity.total),
                  words: `${activity.total === 1 ? "update" : "updates"} since ${activity.months[0].name}${activity.busiest ? `, most in ${activity.busiest}` : ""}`,
                }
              : undefined
          }
          className="lg:col-span-8"
          order={6}
        >
          {updates.isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : updates.error ? (
            <Quiet>Could not load your updates.</Quiet>
          ) : (
            <MonthColumns
              months={activity.months}
              layers={activity.layers}
              name="Updates by month"
              empty="What happens to your data and your requests is counted here, month by month."
            />
          )}
        </ChartPanel>

        <ChartPanel
          icon={FileText}
          title="My consents"
          aside={<More href="/my-consents">See all</More>}
          className="lg:col-span-6"
          order={7}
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
          order={8}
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
          icon={Timer}
          title="Time taken"
          answer={
            usual !== null
              ? { value: days(usual), words: "to an answer, on average" }
              : undefined
          }
          className="lg:col-span-5"
          order={9}
        >
          {requests.isLoading ? (
            <Rows />
          ) : requests.error ? (
            <Quiet>Could not load your requests.</Quiet>
          ) : (
            <RequestClocks
              rows={clocks.slice(0, ROWS)}
              empty="The days a request takes are counted here against its deadline."
            />
          )}
        </ChartPanel>

        <ChartPanel
          icon={History}
          title="Recent activity"
          aside={<More href="/notifications">All updates</More>}
          className="lg:col-span-7"
          order={10}
        >
          {updates.isLoading ? (
            <Rows />
          ) : updates.error ? (
            <Quiet>Could not load your updates.</Quiet>
          ) : !updates.data || updates.data.items.length === 0 ? (
            <Quiet>Events that concern you will appear here as they happen.</Quiet>
          ) : (
            <ul className="-mx-2">
              {happenings(updates.data.items)
                .slice(0, ROWS)
                .map(({ entry: e, times }) => (
                  <Row
                    key={e.log_uuid}
                    href={e.entity_href ?? "/notifications"}
                    icon={updateIcon(e.event_type)}
                    name={eventSentence(e)}
                    note={e.entity_label ?? undefined}
                    end={
                      <>
                        {times > 1 && <span className="flag">{times} times</span>}
                        <time
                          dateTime={e.occurred_at}
                          title={formatDateTime(e.occurred_at)}
                          className="text-xs whitespace-nowrap text-text-subtle"
                        >
                          {formatRelative(e.occurred_at)}
                        </time>
                      </>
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
  /** Which one, where there is one. */
  note?: string;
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
  whole = false,
  end,
}: {
  href: string;
  icon: LucideIcon;
  name: string;
  /** Its reference, under the name. */
  note?: string;
  /** The name in full, on as many lines as it needs. */
  whole?: boolean;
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
          <span
            className={cn("block font-medium text-text", !whole && "truncate")}
            title={whole ? undefined : name}
          >
            {name}
          </span>
          {note && (
            <span className={cn("block text-xs text-text-muted", !whole && "truncate")}>
              {note}
            </span>
          )}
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

function Rows({ few = 3 }: { few?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: few }).map((_, i) => (
        <Skeleton key={i} className="h-10 rounded-xl" />
      ))}
    </div>
  );
}
