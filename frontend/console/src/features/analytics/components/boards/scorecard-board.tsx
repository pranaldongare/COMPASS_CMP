/**
 * Management: how the organisation does. The four counts that say what came in,
 * the targets, what pulls one of them off, and where the work stands.
 */
"use client";

import {
  Building2,
  ClipboardCheck,
  Crosshair,
  FileSignature,
  FolderKanban,
  Handshake,
  Hourglass,
  Inbox,
  LayoutDashboard,
  Scale,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";

import {
  Bullets,
  ChartChoice,
  ChartPanel,
  ColumnChart,
  Dial,
  Dumbbells,
  MetricTiles,
  NoData,
  number,
  percent,
  PRESS,
  RingChart,
  type Slot,
  slotColor,
  Treemap,
} from "@/components/charts";
import { statusLabel } from "@/components/ui/status";
import {
  type Board,
  dimsOf,
  type Draw,
  EveryFigure,
  figureOf,
  less,
  OverTime,
  type Part,
  partBullets,
  Rows,
  slotAt,
  targets,
  tile,
  useSplit,
  Withheld,
} from "@/features/analytics/components/boards/board";
import {
  byStanding,
  countOf,
  known,
  line,
  partOf,
  parts,
} from "@/features/analytics/measures";
import { shownValue } from "@/features/analytics/format";
import { cn } from "@/lib/format";
import type { Figure } from "@/types";

const MAP_LEAST = 2;
const ROWS = 8;

/** Consents, by project, as one of several counts of them. */
const COUNTED = [
  { value: "consent.given", name: "Given" },
  { value: "consent.active", name: "In force" },
  { value: "consent.withdrawn", name: "Withdrawn" },
];

/** A kind of request keeps its colour whatever the period leaves of the others. */
const KIND_SLOT: Record<string, Slot> = { access: 1, erasure: 2, grievance: 3 };

const STAGES = ["in_draft", "pending_approval", "approved", "closed"];

/** What a figure's line is made of. */
export function madeOf(b: Board, f: Figure): Part[] {
  const own = (key: string) => line(figureOf(b, key), b.moments);
  const whole = line(f, b.moments);
  if (f.key === "rights.received" && figureOf(b, "rights.grievances")) {
    const grievances = own("rights.grievances");
    return [
      { key: "rest", name: "Requests", slot: 1, values: less(whole, grievances) },
      { key: "grievances", name: "Grievances", slot: 2, values: grievances },
    ];
  }
  if (f.key === "consent.given" && figureOf(b, "consent.partial")) {
    const partial = own("consent.partial");
    return [
      { key: "full", name: "In full", slot: 1, values: less(whole, partial) },
      { key: "part", name: "In part", slot: 2, values: partial },
    ];
  }
  return [{ key: f.key, name: f.title, slot: 3, values: whole }];
}

/** Why a figure is off: its own parts, against the same target. */
function Cause({ board: b, flagged, ...at }: { board: Board; flagged: Figure[] } & At) {
  const [asked, setAsked] = React.useState(flagged[0].key);
  const f = flagged.find((x) => x.key === asked) ?? flagged[0];
  const dim = dimsOf(b, f)[0];
  const split = useSplit(b, [f.key], dim);
  const rows = partBullets(b, split.of(f.key), dim);
  const off = rows.filter((r) => r.standing === "missed").length;
  const label = b.catalogue.dimensions.find((d) => d.key === dim)?.label ?? dim;
  const byProject = dim === "project";
  return (
    <ChartPanel
      icon={Crosshair}
      title={`${f.title} by ${label.toLowerCase()}`}
      answer={
        rows.length > 0
          ? { value: `${off} of ${rows.length}`, words: "off target" }
          : undefined
      }
      aside={
        flagged.length > 1 && (
          <ChartChoice
            label="Figure off target"
            value={f.key}
            onChange={setAsked}
            options={flagged.slice(0, 3).map((x) => ({ value: x.key, name: x.title }))}
          />
        )
      }
      {...at}
    >
      <Bullets
        rows={rows.slice(0, ROWS)}
        name={`${f.title} by ${label.toLowerCase()}`}
        empty={split.loading ? "" : "Nothing to split."}
        lit={byProject ? b.lit : undefined}
        onLit={byProject ? b.setLit : undefined}
      />
    </ChartPanel>
  );
}

interface At {
  className: string;
  order: number;
}

/** Offices side by side, for a reader of both. */
function Offices({ board: b, ...at }: { board: Board } & At) {
  const [shown, setShown] = React.useState<"count" | "percent">("count");
  const own = b.data.metrics.filter(
    (m) => m.section === b.section && m.dims.includes("office"),
  );
  const split = useSplit(
    b,
    own.filter((m) => m.unit === "count" || m.unit === "percent").map((m) => m.key),
    "office",
  );
  const pairs = own
    .filter((m) => m.unit === shown)
    .flatMap((m) => {
      const of = split.of(m.key);
      const there = (key: string) => {
        const part = partOf(of, key);
        return part !== undefined && (part.suppressed || part.value !== null);
      };
      const [rnd, hr] = [countOf(of, "rnd"), countOf(of, "hr")];
      if (shown === "percent" ? !there("rnd") || !there("hr") : rnd === 0 && hr === 0)
        return [];
      return [
        {
          key: m.key,
          name: m.title,
          from: rnd,
          to: hr,
          href: b.drill.figure(m.key, "office"),
        },
      ];
    })
    .slice(0, 10);
  return (
    <ChartPanel
      icon={Building2}
      title="Office by office"
      aside={
        <ChartChoice
          label="Figures shown"
          value={shown}
          onChange={setShown}
          options={[
            { value: "count", name: "Counts" },
            { value: "percent", name: "Rates" },
          ]}
        />
      }
      {...at}
    >
      <Dumbbells
        pairs={pairs}
        from="R&D office"
        to="HR office"
        say={shown === "percent" ? (n) => `${Math.round(n)}%` : number}
        most={shown === "percent" ? 100 : undefined}
        empty={split.loading ? "" : "Nothing to compare in this period."}
      />
    </ChartPanel>
  );
}

export function ScorecardBoard({ board: b }: { board: Board }) {
  const router = useRouter();
  const [asked, setAsked] = React.useState("rights.received");
  const [counted, setCounted] = React.useState(COUNTED[0].value);
  const [split, setSplit] = React.useState("type");

  const projects = useSplit(
    b,
    COUNTED.map((c) => c.value),
    "project",
  );
  const kinds = useSplit(b, ["rights.received"], "type");
  const channels = useSplit(b, ["rights.received"], "channel");
  const states = useSplit(b, ["rights.open", "projects.active"], "status");
  const duties = useSplit(b, ["breach.duty_on_time_rate"], "duty");
  const holders = useSplit(b, ["holders.tickets_issued", "holders.overdue"], "holder");
  const reviews = useSplit(
    b,
    ["retention.reviews_opened", "retention.reviews_closed"],
    "kind",
  );

  const metrics = [
    tile(b, "rights.received", Inbox),
    tile(b, "consent.given", FileSignature),
    tile(b, "projects.approved", FolderKanban),
    tile(b, "breach.incidents", ShieldAlert),
  ].filter((m) => m !== null);
  const drawn = figureOf(b, asked) ?? figureOf(b, metrics[0]?.key ?? "");
  const own = b.data.metrics.filter((m) => m.section === b.section);
  const go = (href: string | null) => (href ? () => router.push(href) : undefined);

  const time: Draw | null = drawn
    ? (at) => (
        <OverTime key="time" board={b} figure={drawn} layers={madeOf(b, drawn)} at={at} />
      )
    : null;

  const map = parts(projects.of(counted));
  const every = parts(projects.of("consent.given")).rows;
  const whole = map.rows.reduce((n, r) => n + r.count, 0);
  const where: Draw | null =
    every.length < MAP_LEAST
      ? null
      : (at) => (
          <ChartPanel
            key="where"
            icon={LayoutDashboard}
            title="Consents by project"
            answer={
              whole > 0
                ? {
                    value: number(whole),
                    words: `in ${map.rows.length} ${map.rows.length === 1 ? "project" : "projects"}`,
                  }
                : undefined
            }
            aside={
              <>
                <Withheld count={map.withheld} />
                <ChartChoice
                  label="Consents counted"
                  value={counted}
                  onChange={setCounted}
                  options={COUNTED.filter((c) => figureOf(b, c.value))}
                />
              </>
            }
            {...at}
          >
            <Treemap
              tiles={map.rows.map((r) => ({
                ...r,
                onPick: go(b.drill.figure(counted, "project")),
              }))}
              empty="None in this period."
              lit={b.lit}
              onLit={b.setLit}
            />
          </ChartPanel>
        );

  const flagged = own
    .filter((f) => f.status === "red" || f.status === "amber")
    .filter((f) => known(f) !== null && dimsOf(b, f).length > 0)
    .sort(byStanding);
  const cause: Draw | null =
    flagged.length === 0
      ? null
      : (at) => <Cause key="cause" board={b} flagged={flagged} {...at} />;

  const splits = [
    {
      value: "type",
      name: "Kind",
      of: kinds.of("rights.received"),
      metric: "rights.received",
    },
    {
      value: "channel",
      name: "Channel",
      of: channels.of("rights.received"),
      metric: "rights.received",
    },
    { value: "status", name: "Stage", of: states.of("rights.open"), metric: "rights.open" },
  ];
  const ring = splits.find((s) => s.value === split) ?? splits[0];
  const asks = parts(ring.of);
  const asksWhole = asks.rows.reduce((n, r) => n + r.count, 0);
  const requests: Draw | null = !splits.some((s) => parts(s.of).rows.length > 0)
    ? null
    : (at) => (
        <ChartPanel
          key="requests"
          icon={Scale}
          title={split === "status" ? "Open requests" : "What people asked for"}
          answer={
            asksWhole > 0
              ? {
                  value: percent(asks.rows[0].count, asksWhole),
                  words: asks.rows[0].name.toLowerCase(),
                }
              : undefined
          }
          aside={
            <ChartChoice
              label="Requests by"
              value={split}
              onChange={setSplit}
              options={splits.map(({ value, name }) => ({ value, name }))}
            />
          }
          {...at}
        >
          <PartsRing
            rows={asks.rows.map((r, i) => ({
              ...r,
              slot: split === "type" ? (KIND_SLOT[r.key] ?? 4) : slotAt(i),
              onPick: go(b.drill.part(ring.metric, split, r.key)),
            }))}
            centre="requests"
          />
        </ChartPanel>
      );

  const stages = parts(states.of("projects.active")).rows;
  const all = stages.reduce((n, r) => n + r.count, 0);
  const furthest = stages.reduce((a, r) => (r.count > a.count ? r : a), stages[0]);
  const pipeline: Draw | null =
    all === 0
      ? null
      : (at) => (
          <ChartPanel
            key="projects"
            icon={FolderKanban}
            title="Where projects stand"
            answer={{
              value: percent(furthest.count, all),
              words: statusLabel("project", furthest.key).toLowerCase(),
            }}
            {...at}
          >
            <ColumnChart
              columns={STAGES.map((key) => ({
                key,
                name: statusLabel("project", key),
                count: stages.find((r) => r.key === key)?.count ?? 0,
                onPick: go(b.drill.part("projects.active", "status", key)),
              }))}
              total={all}
              empty="No projects."
            />
          </ChartPanel>
        );

  const [open, overdue] = ["rights.open", "rights.overdue"].map(
    (k) => known(figureOf(b, k)) ?? 0,
  );
  // Either withheld, and there is no share to draw.
  const tooFew = ["rights.open", "rights.overdue"].some((k) => figureOf(b, k)?.suppressed);
  const waiting = [
    "rights.overdue",
    "holders.overdue",
    "retention.actions_overdue",
    "breach.open",
    "consent.expiring_90d",
  ].flatMap((k) => figureOf(b, k) ?? []);
  const now: Draw | null =
    waiting.length === 0
      ? null
      : (at) => (
          <ChartPanel
            key="now"
            icon={Hourglass}
            title="Open requests in time"
            answer={
              open > 0 && !tooFew
                ? { value: number(overdue), words: `of ${number(open)} overdue` }
                : undefined
            }
            {...at}
          >
            <div className="flex flex-1 flex-col items-center justify-center gap-4">
              {tooFew ? (
                <NoData>Too few to show.</NoData>
              ) : open > 0 ? (
                <Dial
                  parts={[
                    {
                      key: "in-time",
                      share: (open - overdue) / open,
                      color: slotColor(1),
                    },
                  ]}
                  value={percent(open - overdue, open)}
                />
              ) : (
                <NoData>No open requests.</NoData>
              )}
              <ul className="flex flex-wrap justify-center gap-1.5">
                {waiting.map((f) => (
                  <li key={f.key}>
                    <Link
                      href={b.drill.register(f.key) ?? b.drill.figure(f.key)}
                      className={cn(
                        "inline-flex h-7 items-center gap-1.5 rounded-full border border-border px-2.5 text-xs text-text-muted hover:text-text",
                        PRESS,
                      )}
                    >
                      {f.title}
                      <span className="tabular font-semibold text-text">
                        {shownValue(f.value ?? 0, f.suppressed, f.unit, b.data.threshold)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </ChartPanel>
        );

  const dutyRate = duties.of("breach.duty_on_time_rate");
  const dutyRows = partBullets(b, dutyRate, "duty");
  const breach: Draw | null =
    dutyRows.length === 0
      ? null
      : (at) => (
          <ChartPanel
            key="duties"
            icon={ShieldAlert}
            title="Breach duties on time"
            answer={
              known(dutyRate) === null
                ? undefined
                : { value: `${known(dutyRate)}%`, words: "of every duty" }
            }
            {...at}
          >
            <Bullets rows={dutyRows} name="Breach duties on time" empty="" />
          </ChartPanel>
        );

  /** Two counts of the same things, as pairs. */
  const pairs = (from: Figure | undefined, to: Figure | undefined, dim: string) =>
    parts(from).rows.map((r) => ({
      key: r.key,
      name: r.name,
      from: r.count,
      to: countOf(to, r.key),
      href: b.drill.part(from!.key, dim, r.key),
    }));
  const tickets = pairs(
    holders.of("holders.tickets_issued"),
    holders.of("holders.overdue"),
    "holder",
  );
  const third: Draw | null =
    tickets.length === 0
      ? null
      : (at) => (
          <ChartPanel key="holders" icon={Handshake} title="Tickets with others" {...at}>
            <Dumbbells
              pairs={tickets.slice(0, ROWS)}
              from="Sent"
              to="Overdue"
              empty="No tickets."
            />
          </ChartPanel>
        );
  const reviewed = pairs(
    reviews.of("retention.reviews_opened"),
    reviews.of("retention.reviews_closed"),
    "kind",
  );
  const retention: Draw | null =
    reviewed.length === 0
      ? null
      : (at) => (
          <ChartPanel
            key="retention"
            icon={ClipboardCheck}
            title="Retention reviews"
            {...at}
          >
            <Dumbbells pairs={reviewed} from="Opened" to="Closed" empty="No reviews." />
          </ChartPanel>
        );

  return (
    <>
      <MetricTiles metrics={metrics} value={drawn?.key ?? ""} onChange={setAsked} />
      <Rows
        rows={[
          [time, targets(b, own)],
          [where, cause],
          [requests, pipeline, now],
          [breach, third, retention],
          [b.bothOffices ? (at) => <Offices key="offices" board={b} {...at} /> : null],
          [(at) => <EveryFigure key="every" board={b} at={at} />],
        ]}
      />
    </>
  );
}

/** A ring that lights its own parts: nothing else on the page has them. */
export function PartsRing({
  rows,
  centre,
}: Pick<React.ComponentProps<typeof RingChart>, "rows" | "centre">) {
  const [lit, setLit] = React.useState<string | null>(null);
  return (
    <RingChart
      rows={rows}
      centre={centre}
      empty="None in this period."
      lit={lit}
      onLit={setLit}
    />
  );
}
