/**
 * What every dashboard of Analytics is made of (2026-12-25): the figures it reads
 * and where they lead, the rows its charts stand in, and the few charts that all
 * of them have - a figure over time, the targets, and every figure by topic.
 *
 * A dashboard is one instrument. A figure on top draws the chart under it; a
 * stretch dragged on that chart becomes the period, and everything is counted
 * again; what the pointer is on is lit wherever else it is drawn. A chart with
 * nothing to compare is left out, and the rest of its row takes the room.
 */
"use client";

import {
  ChartColumn,
  ChartSpline,
  Gauge,
  LayoutGrid,
  type LucideIcon,
  Undo2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";

import {
  type At,
  type Bullet,
  Bullets,
  ChartChoice,
  ChartPanel,
  Dial,
  type Draw,
  FIGURE_GRID,
  FigureLink,
  type Layer,
  type Metric,
  type Moment,
  number,
  percent,
  PRESS,
  type Slot,
  slotColor,
  StackedArea,
  NoData,
} from "@/components/charts";
import { Skeleton } from "@/components/ui/primitives";
import {
  type AnalyticsFilters,
  DEFAULT_PERIOD,
  type useAnalyticsFilters,
} from "@/features/analytics/components/toolbar";
import { type Drill, useDrill } from "@/features/analytics/drill";
import { formatValue, shownValue, statusOf } from "@/features/analytics/format";
import { drillTarget } from "@/features/analytics/links";
import {
  byStanding,
  changeWords,
  known,
  line,
  moments,
  parts,
  partOf,
  standing,
  stretch,
} from "@/features/analytics/measures";
import { useFigures } from "@/features/analytics/queries";
import { FilterBar } from "@/components/data-display/filter-bar";
import {
  FilterSelect,
  SearchBox,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { cn } from "@/lib/format";
import { canSee } from "@/lib/permissions";
import { useAuth } from "@/providers";
import type { Catalogue, Figure, Figures, FiguresParams } from "@/types";

export { type At, ChartRows as Rows, type Draw } from "@/components/charts";

export interface Board {
  section: string;
  catalogue: Catalogue;
  filters: AnalyticsFilters;
  /** The period and the office, as the API takes them. */
  base: FiguresParams;
  /** The tab's own figures, and those its charts borrow from another. */
  data: Figures;
  moments: Moment[];
  drill: Drill;
  /** Management reading both offices: they may be set side by side. */
  bothOffices: boolean;
  /** What the pointer is on, in whichever chart: a project. */
  lit: string | null;
  setLit: (key: string | null) => void;
  /** Makes a stretch of days the period, or goes back to the one before. */
  zoom: (start: string, end: string) => void;
  back: () => void;
  backTo: string;
}

type Setters = ReturnType<typeof useAnalyticsFilters>[1];

/** The dashboard's state over the figures it was given. */
export function useBoard({
  section,
  catalogue,
  filters,
  set,
  base,
  data,
}: Pick<Board, "section" | "catalogue" | "filters" | "base"> & {
  set: Setters;
  data: Figures | undefined;
}): Board | null {
  const over = React.useMemo(() => (data ? moments(data) : []), [data]);
  const drill = useDrill(data, filters, section);
  const [lit, setLit] = React.useState<string | null>(null);
  // Where a stretch dragged on the chart was cut from, to go back to.
  const [before, setBefore] = React.useState(DEFAULT_PERIOD);
  if (!data) return null;
  const choose = (period: string, start: string, end: string) => {
    set.setPeriod(period);
    set.setStart(start);
    set.setEnd(end);
  };
  return {
    section,
    catalogue,
    filters,
    base,
    data,
    moments: over,
    drill,
    bothOffices: catalogue.may_choose_office && !base.office,
    lit,
    setLit,
    zoom: (start, end) => {
      if (filters.period !== "custom") setBefore(filters.period);
      choose("custom", start, end);
    },
    back: () => choose(before, "", ""),
    backTo: catalogue.periods.find((p) => p.key === before)?.label ?? "Back",
  };
}

export const figureOf = (b: Board, key: string): Figure | undefined =>
  b.data.metrics.find((m) => m.key === key);

/** The breakdowns a reader may have of a figure: offices only to one with both. */
export function dimsOf(b: Board, f: Figure): string[] {
  return f.dims.filter((d) => d !== "office" || b.bothOffices);
}

/** Figures asked for again, split one way: those the reader's role may have. */
export function useSplit(b: Board, keys: string[], dim: string) {
  const asked = keys.filter((k) =>
    b.catalogue.metrics.some((m) => m.key === k && m.dims.includes(dim)),
  );
  const query = useFigures(
    { ...b.base, keys: asked, dim, compare: false, trend: false },
    asked.length > 0,
  );
  return {
    of: (key: string) => query.data?.metrics.find((m) => m.key === key),
    loading: query.isLoading,
  };
}

export function BoardWait() {
  return (
    <div className="space-y-3" aria-busy="true">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-12">
        <Skeleton className="h-96 rounded-2xl lg:col-span-7" />
        <Skeleton className="h-96 rounded-2xl lg:col-span-5" />
      </div>
    </div>
  );
}

/** Said at a card's right where some of what it counts is withheld. */
export function Withheld({ count }: { count: number }) {
  return count > 0 ? <span>{number(count)} withheld</span> : null;
}

/* --------------------------------------------------------------- the figures */

/** A figure as one of the cards on top. */
export function tile(b: Board, key: string, icon: LucideIcon): Metric<string> | null {
  const f = figureOf(b, key);
  if (!f) return null;
  const compared = b.filters.compare ? changeWords(f, b.data) : null;
  return {
    key,
    name: f.title,
    count: known(f) ?? 0,
    text: f.suppressed ? shownValue(null, true, f.unit, b.data.threshold) : undefined,
    hint: compared ?? b.data.period.label,
    icon,
    trend: line(f, b.moments).slice(-14),
  };
}

export type Part = Pick<Layer, "key" | "name" | "slot" | "values">;

/** What is left of one line when the others are taken off it. */
export function less(whole: number[], ...taken: number[][]): number[] {
  return whole.map((n, i) => Math.max(0, n - taken.reduce((m, t) => m + t[i], 0)));
}

/** To the period a stretch of days was cut from. */
export function Back({ board: b }: { board: Board }) {
  if (b.filters.period !== "custom") return null;
  return (
    <button
      type="button"
      onClick={b.back}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border border-border px-2.5 font-semibold text-accent-text",
        PRESS,
      )}
    >
      <Undo2 className="size-3.5" aria-hidden="true" />
      {b.backTo}
    </button>
  );
}

/** The figure pressed on top, over the period. */
export function OverTime({
  board: b,
  figure: f,
  layers,
  at,
  more,
}: {
  board: Board;
  figure: Figure;
  /** The parts it is made of, from the baseline up. */
  layers: Part[];
  at: At;
  /** Before the choice of shape, at the card's right. */
  more?: React.ReactNode;
}) {
  const { me } = useAuth();
  const router = useRouter();
  const [shape, setShape] = React.useState<"area" | "columns">("area");
  const totals = b.moments.map((_, i) => layers.reduce((n, l) => n + l.values[i], 0));
  const most = Math.max(0, ...totals);
  const peak = b.moments[totals.indexOf(most)];
  const grain = b.data.grain ?? "day";
  /** The records behind one moment, where their list can be asked for its days. */
  const records = (key: string) => {
    const { start, end } = stretch(key, key, b.data);
    const to = drillTarget(f.key, {
      kind: f.kind,
      period: { start_date: start, end_date: end },
    });
    return to && to.href.includes("from=") && canSee(me, to.nav) ? to.href : null;
  };
  const opens = b.moments.length > 0 && records(b.moments[0].key) !== null;
  return (
    <ChartPanel
      icon={ChartSpline}
      title={`${f.title} over time`}
      answer={
        most > 0
          ? {
              value: number(most),
              words: `at the peak, ${grain === "week" ? "week of " : ""}${peak.short}`,
            }
          : undefined
      }
      aside={
        <>
          <Back board={b} />
          <Withheld count={f.series.filter((p) => p.suppressed).length} />
          {more}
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
      {...at}
    >
      <StackedArea
        moments={b.moments}
        shape={shape}
        name={`${f.title} by ${grain}`}
        empty={
          f.suppressed
            ? "Too few to show."
            : known(f)
              ? "Too few days to draw."
              : `None in ${b.data.period.label}.`
        }
        layers={layers}
        onPick={opens ? (key) => router.push(records(key)!) : undefined}
        onRange={
          b.moments.length > 2
            ? (from, to) => {
                const { start, end } = stretch(from, to, b.data);
                b.zoom(start, end);
              }
            : undefined
        }
      />
    </ChartPanel>
  );
}

/** A figure as a value against its target. */
export function bullet(b: Board, f: Figure): Bullet {
  return {
    key: f.key,
    name: f.title,
    value: known(f),
    text:
      f.value === null && !f.suppressed
        ? "None yet"
        : shownValue(f.value, f.suppressed, f.unit, b.data.threshold),
    target: f.target,
    aim:
      f.target === null
        ? undefined
        : `${f.higher_is_better ? "min" : "max"} ${formatValue(f.target, f.unit)}`,
    standing: standing(f.status),
    most: f.unit === "percent" ? 100 : undefined,
    href: b.drill.figure(f.key),
  };
}

const ROOM = 5;

/** How many of the targets are met, and each of them, the worst first. */
export function targets(b: Board, figures: Figure[]): Draw | null {
  const aimed = figures.filter((f) => f.target !== null);
  const judged = aimed.filter((f) => f.status !== null).sort(byStanding);
  if (judged.length === 0) return null;
  const met = judged.filter((f) => f.status === "green").length;
  const waiting = aimed.length - judged.length;
  return function Targets(at) {
    return (
      <ChartPanel
        key="targets"
        icon={Gauge}
        title="Against the targets"
        answer={{ value: `${met} of ${judged.length}`, words: "on target" }}
        aside={waiting > 0 && <span>{waiting} with nothing to count yet</span>}
        {...at}
      >
        <Dial
          className="mx-auto mb-4 max-w-52"
          parts={[{ key: "met", share: met / judged.length, color: slotColor(1) }]}
          value={percent(met, judged.length)}
        />
        <Bullets
          rows={judged.slice(0, ROOM).map((f) => bullet(b, f))}
          name="Figures against their targets"
          empty=""
        />
      </ChartPanel>
    );
  };
}

/** The parts of a figure against its one target, the furthest from it first. */
export function partBullets(b: Board, f: Figure | undefined, dim: string): Bullet[] {
  if (!f) return [];
  return parts(f)
    .rows.map((r) => {
      const value = partOf(f, r.key)?.value ?? null;
      return {
        key: r.key,
        name: r.name,
        value,
        text: shownValue(value, false, f.unit, b.data.threshold),
        target: f.target,
        standing: standing(statusOf(f, value)),
        most: f.unit === "percent" ? 100 : undefined,
        href: b.drill.part(f.key, dim, r.key),
      };
    })
    .sort((x, y) =>
      f.higher_is_better
        ? (x.value ?? 0) - (y.value ?? 0)
        : (y.value ?? 0) - (x.value ?? 0),
    );
}

/* -------------------------------------------------------------- every figure */

/** Every figure of the tab, one topic at a time, each the way to its own page. */
export function EveryFigure({ board: b, at }: { board: Board; at: At }) {
  const own = b.data.metrics.filter((m) => m.section === b.section);
  const topics = [...new Set(own.map((m) => m.group))];
  const [asked, setAsked] = React.useState(topics[0]);
  const topic = topics.includes(asked) ? asked : topics[0];
  // Find a figure, or only those off target (2026-11-30), in the address. Either
  // looks through every topic.
  const [find, setFind] = useFilterParam("find");
  const [show, setShow] = useFilterParam("show");
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const narrowed = words.length > 0 || show !== "";
  const listed = own
    .filter((f) => narrowed || f.group === topic)
    .filter((f) => {
      if (show === "off_target" && f.status !== "amber" && f.status !== "red") return false;
      if (show === "red" && f.status !== "red") return false;
      if (show === "targeted" && f.target === null) return false;
      const said = `${f.title} ${f.definition ?? ""} ${f.group}`.toLowerCase();
      return words.every((w) => said.includes(w));
    });
  return (
    <ChartPanel
      icon={LayoutGrid}
      title="Every figure"
      aside={
        topics.length > 1 && (
          <div role="group" aria-label="Topic" className="flex flex-wrap gap-1.5">
            {topics.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={!narrowed && t === topic}
                onClick={() => {
                  setAsked(t);
                  setFind("");
                  setShow("");
                }}
                className={cn(
                  "h-7 cursor-pointer rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none",
                  !narrowed && t === topic
                    ? "border-accent-border bg-accent-subtle text-accent-text"
                    : "border-border text-text-muted hover:text-text",
                )}
              >
                {t}
              </button>
            ))}
          </div>
        )
      }
      {...at}
    >
      <FilterBar>
        <SearchBox
          label="Find a figure"
          value={find}
          placeholder="Overdue, consent, erasure…"
          onSubmit={setFind}
        />
        <FilterSelect
          label="Show"
          value={show}
          onChange={setShow}
          allLabel="Every figure"
          options={[
            { value: "off_target", label: "Off target or near it" },
            { value: "red", label: "Off target" },
            { value: "targeted", label: "With a target" },
          ]}
        />
      </FilterBar>
      {listed.length === 0 && <NoData>No figure matches.</NoData>}
      <ul className={FIGURE_GRID}>
        {listed.map((f) => {
          const row = bullet(b, f);
          const compared = b.filters.compare ? changeWords(f, b.data) : null;
          return (
            <li key={f.key}>
              <FigureLink
                href={row.href!}
                name={f.title}
                value={row.text}
                note={row.aim ? `target ${row.aim}` : compared}
                none={f.value === null && !f.suppressed}
              />
            </li>
          );
        })}
      </ul>
    </ChartPanel>
  );
}

/** A slot for each in turn: the first three have their own, the rest share. */
export const slotAt = (i: number): Slot => Math.min(4, i + 1) as Slot;
