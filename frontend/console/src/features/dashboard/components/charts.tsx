/**
 * The dashboard's charts, each drawn only where this role's counts have enough
 * for it: when the work is due and what is asked for, which filter the list
 * beside them; and how things stand, where a mark opens its register.
 */
"use client";

import {
  CalendarClock,
  ChartSpline,
  FileCheck,
  FolderKanban,
  LayoutGrid,
  Lock,
  Scale,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";

import {
  type At,
  ChartChoice,
  ChartPanel,
  ColumnChart,
  type Draw,
  FIGURE_GRID,
  FigureLink,
  Lollipops,
  type Moment,
  number,
  percent,
  RingChart,
  type RingRow,
  type Slot,
  StackedArea,
} from "@/components/charts";
import { statusLabel } from "@/components/ui/status";
import {
  COUNT_LABELS,
  COUNT_LINKS,
  LIFECYCLE,
} from "@/features/dashboard/components/config";
import { figuresOf } from "@/features/dashboard/components/kpi-row";
import { spans, type Task } from "@/features/dashboard/work";
import { formatDate, humanise } from "@/lib/format";
import { canSee, type NavKey } from "@/lib/permissions";
import { useAuth } from "@/providers";
import type { AuditEntry, DashboardData } from "@/types";

type Counts = DashboardData["counts"];

/** Opens a page where this role has it; a mark that leads nowhere is not pressed. */
function useOpen() {
  const { me } = useAuth();
  const router = useRouter();
  return (nav: NavKey, href: string) =>
    canSee(me, nav) ? () => router.push(href) : undefined;
}

/** A ring that lights the row the pointer is on. */
function Ring({ rows, centre }: { rows: RingRow[]; centre: string }) {
  const [lit, setLit] = React.useState<string | null>(null);
  return <RingChart rows={rows} centre={centre} empty="None." lit={lit} onLit={setLit} />;
}

const slotAt = (i: number) => Math.min(4, i + 1) as Slot;

/* ------------------------------------------------------- beside the work list */

/** When it is due. A column leaves only its own in the list. */
export function dueChart(
  tasks: Task[],
  span: string | null,
  onSpan: (span: string | null) => void,
): Draw | null {
  const dated = tasks.filter((t) => t.due !== null || t.late);
  if (dated.length === 0) return null;
  const columns = spans(dated);
  const late = columns[0].count;
  const next = dated.flatMap((t) => (t.late ? [] : (t.due ?? []))).sort()[0];
  const draw: Draw = (at) => (
    <ChartPanel
      key="due"
      icon={CalendarClock}
      title="When it is due"
      answer={
        late > 0
          ? { value: number(late), words: "late" }
          : next
            ? { value: formatDate(next), words: "is the next date" }
            : undefined
      }
      {...at}
    >
      <ColumnChart
        columns={columns.map((c) => ({
          ...c,
          picked: c.key === span,
          onPick: c.count > 0 ? () => onSpan(c.key === span ? null : c.key) : undefined,
        }))}
        total={dated.length}
        empty="Nothing has a date."
      />
    </ChartPanel>
  );
  return draw;
}

const ASK_SLOT: Record<string, Slot> = { access: 1, erasure: 2, grievance: 3 };
export const askName = (type: string) => humanise(type);

/** What the open requests ask for. A part leaves only its own in the list. */
export function asksChart(
  tasks: Task[],
  asks: string | null,
  onAsks: (asks: string | null) => void,
): Draw | null {
  const types = tasks.flatMap((t) => t.asks ?? []);
  const kinds = [...new Set(types)]
    .map((key) => ({ key, count: types.filter((t) => t === key).length }))
    .sort((a, b) => b.count - a.count);
  if (kinds.length < 2) return null;
  const draw: Draw = (at) => (
    <ChartPanel
      key="asks"
      icon={Scale}
      title="What people ask for"
      answer={{
        value: percent(kinds[0].count, types.length),
        words: askName(kinds[0].key).toLowerCase(),
      }}
      {...at}
    >
      <Ring
        centre="requests"
        rows={kinds.map((k) => ({
          ...k,
          name: askName(k.key),
          slot: ASK_SLOT[k.key] ?? 4,
          picked: k.key === asks,
          onPick: () => onAsks(k.key === asks ? null : k.key),
        }))}
      />
    </ChartPanel>
  );
  return draw;
}

/* --------------------------------------------------------- how things stand */

/** What each line counts, and where one of its days opens. */
const NEW: Record<string, { name: string; nav?: NavKey; href?: (day: string) => string }> =
  {
    requests_open: {
      name: "Requests",
      nav: "requests",
      href: (d) => `/requests?from=${d}&to=${d}`,
    },
    total_consents: {
      name: "Consents",
      nav: "consents",
      href: (d) => `/consents?from=${d}&to=${d}`,
    },
    consents: {
      name: "Consents",
      nav: "consents",
      href: (d) => `/consents?from=${d}&to=${d}`,
    },
    // The line of this one is every project registered, whatever its stage.
    pending_approval: {
      name: "Projects",
      nav: "projects",
      href: (d) => `/projects?from=${d}&to=${d}`,
    },
    total: {
      name: "Projects",
      nav: "projects",
      href: (d) => `/projects?from=${d}&to=${d}`,
    },
    projects: { name: "Projects" },
    open_breaches: {
      name: "Incidents",
      nav: "breaches",
      href: (d) => `/breaches?status=all&from=${d}&to=${d}`,
    },
    users_active: { name: "Accounts" },
    grievances_about_dpo: { name: "Grievances" },
    active_links: { name: "Links" },
    activities_live: { name: "Activities" },
  };

/** The days a line covers: today in India and those before it. */
function daysTo(now: number, count: number): Moment[] {
  const today = new Date(now).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return Array.from({ length: count }, (_, i) => {
    const at = new Date(Date.parse(today) - (count - 1 - i) * 86_400_000);
    const key = at.toISOString().slice(0, 10);
    const name = formatDate(key);
    // Every second day is named: a narrow card has no room for all seven.
    return {
      key,
      name,
      short: name.replace(/ \d{4}$/, ""),
      tick: (count - 1 - i) % 2 === 0,
    };
  });
}

/** What came in, day by day, one kind at a time. */
export function newChart(trends: Record<string, number[]>, now: number): Draw | null {
  const lines = Object.entries(trends)
    .filter(([key, values]) => key in NEW && values.some((n) => n > 0))
    .map(([key, values]) => ({
      key,
      values,
      total: values.reduce((n, v) => n + v, 0),
      ...NEW[key],
    }));
  if (lines.length === 0) return null;
  const draw: Draw = (at) => <NewThisWeek key="new" lines={lines} now={now} at={at} />;
  return draw;
}

function NewThisWeek({
  lines,
  now,
  at,
}: {
  lines: ((typeof NEW)[string] & { key: string; values: number[]; total: number })[];
  now: number;
  at: At;
}) {
  const open = useOpen();
  const router = useRouter();
  const [asked, setAsked] = React.useState(lines[0].key);
  const line = lines.find((l) => l.key === asked) ?? lines[0];
  const { nav, href } = line;
  return (
    <ChartPanel
      icon={ChartSpline}
      title="New in 7 days"
      answer={{ value: number(line.total), words: line.name.toLowerCase() }}
      aside={
        lines.length > 1 && (
          <ChartChoice
            label="What is new"
            value={line.key}
            onChange={setAsked}
            options={lines.map((l) => ({ value: l.key, name: l.name }))}
          />
        )
      }
      {...at}
    >
      <StackedArea
        moments={daysTo(now, line.values.length)}
        layers={[{ key: line.key, name: line.name, slot: 3, values: line.values }]}
        name={`New ${line.name.toLowerCase()} by day`}
        empty="None in 7 days."
        onPick={nav && href && open(nav, "") ? (day) => router.push(href(day)) : undefined}
      />
    </ChartPanel>
  );
}

/** The four answers a consent record can hold, and the register's word for each.
 *  Every record is in one of them. */
const ANSWERS = [
  { key: "consents_full", name: "Agreed to all", status: "consented" },
  { key: "consents_partial", name: "Agreed to some", status: "partial" },
  { key: "consents_withdrawn", name: "Withdrawn", status: "withdrawn" },
  { key: "consents_declined", name: "Declined", status: "declined" },
];

export function useStanding(data: DashboardData | undefined) {
  const open = useOpen();
  const counts: Counts = data?.counts ?? {};

  const records = ANSWERS.reduce((n, a) => n + (counts[a.key] ?? 0), 0);
  const consents: Draw | null =
    records === 0 || !ANSWERS.every((a) => a.key in counts)
      ? null
      : (at) => (
          <ChartPanel
            key="consents"
            icon={FileCheck}
            title="Consent records"
            answer={{
              value: percent(counts.consents_full + counts.consents_partial, records),
              words: "agreed to all or some",
            }}
            {...at}
          >
            <Ring
              centre="records"
              rows={ANSWERS.map((a, i) => ({
                key: a.key,
                name: a.name,
                count: counts[a.key],
                slot: slotAt(i),
                onPick: open("consents", `/consents?status=${a.status}`),
              }))}
            />
          </ChartPanel>
        );

  const stages = LIFECYCLE.filter((key) => key in counts);
  const projects = stages.reduce((n, key) => n + counts[key], 0);
  const stage: Draw | null =
    stages.length < 2 || projects === 0
      ? null
      : (at) => (
          <ChartPanel
            key="projects"
            icon={FolderKanban}
            title="Where projects stand"
            answer={{
              value: `${number(counts.approved ?? 0)} of ${number(projects)}`,
              words: "approved",
            }}
            {...at}
          >
            <ColumnChart
              columns={stages.map((key) => ({
                key,
                name: COUNT_LABELS[key],
                count: counts[key],
                onPick: open("projects", COUNT_LINKS[key]),
              }))}
              total={projects}
              empty="No projects."
            />
          </ChartPanel>
        );

  const roles = Object.entries(counts)
    .filter(([key, count]) => key.startsWith("role_") && count > 0)
    .map(([key, count]) => ({ key: key.slice(5), count }))
    .sort((a, b) => b.count - a.count);
  const everyone = roles.reduce((n, r) => n + r.count, 0);
  const accounts: Draw | null =
    roles.length < 2
      ? null
      : (at) => (
          <ChartPanel
            key="accounts"
            icon={Users}
            title="Accounts by role"
            answer={{
              value: percent(roles[0].count, everyone),
              words: statusLabel("role", roles[0].key),
            }}
            {...at}
          >
            <Ring
              centre="accounts"
              rows={roles.map((r, i) => ({
                ...r,
                name: statusLabel("role", r.key),
                slot: slotAt(i),
                onPick: open("users", `/users?role=${r.key}`),
              }))}
            />
          </ChartPanel>
        );

  return { consents, stage, accounts, refused: useRefused(data?.recent ?? []) };
}

/** Who was turned away, of the refusals the server sent. */
function useRefused(recent: AuditEntry[]): Draw | null {
  const open = useOpen();
  const refused = recent.filter((e) => e.event_type === "auth.access_denied");
  if (refused.length === 0) return null;
  const people = new Map<string, { name: string; role: string | null; count: number }>();
  for (const e of refused) {
    const key = e.actor_uuid ?? "system";
    const one = people.get(key);
    if (one) one.count += 1;
    else people.set(key, { name: e.actor_name ?? "System", role: e.actor_role, count: 1 });
  }
  const since = refused.reduce(
    (first, e) => (e.occurred_at < first ? e.occurred_at : first),
    refused[0].occurred_at,
  );
  const draw: Draw = (at) => (
    <ChartPanel
      key="refused"
      icon={Lock}
      title="Who was refused"
      answer={{
        value: number(refused.length),
        words: `refusals since ${formatDate(since)}`,
      }}
      {...at}
    >
      <Lollipops
        people={[...people]
          .sort(([, a], [, b]) => b.count - a.count)
          .slice(0, 6)
          .map(([key, p]) => ({
            key,
            name: p.name,
            detail: p.role ? statusLabel("role", p.role) : undefined,
            count: p.count,
            onPick:
              key === "system"
                ? undefined
                : open("audit", `/audit?event_type=auth.access_denied&actor=${key}`),
          }))}
        empty="None."
      />
    </ChartPanel>
  );
  return draw;
}

/* --------------------------------------------------------------- the figures */

/** Drawn in a chart above, or said by the work list. */
const DRAWN = /^(role_|consents_(full|partial|declined|withdrawn)$|tickets_for_me$)/;

/** Every other count the server sent this role, those with something first. */
export function MoreFigures({
  role,
  counts,
  said,
  at,
}: {
  role: string | undefined;
  counts: Counts;
  /** Those the work list has a line for. */
  said: Set<string>;
  at: At;
}) {
  const { me } = useAuth();
  const onTop = new Set(figuresOf(role, counts).map((f) => f.key));
  const staged = LIFECYCLE.filter((key) => key in counts).length > 1;
  const rest = Object.entries(counts)
    .filter(
      ([key]) =>
        !onTop.has(key) &&
        !said.has(key) &&
        !DRAWN.test(key) &&
        !(staged && (LIFECYCLE as readonly string[]).includes(key)) &&
        COUNT_LINKS[key] !== undefined &&
        // The register's own word for who may open it.
        me?.nav.some((n) => COUNT_LINKS[key].split(/[/?]/)[1] === n),
    )
    .sort(([, a], [, b]) => Number(b > 0) - Number(a > 0));
  // One alone is not worth a card.
  if (rest.length < 2) return null;
  return (
    <ChartPanel icon={LayoutGrid} title="More figures" {...at}>
      <ul className={FIGURE_GRID}>
        {rest.map(([key, count]) => (
          <li key={key}>
            <FigureLink
              href={COUNT_LINKS[key]}
              name={COUNT_LABELS[key] ?? humanise(key)}
              value={number(count)}
            />
          </li>
        ))}
      </ul>
    </ChartPanel>
  );
}
