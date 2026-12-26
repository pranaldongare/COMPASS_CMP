/**
 * The dashboard: where a day's work starts.
 *
 * One endpoint, role-aware: the shape differs by role, the call does not, so
 * there is one loading path. First four figures, then everything that waits for
 * this person in one list, most urgent first, beside when it is due and what is
 * asked for: a mark pressed there leaves only its own in the list. Under them,
 * how things stand, each mark opening its register. Nothing is said twice, and
 * a chart this role's counts cannot fill is not drawn.
 */
"use client";

import { useRouter } from "next/navigation";
import * as React from "react";

import { ChartRows, type Draw } from "@/components/charts";
import { PageHeader } from "@/components/layout/app-shell";
import { Alert } from "@/components/ui/primitives";
import { useDashboard } from "@/features/dashboard";
import {
  AllClear,
  asksChart,
  askName,
  DashboardSkeleton,
  dueChart,
  KpiRow,
  MoreFigures,
  newChart,
  QuickAction,
  RecentPanel,
  useStanding,
  WorkPanel,
} from "@/features/dashboard/components";
import { byUrgency, spanOf, spans, workOf } from "@/features/dashboard/work";
import { canSee } from "@/lib/permissions";
import { useAuth } from "@/providers";
import type { DashboardData } from "@/types";

export default function DashboardPage() {
  const { me } = useAuth();
  const router = useRouter();
  // An account the server gives no dashboard lands elsewhere: management on
  // Analytics (ADR 0045), a breach-only login (S3-09) on its tickets. Every
  // way home leads here, so this is the one place to send it on; the
  // server's `nav` decides, not a role list.
  const elsewhere =
    me && !me.nav.includes("dashboard")
      ? me.nav.includes("analytics")
        ? "/analytics"
        : me.nav.includes("tickets")
          ? "/tickets"
          : null
      : null;
  React.useEffect(() => {
    if (elsewhere) router.replace(elsewhere);
  }, [elsewhere, router]);
  const { data, isLoading, error } = useDashboard();

  return (
    <>
      <PageHeader title="Dashboard" />

      {/* Under the page's name, as the filters are on a list: the greeting at
          the left, the buttons at the right end. */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        {me && <p className="greeting">Good day, {me.full_name.split(" ")[0]}</p>}
        <div
          className="flex max-w-full flex-wrap items-center gap-2 sm:ml-auto"
          data-testid="page-actions"
        >
          <QuickAction me={me} />
        </div>
      </div>

      {error && (
        <Alert tone="danger" title="Could not load the dashboard">
          {error.userMessage()}
        </Alert>
      )}
      {isLoading && <DashboardSkeleton />}
      {data && <Day data={data} />}
    </>
  );
}

function Day({ data }: { data: DashboardData }) {
  const { me } = useAuth();
  // Days left are counted from when the page was opened, not from each render.
  const [now] = React.useState(() => Date.now());
  const [kind, setKind] = React.useState<string | null>(null);
  const [span, setSpan] = React.useState<string | null>(null);
  const [asks, setAsks] = React.useState<string | null>(null);

  const kinds = React.useMemo(() => workOf(data, now), [data, now]);
  const every = kinds.flatMap((k) => k.tasks).sort(byUrgency);
  const tasks = every.filter(
    (t) =>
      (kind === null || t.kind === kind) &&
      (span === null || spanOf(t) === span) &&
      (asks === null || t.asks === asks),
  );

  // A mark is looked for in all the work, so what it leaves is never none.
  const due = dueChart(every, span, (next) => {
    setSpan(next);
    setKind(null);
    setAsks(null);
  });
  const asked = asksChart(every, asks, (next) => {
    setAsks(next);
    setKind(null);
    setSpan(null);
  });
  const words = [
    span && spans(every).find((s) => s.key === span)?.name,
    asks && askName(asks),
  ].filter((w): w is string => Boolean(w));

  const { consents, stage, accounts, refused } = useStanding(data);
  const fresh = newChart(data.trends ?? {}, now);
  const present = (draws: (Draw | null)[]) => draws.filter((d) => d !== null);
  const beside = present([due, asked]);
  const standing = present([stage, consents, accounts, fresh, refused]);
  // A list without dates or requests has another chart beside it, unless it is a
  // few lines: then it takes the row, and the charts have the next.
  if (every.length > 3 && beside.length === 0) beside.push(...standing.splice(0, 1));

  // Sign-ins are the administrator's business; for everyone else they bury the
  // events that mean something.
  const recent = data.recent.filter(
    (e) => me?.role === "admin" || !e.event_type.startsWith("auth."),
  );
  const activity: Draw | null =
    recent.length === 0
      ? null
      : (at) => (
          <RecentPanel
            key="recent"
            items={recent}
            // Only for a role with an audit page: another would land on a 403.
            all={canSee(me, "audit") ? "/audit" : undefined}
            at={at}
          />
        );
  // The list is wide, so where the charts leave one over it stands beside it.
  const last = activity && standing.length % 2 === 1 ? standing.pop()! : null;
  const rows: (Draw | null)[][] =
    standing.length > 3 ? [standing.slice(0, 2), standing.slice(2)] : [standing];

  return (
    <div className="space-y-3">
      <KpiRow role={me?.role} counts={data.counts} trends={data.trends} />

      {every.length === 0 ? (
        <AllClear checked={data.queues.map((q) => q.name)} />
      ) : (
        <div className="grid gap-3 lg:grid-cols-12">
          <WorkPanel
            kinds={kinds}
            kind={kind}
            onKind={(next) => {
              setKind(next);
              setSpan(null);
              setAsks(null);
            }}
            tasks={tasks}
            asked={words}
            onClear={() => {
              setSpan(null);
              setAsks(null);
            }}
            at={{
              className: beside.length > 0 ? "lg:col-span-7" : "lg:col-span-12",
              order: 4,
            }}
          />
          {beside.length > 0 && (
            <div className="flex min-w-0 flex-col gap-3 lg:col-span-5">
              {beside.map((draw, i) => draw({ className: "flex-1", order: 5 + i }))}
            </div>
          )}
        </div>
      )}

      {(standing.length > 0 || activity) && (
        <ChartRows rows={[...rows, [activity, last]]} />
      )}
      <MoreFigures
        role={me?.role}
        counts={data.counts}
        said={new Set(every.map((t) => t.kind))}
        at={{ className: "", order: 10 }}
      />
    </div>
  );
}
