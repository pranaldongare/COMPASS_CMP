/**
 * The audit page's dashboard: the rows a filter selects, as charts that work
 * together (2026-12-25).
 *
 * The figures come first, and each draws the chart under it: entries, people,
 * sign-ins or records, over time, by who or by where. Under it, one chart for
 * each thing a reviewer asks: who did it, where in the platform, what deserves a
 * look, who works on what, which people, when in the week, whether sign-ins go
 * through, and which events. Each says its answer before it is read.
 *
 * They are one instrument. Every mark that is something the trail can be asked
 * for asks for it - a role, an area, an event, a person, a day, a stretch of
 * days - and all of them change together; pressing it again takes that off. What
 * the pointer is on is lit in every chart that has it.
 *
 * What a filter is on is still drawn whole, with the one asked for lit, so that
 * moving to another is one press. A chart the question leaves with nothing to
 * compare is left out, and the rest close up.
 */
"use client";

import {
  CalendarClock,
  ChartColumn,
  ChartSpline,
  KeyRound,
  Layers,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  TrendingUp,
  Undo2,
  UserRound,
  UsersRound,
  Waypoints,
} from "lucide-react";
import * as React from "react";

import {
  ChartChoice,
  ChartPanel,
  ColumnChart,
  Dial,
  FlowChart,
  Lollipops,
  type Metric,
  MetricTiles,
  number,
  percent,
  PRESS,
  PunchCard,
  RadialBars,
  RingChart,
  slotColor,
  StackedArea,
  type Tile,
  Treemap,
} from "@/components/charts";
import { Alert, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { statusLabel } from "@/components/ui/status";
import {
  AUDIT_ROLES,
  type AuditFilterState,
} from "@/features/audit/components/audit-filters";
import { indianTime, shiftDay } from "@/features/audit/days";
import { kindIcon } from "@/features/audit/icons";
import {
  canSplit,
  countOf,
  type Measure,
  onlyDay,
  people,
  reach,
  roleSlot,
  series,
  signIns,
  SIGNED_IN,
  type Split,
  week,
} from "@/features/audit/measures";
import type { AuditPicture } from "@/features/audit/picture";
import { eventWords, spelled } from "@/features/audit/words";
import { todayLocal } from "@/lib/dates";
import { cn, humanise } from "@/lib/format";
import type { AuditVocabulary } from "@/types";

type Ask = (next: Partial<AuditFilterState>) => void;

const CHARTS = "grid gap-3 lg:grid-cols-12";
const PEOPLE = 8;
/** As many ends as a side of the flow has room to name. */
const ENDS = 8;
const REST = "rest";
/** A tile smaller than this, of the whole, has no room for its name. */
const SLIVER = 0.018;

const roleName = (role: string) => humanise(statusLabel("role", role));
const total = (counts: { count: number }[]) => counts.reduce((n, r) => n + r.count, 0);

/** The ends a flow names, and those it says only the number of. */
function shorten(counts: { key: string }[]) {
  const keys = counts.map((r) => r.key);
  // One left over is named: "1 more" takes the same room.
  const room = keys.length > ENDS ? ENDS - 1 : ENDS;
  return { first: keys.slice(0, room), rest: keys.slice(room) };
}
const others = (rest: string[]) =>
  rest.length > 0 ? [{ key: REST, name: `${rest.length} more` }] : [];

/** The names the server gives, and what pressing each asks for. */
function useQuestions(
  filters: AuditFilterState,
  vocabulary: AuditVocabulary | undefined,
  onFilter: Ask,
) {
  const groups = vocabulary?.event_groups ?? [];
  const types = vocabulary?.event_types ?? [];
  const type = (key: string) => types.find((t) => t.value === key);
  return {
    areaName: (key: string) => groups.find((g) => g.value === key)?.label ?? humanise(key),
    eventName: (key: string) => {
      const known = type(key);
      return known ? spelled(known.label) : eventWords(key);
    },
    eventArea: (key: string) => type(key)?.group_label,
    askArea: (key: string) => {
      const picked = filters.event_group === key;
      return {
        picked,
        onPick: groups.some((g) => g.value === key)
          ? () => onFilter({ event_group: picked ? "" : key, event_type: "" })
          : undefined,
      };
    },
    askEvent: (key: string) => {
      const picked = filters.event_type === key;
      const group = type(key)?.group;
      return {
        picked,
        onPick: group
          ? () => onFilter({ event_type: picked ? "" : key, event_group: group })
          : undefined,
      };
    },
    askRole: (key: string) => {
      const picked = filters.actor_role === key;
      return {
        picked,
        // What the platform did by itself has no role to ask for.
        onPick: AUDIT_ROLES.includes(key)
          ? () => onFilter({ actor_role: picked ? "" : key })
          : undefined,
      };
    },
  };
}

type Questions = ReturnType<typeof useQuestions>;

/** What the pointer is on, in whichever chart: a role, or an area - or, inside
 *  an area, an event. */
interface Lit {
  role?: string;
  kind?: string;
}

/** The figures, those the question leaves something to say about. */
function figures(p: AuditPicture, q: Questions): Metric<Measure>[] {
  const { filters, summary, before } = p;
  const more = p.partial ? "+" : "";
  const trend = (measure: Measure) => series(p, measure, "role").totals.slice(-14);
  const until = filters.to || todayLocal();
  const latest = summary.by_day.find((d) => d.day === until)?.count ?? 0;

  let hint = `${number(latest)} ${filters.to ? "on the last day" : "today"}`;
  if (before) {
    const change = summary.total - before.total;
    const span = before.days === 1 ? "day before" : `${before.days} days before`;
    hint = `${change > 0 ? "+" : change < 0 ? "−" : ""}${number(Math.abs(change))} vs ${span}`;
  }
  const roles = summary.by_actor_role.filter((r) => r.key !== "system").length;
  const reached = reach(p.entries);
  const entered = signIns(p);
  const top = summary.by_event[0];

  const all: (Metric<Measure> | null)[] = [
    {
      key: "entries",
      name: "Entries",
      count: summary.total,
      hint,
      icon: ScrollText,
      trend: trend("entries"),
    },
    {
      key: "people",
      name: "People active",
      count: reached.people,
      more,
      hint: `in ${roles} ${roles === 1 ? "role" : "roles"}`,
      icon: UsersRound,
      trend: trend("people"),
    },
    // Of one event there is nothing more to say than how many; inside another
    // area nobody signs in, so what happened most there instead.
    filters.event_type
      ? null
      : !filters.event_group || filters.event_group === "auth"
        ? {
            key: "signins",
            name: "Sign-ins",
            count: entered.passed,
            hint: `${number(entered.stopped)} refused`,
            icon: KeyRound,
            trend: trend("signins"),
          }
        : top
          ? {
              key: "event",
              name: "Most common event",
              count: top.count,
              hint: q.eventName(top.key),
              icon: TrendingUp,
              trend: trend("event"),
            }
          : null,
    {
      key: "records",
      name: "Records touched",
      count: reached.records,
      more,
      hint: `in ${summary.by_group.length} ${summary.by_group.length === 1 ? "area" : "areas"}`,
      icon: Layers,
      trend: trend("records"),
    },
  ];
  return all.filter((m) => m !== null);
}

/** The figure pressed, over time. */
function OverTime({
  picture: p,
  metric,
  q,
  lit,
  onLit,
  onFilter,
  className,
}: {
  picture: AuditPicture;
  metric: Metric<Measure>;
  q: Questions;
  lit: Lit | null;
  onLit: (lit: Lit | null) => void;
  onFilter: Ask;
  className: string;
}) {
  const [split, setSplit] = React.useState<Split>("role");
  const [shape, setShape] = React.useState<"area" | "columns">("area");
  const { filters } = p;
  const inside = Boolean(filters.event_group);
  // One event has no others to be told apart from.
  const splits = (["role", "kind"] as const).filter(
    (s) => canSplit(metric.key, s) && !(s === "kind" && filters.event_type),
  );
  const parted = splits.includes(split) ? split : "role";
  const s = React.useMemo(() => series(p, metric.key, parted), [p, metric.key, parted]);

  const most = Math.max(...s.totals);
  const peak = s.moments[s.totals.indexOf(most)];
  const kindName = inside ? q.eventName : q.areaName;
  const byRole = parted === "role";
  const pointed = byRole ? lit?.role : lit?.kind;
  const zoomed = Boolean(filters.from || filters.to);
  /** The days two moments go from and to; an hour is in its day. */
  const stretch = (from: string, to: string) => ({
    from: from.slice(0, 10),
    to: s.by === "week" ? shiftDay(to, 6) : to.slice(0, 10),
  });

  return (
    <ChartPanel
      icon={ChartSpline}
      title={`${metric.key === "event" ? q.eventName(p.summary.by_event[0].key) : metric.name} over time`}
      answer={
        most > 0
          ? {
              value: number(most),
              words: `at the peak, ${s.by === "hour" ? peak.name : s.by === "week" ? `week of ${peak.short}` : peak.short}`,
            }
          : undefined
      }
      aside={
        <>
          {s.sampled && <span>Latest {number(p.entries.length)} entries</span>}
          {zoomed && (
            <button
              type="button"
              onClick={() => onFilter({ from: "", to: "" })}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full border border-border px-2.5 font-semibold text-accent-text",
                PRESS,
              )}
            >
              <Undo2 className="size-3.5" aria-hidden="true" />
              All days
            </button>
          )}
          {splits.length > 1 && (
            <ChartChoice
              label="Part by"
              value={parted}
              onChange={setSplit}
              options={[
                { value: "role", name: "By role" },
                { value: "kind", name: inside ? "By event" : "By area" },
              ]}
            />
          )}
          <ChartChoice
            label="Draw as"
            value={shape}
            onChange={setShape}
            options={[
              { value: "area", name: "Areas", icon: ChartSpline },
              { value: "columns", name: "Columns", icon: ChartColumn },
            ]}
          />
        </>
      }
      order={4}
      className={className}
    >
      <StackedArea
        moments={s.moments}
        shape={shape}
        name={`${metric.name} by ${s.by}`}
        empty={
          metric.count > 0 ? "Too few days to draw." : `No ${metric.name.toLowerCase()}.`
        }
        layers={s.layers.map((l) => ({
          ...l,
          key: l.key ?? "others",
          name:
            l.key === null
              ? byRole
                ? "Everyone else"
                : "Everything else"
              : byRole
                ? roleName(l.key)
                : kindName(l.key),
          onPick:
            l.key === null
              ? undefined
              : (byRole ? q.askRole(l.key) : inside ? q.askEvent(l.key) : q.askArea(l.key))
                  .onPick,
        }))}
        lit={
          pointed === undefined
            ? null
            : s.layers.some((l) => l.key === pointed)
              ? pointed
              : "others"
        }
        onLit={(key) =>
          onLit(
            key === null || key === "others"
              ? null
              : byRole
                ? { role: key }
                : { kind: key },
          )
        }
        // One day by the hour is as far as it goes.
        onPick={onlyDay(filters) ? undefined : (at) => onFilter(stretch(at, at))}
        onRange={onlyDay(filters) ? undefined : (from, to) => onFilter(stretch(from, to))}
      />
    </ChartPanel>
  );
}

/** Where in the platform; without sign-ins too, which are most of any trail and
 *  leave the rest too small to read. */
function Where({
  picture: p,
  q,
  lit,
  onLit,
  order,
  className,
}: {
  picture: AuditPicture;
  q: Questions;
  lit: Lit | null;
  onLit: (lit: Lit | null) => void;
  order: number;
  className: string;
}) {
  const [shown, setShown] = React.useState<"all" | "work">("all");
  const auth = countOf(p.everyArea, "auth");
  const choice = auth > 0 && auth < total(p.everyArea) && p.filters.event_group !== "auth";
  const areas =
    choice && shown === "work" ? p.everyArea.filter((r) => r.key !== "auth") : p.everyArea;
  const whole = total(areas);
  const small = areas.filter(
    (r) => r.count / whole < SLIVER && r.key !== p.filters.event_group,
  );
  // One sliver on its own is no smaller than "1 more".
  const rest = small.length > 1 ? small : [];
  const tiles: Tile[] = areas
    .filter((r) => !rest.includes(r))
    .map((r) => ({
      ...r,
      name: q.areaName(r.key),
      icon: kindIcon(r.key),
      ...q.askArea(r.key),
    }));
  if (rest.length > 0)
    tiles.push({
      key: REST,
      name: `${rest.length} more`,
      note: rest.map((r) => `${q.areaName(r.key)} ${number(r.count)}`).join(", "),
      count: total(rest),
    });
  return (
    <ChartPanel
      icon={LayoutDashboard}
      title="Where it happened"
      answer={{
        value: percent(areas[0].count, whole),
        words: `in ${q.areaName(areas[0].key)}`,
      }}
      aside={
        choice && (
          <ChartChoice
            label="Areas shown"
            value={shown}
            onChange={setShown}
            options={[
              { value: "all", name: "All" },
              { value: "work", name: "Without sign-ins" },
            ]}
          />
        )
      }
      order={order}
      className={className}
    >
      <Treemap
        tiles={tiles.sort((a, b) => b.count - a.count)}
        empty="No entries."
        lit={lit?.kind}
        onLit={(key) => onLit(key === null ? null : { kind: key })}
      />
    </ChartPanel>
  );
}

/** Of the sign-ins tried, those that went through, and what stopped the rest. */
function SignIns({ picture, q }: { picture: AuditPicture; q: Questions }) {
  const { passed, refused, tried } = signIns(picture);
  const rows = [
    { key: SIGNED_IN, count: passed, slot: 1 as const },
    ...refused.map((r) => ({ ...r, slot: 2 as const })),
  ];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4">
      <Dial
        className="max-w-72"
        parts={[{ key: "passed", share: passed / tried, color: slotColor(1) }]}
        value={percent(passed, tried)}
      />
      <ul className="flex flex-wrap justify-center gap-1.5">
        {rows.map((r) => {
          const { picked, onPick } = q.askEvent(r.key);
          return (
            <li key={r.key}>
              <button
                type="button"
                aria-pressed={picked}
                onClick={onPick}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs text-text",
                  picked ? "border-accent-border bg-accent-subtle" : "border-border",
                  PRESS,
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ background: slotColor(r.slot) }}
                />
                {q.eventName(r.key)}
                <span className="tabular font-semibold">{number(r.count)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A chart that is worth its place, drawn at the width its row gives it. */
type Draw = (at: { className: string; order: number }, full: boolean) => React.ReactElement;

/** Wide beside narrow, row by row; what has nothing beside it takes the row. */
function arrange(wide: (Draw | null)[], narrow: (Draw | null)[]) {
  const [w, n] = [wide, narrow].map((all) => all.filter((d) => d !== null));
  const placed: React.ReactElement[] = [];
  const put = (draw: Draw, className: string, full = false) =>
    placed.push(draw({ className, order: 4 + placed.length }, full));
  while (w.length > 0 || n.length > 0) {
    const [a, b] = [w.shift(), n.shift()];
    if (a && b) {
      put(a, "lg:col-span-7");
      put(b, "lg:col-span-5");
    } else if (a) put(a, "lg:col-span-12", true);
    else if (b) {
      const c = n.shift();
      put(b, c ? "lg:col-span-6" : "lg:col-span-12", !c);
      if (c) put(c, "lg:col-span-6");
    }
  }
  return placed;
}

function Charts({
  picture: p,
  vocabulary,
  onFilter,
}: {
  picture: AuditPicture;
  vocabulary: AuditVocabulary | undefined;
  onFilter: Ask;
}) {
  const { filters, summary, entries } = p;
  const q = useQuestions(filters, vocabulary, onFilter);
  const [asked, setAsked] = React.useState<Measure>("entries");
  const [lit, setLit] = React.useState<Lit | null>(null);

  const metrics = figures(p, q);
  const metric = metrics.find((m) => m.key === asked) ?? metrics[0];
  const actors = React.useMemo(() => people(entries), [entries]);
  const hours = React.useMemo(() => week(entries), [entries]);
  const partly = p.partial && <span>Latest {number(entries.length)} entries</span>;

  const time: Draw = ({ className }) => (
    <OverTime
      key="time"
      picture={p}
      metric={metric}
      q={q}
      lit={lit}
      onLit={setLit}
      onFilter={onFilter}
      className={className}
    />
  );

  const leader = [...p.everyRole].sort((a, b) => b.count - a.count)[0];
  const who: Draw | null =
    p.everyRole.length < 2
      ? null
      : (at) => (
          <ChartPanel
            key="who"
            icon={UsersRound}
            title="Who did it"
            answer={{
              value: percent(leader.count, total(p.everyRole)),
              words: `by ${roleName(leader.key)}`,
            }}
            {...at}
          >
            <RingChart
              rows={p.everyRole.map((r) => ({
                ...r,
                name: roleName(r.key),
                slot: roleSlot(r.key),
                ...q.askRole(r.key),
              }))}
              centre="entries"
              empty="No entries."
              lit={lit?.role ?? null}
              onLit={(key) => setLit(key === null ? null : { role: key })}
            />
          </ChartPanel>
        );

  const where: Draw | null =
    p.everyArea.length < 2
      ? null
      : (at) => (
          <Where
            key="where"
            picture={p}
            q={q}
            lit={filters.event_group ? null : lit}
            onLit={filters.event_group ? () => undefined : setLit}
            {...at}
          />
        );

  const until = filters.to || todayLocal();
  const since = filters.from || (summary.first_at && indianTime(summary.first_at).day);
  const reviews = p.reviews ?? [];
  const look: Draw | null = !reviews.some((r) => r.count > 0)
    ? null
    : (at) => (
        <ChartPanel
          key="look"
          icon={ShieldCheck}
          title="Worth a look"
          answer={{
            value: number(countOf(reviews, "security")),
            words: "security events",
          }}
          {...at}
        >
          <RadialBars
            rows={reviews.map((r) => ({
              ...r,
              href: `/analytics?tab=audit&report=${r.key}&period=custom&start=${since}&end=${until}`,
            }))}
            empty="Nothing to review."
          />
        </ChartPanel>
      );

  // To the areas; or, inside one, to what was done there.
  const inside = Boolean(filters.event_group);
  const kinds = inside ? summary.by_event : summary.by_group;
  const crossing = (role: string, kind: string): number => {
    const of = (s: typeof summary | undefined) =>
      s ? countOf(inside ? s.by_event : s.by_group, kind) : 0;
    if (role !== "system") return of(p.roles[role]);
    // The platform itself cannot be asked for: it is what the others leave.
    return of(summary) - Object.values(p.roles).reduce((n, s) => n + of(s), 0);
  };
  const roles = shorten(summary.by_actor_role);
  const things = shorten(kinds);
  // The last end is all the others, so a side adds up to what the page counts.
  const across = (role: string, kind: string) =>
    (role === REST ? roles.rest : [role]).reduce(
      (n, r) =>
        n + (kind === REST ? things.rest : [kind]).reduce((m, k) => m + crossing(r, k), 0),
      0,
    );
  const ends = {
    left: [
      ...roles.first.map((key) => ({ key, name: roleName(key), ...q.askRole(key) })),
      ...others(roles.rest),
    ],
    right: [
      ...things.first.map((key) => ({
        key,
        name: inside ? q.eventName(key) : q.areaName(key),
        ...(inside ? q.askEvent(key) : q.askArea(key)),
      })),
      ...others(things.rest),
    ],
  };
  const strongest = ends.left
    .flatMap((l) => ends.right.map((r) => ({ l, r, count: across(l.key, r.key) })))
    .filter(({ l, r }) => l.key !== REST && r.key !== REST)
    .sort((a, b) => b.count - a.count)[0];
  const flow: Draw | null =
    ends.right.length < 2 && ends.left.length < 2
      ? null
      : (at) => (
          <ChartPanel
            key="flow"
            icon={Waypoints}
            title="Who works on what"
            answer={{
              value: number(strongest.count),
              words: `from ${strongest.l.name} to ${strongest.r.name}`,
            }}
            {...at}
          >
            <FlowChart
              {...ends}
              count={across}
              name="Entries from each role to each area"
              one="entry"
              many="entries"
              lit={lit && { left: lit.role, right: lit.kind }}
              onLit={(on) => setLit(on && { role: on.left, kind: on.right })}
              onPick={(role, kind) => {
                const ask = inside ? q.askEvent(kind) : q.askArea(kind);
                if (!AUDIT_ROLES.includes(role) || !ask.onPick) return undefined;
                return () =>
                  onFilter({
                    actor_role: role,
                    event_group: inside ? filters.event_group : kind,
                    event_type: inside ? kind : "",
                  });
              }}
              empty="No entries."
            />
          </ChartPanel>
        );

  const roleOf = new Map(actors.map((a) => [a.key, a.role]));
  const busiest: Draw | null =
    filters.actor || actors.length < 2
      ? null
      : (at) => (
          <ChartPanel
            key="people"
            icon={UserRound}
            title="Most active people"
            answer={{
              value: percent(actors[0].count, entries.length),
              words: `by ${actors[0].name}`,
            }}
            aside={partly}
            {...at}
          >
            <Lollipops
              people={actors.slice(0, PEOPLE).map((a) => ({
                ...a,
                detail: a.role ? roleName(a.role) : undefined,
                onPick: () =>
                  onFilter({
                    actor: a.key,
                    label: a.name,
                    // One "about" at a time, as the picker above has it.
                    subject: "",
                    entity: "",
                    entity_type: "",
                  }),
              }))}
              faint={(key) => Boolean(lit?.role) && roleOf.get(key) !== lit?.role}
              onPoint={(key) => {
                const role = key && roleOf.get(key);
                setLit(role ? { role } : null);
              }}
              empty="No entries."
            />
          </ChartPanel>
        );

  const when: Draw | null = onlyDay(filters)
    ? null
    : (at) => (
        <ChartPanel
          key="when"
          icon={CalendarClock}
          title="When it happens"
          answer={{
            value: percent(hours.late, entries.length),
            words: "before 8 am or after 8 pm",
          }}
          aside={partly}
          {...at}
        >
          <PunchCard
            hours={hours.hours}
            one="entry"
            many="entries"
            empty="No entries."
            onPick={(weekday) => {
              const [only, ...others] = hours.dates[weekday];
              if (!only || others.length > 0) return undefined;
              return () => onFilter({ from: only, to: only });
            }}
          />
        </ChartPanel>
      );

  const entered = signIns(p);
  const access: Draw | null =
    (filters.event_group && filters.event_group !== "auth") || entered.passed === 0
      ? null
      : (at) => (
          <ChartPanel
            key="signins"
            icon={KeyRound}
            title="Sign-ins that went through"
            answer={{
              value: number(entered.stopped),
              words: `of ${number(entered.tried)} refused`,
            }}
            {...at}
          >
            <SignIns picture={p} q={q} />
          </ChartPanel>
        );

  // What an event's share is of: its area where one is asked for, else all.
  const whole =
    p.everyEvent === summary.by_event
      ? summary.total
      : countOf(p.everyArea, filters.event_group) || total(p.everyEvent);
  const events: Draw | null =
    p.everyEvent.length < 2
      ? null
      : (at, full) => (
          <ChartPanel
            key="events"
            icon={ChartColumn}
            title="What happened most"
            answer={{
              value: percent(p.everyEvent[0].count, whole),
              words: `${q.eventName(p.everyEvent[0].key)}`,
            }}
            {...at}
          >
            <ColumnChart
              columns={p.everyEvent.slice(0, full ? 12 : 8).map((r) => ({
                ...r,
                name: q.eventName(r.key),
                of: q.eventArea(r.key),
                ...q.askEvent(r.key),
              }))}
              total={whole}
              empty="No entries."
            />
          </ChartPanel>
        );

  return (
    <>
      <MetricTiles metrics={metrics} value={metric.key} onChange={setAsked} />
      <div className={CHARTS}>
        {arrange([time, where, flow, when, events], [who, look, busiest, access])}
      </div>
    </>
  );
}

export function AuditDashboard({
  picture,
  vocabulary,
  error,
  settling,
  onFilter,
}: {
  picture: AuditPicture | undefined;
  vocabulary: AuditVocabulary | undefined;
  error?: string;
  /** The last filter's charts are shown while this one's are counted. */
  settling: boolean;
  onFilter: Ask;
}) {
  if (error)
    return (
      <Alert tone="danger" title="Could not count these entries" className="mb-5">
        {error}
      </Alert>
    );
  if (!picture)
    return (
      <div className="mb-5 space-y-3">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
        <div className={CHARTS}>
          <Skeleton className="h-96 rounded-2xl lg:col-span-7" />
          <Skeleton className="h-96 rounded-2xl lg:col-span-5" />
        </div>
      </div>
    );
  return (
    <div
      role="group"
      aria-label="Summary of these entries"
      aria-busy={settling}
      className={cn("mb-5 space-y-3 transition-opacity", settling && "opacity-60")}
    >
      {picture.summary.total === 0 ? (
        <Card className="rounded-2xl">
          <EmptyState icon={<ScrollText />} title="No entries match" />
        </Card>
      ) : (
        <Charts picture={picture} vocabulary={vocabulary} onFilter={onFilter} />
      )}
    </div>
  );
}
