/**
 * One figure, in full: what a tile opens. Its value beside the period before and
 * its target; its course, by day, week or month; and the parts it is made of, one
 * way at a time. The period and office it was opened with are in the address, so
 * the page can be shared as it is, and the way back is the tab it came from.
 *
 * Only the catalogue's figures, for the roles the catalogue gives them to: the
 * server refuses any other, and the page says so.
 */
"use client";

import {
  ArrowLeft,
  ChartPie,
  ChartSpline,
  Crosshair,
  Download,
  Hash,
  History,
  SquareDivide,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import {
  Bullets,
  ChartChoice,
  ChartPanel,
  FactTile,
  number,
  percent,
  RateLine,
  Treemap,
} from "@/components/charts";
import { useFilterParam } from "@/components/data-display/resource-list";
import { PageHeader } from "@/components/layout/app-shell";
import { sectionsFor } from "@/components/layout/nav";
import { Alert, Skeleton } from "@/components/ui/primitives";
import {
  type At,
  Back,
  type Board,
  dimsOf,
  type Draw,
  less,
  OverTime,
  type Part,
  partBullets,
  Rows,
  slotAt,
  useBoard,
  useSplit,
  Withheld,
} from "@/features/analytics/components/boards/board";
import { PartsRing } from "@/features/analytics/components/boards/scorecard-board";
import { MakeReport } from "@/features/analytics/components/make-report";
import {
  AnalyticsToolbar,
  DEFAULT_PERIOD,
  periodParams,
  useAnalyticsFilters,
} from "@/features/analytics/components/toolbar";
import { formatChange, formatValue, RAG, shownValue } from "@/features/analytics/format";
import { overviewHref, registerFor } from "@/features/analytics/links";
import {
  beforeWords,
  changeWords,
  known,
  line,
  parts,
} from "@/features/analytics/measures";
import { useCatalogue, useFigures } from "@/features/analytics/queries";
import { saveBlob } from "@/lib/format";
import { canSee } from "@/lib/permissions";
import { useAuth } from "@/providers";
import type { Catalogue, Figure, MetricInfo } from "@/types";

/** The report a tab makes, for "Make this a report" here. */
const REPORT_OF: Record<string, string> = {
  management: "management_scorecard",
  analytics: "analytics_summary",
  mine: "my_analytics",
  health: "health",
  quality: "data_quality",
};

/** A period longer than this has too many days to draw one by one. */
const MOST_DAYS = 92;
/** A ring has room for this many parts by name; more are tiles. */
const RING = 6;

type Grain = "day" | "week" | "month";

export default function FigurePage() {
  return (
    <React.Suspense fallback={<Skeleton className="h-96" />}>
      <FigurePageView />
    </React.Suspense>
  );
}

function FigurePageView() {
  const { key } = useParams<{ key: string }>();
  const metricKey = decodeURIComponent(key);
  const catalogue = useCatalogue();
  const info = catalogue.data?.metrics.find((m) => m.key === metricKey);

  if (catalogue.isLoading) return <Skeleton className="h-96" />;
  if (catalogue.isError)
    return (
      <Alert tone="danger" title="Could not open Analytics">
        {catalogue.error.userMessage()}
      </Alert>
    );
  if (!info)
    return (
      <>
        <PageHeader title="Figure" />
        <Alert tone="info" title="This figure is not one your role reads">
          <Link href="/analytics" className="underline">
            Back to Analytics
          </Link>
        </Alert>
      </>
    );
  return <FigureDetail catalogue={catalogue.data!} info={info} />;
}

function FigureDetail({ catalogue, info }: { catalogue: Catalogue; info: MetricInfo }) {
  const { me } = useAuth();
  const search = useSearchParams();
  const [filters, set] = useAnalyticsFilters();
  const period = periodParams(filters);
  const office = catalogue.may_choose_office ? filters.office || undefined : undefined;
  const base = { ...(period ?? { period: DEFAULT_PERIOD }), office };
  const [grain, setGrain] = React.useState<Grain | undefined>(undefined);
  const keys = [info.key, info.numerator, info.denominator].filter((k) => k !== null);
  // How things stand now has no line, no period and none before it.
  const standing = info.kind === "snapshot" || info.kind === "live";

  const main = useFigures(
    { ...base, keys, compare: filters.compare, grain },
    period !== null,
  );
  const board = useBoard({
    section: info.section,
    catalogue,
    filters,
    set,
    base,
    data: main.data,
  });

  const register = registerFor(info.key);
  // The register's page as the sidebar has it - only for a role given it.
  const registerPage =
    register && canSee(me, register.nav)
      ? sectionsFor(me)
          .flatMap((s) => s.items)
          .find((i) => i.key === register.nav)
      : undefined;
  const reportKind = REPORT_OF[info.section];
  const canReport = (me?.writes ?? []).includes("report") && reportKind && period;

  return (
    <>
      <PageHeader
        title={info.title}
        breadcrumb={
          <Link href={overviewHref(new URLSearchParams(search.toString()))}>
            <ArrowLeft aria-hidden="true" />
            Analytics
          </Link>
        }
      />
      <p className="sr-only">{info.definition}</p>
      <AnalyticsToolbar
        catalogue={catalogue}
        filters={filters}
        set={set}
        showCompare={!standing}
        showPeriod={!standing}
        more={
          registerPage && (
            // A plain element: the bar keeps it on the row, not among the filters.
            <span>
              <Link
                href={board?.drill.register(info.key) ?? registerPage.href}
                className="inline-flex h-9 items-center rounded-full border border-border bg-surface px-4 text-sm font-semibold text-accent-text hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none"
              >
                Open {register!.label.toLowerCase()}
              </Link>
            </span>
          )
        }
        action={
          canReport && (
            <MakeReport
              catalogue={catalogue}
              kind={reportKind}
              params={{
                ...(info.section === "quality" ? {} : period),
                ...(office ? { office: office as "rnd" | "hr" } : {}),
              }}
            />
          )
        }
      />
      {period === null ? null : main.isError ? (
        <Alert tone="danger" title="Could not count this figure">
          {main.error.userMessage()}
        </Alert>
      ) : !board ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : (
        <Picture
          board={board}
          info={info}
          standing={standing}
          grain={(board.data.grain as Grain | null) ?? "day"}
          onGrain={setGrain}
        />
      )}
    </>
  );
}

function Picture({
  board: b,
  info,
  standing,
  grain,
  onGrain,
}: {
  board: Board;
  info: MetricInfo;
  standing: boolean;
  grain: Grain;
  onGrain: (grain: Grain) => void;
}) {
  const get = (key: string | null) => b.data.metrics.find((m) => m.key === key);
  const fig = get(info.key);
  if (!fig) return null;
  const [num, den] = [get(info.numerator), get(info.denominator)];
  const dims = dimsOf(b, fig);
  const time: Draw | null = standing
    ? null
    : (at) => (
        <Course
          key="course"
          board={b}
          fig={fig}
          num={num}
          den={den}
          grain={grain}
          onGrain={onGrain}
          at={at}
        />
      );
  const split: Draw | null =
    dims.length === 0
      ? null
      : (at) => <Split key="split" board={b} fig={fig} dims={dims} at={at} />;
  return (
    <div className="space-y-3">
      <Facts board={b} fig={fig} num={num} den={den} />
      <Rows rows={[[time, split]]} />
    </div>
  );
}

/** The value, what it is a share of, the period before, and the target. */
function Facts({
  board: b,
  fig: f,
  num,
  den,
}: {
  board: Board;
  fig: Figure;
  num?: Figure;
  den?: Figure;
}) {
  const say = (x: Figure) => shownValue(x.value, x.suppressed, x.unit, b.data.threshold);
  const { previous } = b.data;
  const tiles = [
    {
      name: f.title,
      value: f.value === null && !f.suppressed ? "None yet" : say(f),
      hint: f.suppressed
        ? `Fewer than ${b.data.threshold} people`
        : ((b.filters.compare ? changeWords(f, b.data) : null) ??
          (f.kind === "snapshot" || f.kind === "live" ? "Now" : b.data.period.label)),
      icon: Hash,
    },
    num &&
      den && {
        name: num.title,
        value: say(num),
        hint: `of ${say(den)} ${den.title.toLowerCase()}`,
        icon: SquareDivide,
      },
    b.filters.compare &&
      previous &&
      f.previous !== null && {
        name: "The period before",
        value: shownValue(f.previous, f.previous_suppressed, f.unit, b.data.threshold),
        hint: beforeWords(previous),
        icon: History,
      },
    f.target !== null && {
      name: "Target",
      value: `${f.higher_is_better ? "min" : "max"} ${formatValue(f.target, f.unit)}`,
      hint: f.status ? RAG[f.status]?.label : "Nothing to judge yet",
      icon: Crosshair,
    },
  ].filter((t) => t !== undefined && t !== false && t !== null);
  return (
    <div className="grid grid-cols-2 gap-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
      {tiles.map((t, i) => (
        <FactTile key={t.name} {...t} order={i} />
      ))}
    </div>
  );
}

/** Its course over the period: a count as an area, a share or a time as a line. */
function Course({
  board: b,
  fig: f,
  num,
  den,
  grain,
  onGrain,
  at,
}: {
  board: Board;
  fig: Figure;
  num?: Figure;
  den?: Figure;
  grain: Grain;
  onGrain: (grain: Grain) => void;
  at: At;
}) {
  const byKey = new Map(
    f.series.map((p) => [p.bucket?.slice(0, 10), p.suppressed ? null : p.value]),
  );
  const values = b.moments.map((m) => byKey.get(m.key) ?? null);
  const say = (n: number) => formatValue(n, f.unit);
  const days = Math.round(
    (Date.parse(b.data.period.end) - Date.parse(b.data.period.start)) / 86_400_000,
  );

  function download() {
    // Every cell as text; one that would start a formula is neutralised.
    const safe = (s: string) => (/^[=+\-@]/.test(s) ? `'${s}` : s);
    const quote = (s: string) => `"${safe(s).replace(/"/g, '""')}"`;
    const cell = (x: Figure, bucket: string) => {
      const p = x.series.find((s) => s.bucket?.slice(0, 10) === bucket);
      return p ? shownValue(p.value, p.suppressed, x.unit, b.data.threshold) : "";
    };
    const body = [
      ["When", ...(num ? [num.title] : []), ...(den ? [den.title] : []), f.title, "Change"],
      ...b.moments.map((m, i) => {
        const [now, was] = [values[i], i > 0 ? values[i - 1] : null];
        return [
          m.name,
          ...(num ? [cell(num, m.key)] : []),
          ...(den ? [cell(den, m.key)] : []),
          cell(f, m.key),
          now === null || was === null
            ? ""
            : formatChange(Math.round((now - was) * 10) / 10, f.unit),
        ];
      }),
    ]
      .map((row) => row.map(quote).join(","))
      .join("\r\n");
    saveBlob(new Blob([body], { type: "text/csv;charset=utf-8" }), `${f.key}.csv`);
  }

  const tools = (
    <>
      <ChartChoice
        label="Draw by"
        value={grain}
        onChange={onGrain}
        options={[
          ...(days > MOST_DAYS ? [] : [{ value: "day" as const, name: "Day" }]),
          { value: "week" as const, name: "Week" },
          { value: "month" as const, name: "Month" },
        ]}
      />
      <button
        type="button"
        onClick={download}
        aria-label="Download these numbers"
        title="Download these numbers"
        className="grid size-7 cursor-pointer place-items-center rounded-full border border-border text-accent-text hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none"
      >
        <Download className="size-3.5" aria-hidden="true" />
      </button>
    </>
  );

  if (f.unit === "count")
    return (
      <OverTime
        board={b}
        figure={f}
        layers={[{ key: f.key, name: f.title, slot: 3, values: line(f, b.moments) }]}
        at={at}
        more={tools}
      />
    );

  // Too few to draw as a line: what the share is of says more than one dot.
  const measured = values.filter((v) => v !== null).length;
  if (measured < 2 && num && den && known(den)) {
    const [some, all] = [line(num, b.moments), line(den, b.moments)];
    const layers: Part[] = [
      {
        key: num.key,
        name: num.title,
        slot: 1,
        values: some.map((n, i) => Math.min(n, all[i])),
      },
      {
        key: "rest",
        name: `Other ${den.title.toLowerCase()}`,
        slot: 2,
        values: less(all, some),
      },
    ];
    return <OverTime board={b} figure={den} layers={layers} at={at} more={tools} />;
  }
  return (
    <ChartPanel
      icon={ChartSpline}
      title={`${f.title} over time`}
      aside={
        <>
          <Back board={b} />
          {tools}
        </>
      }
      {...at}
    >
      <RateLine
        moments={b.moments}
        values={values}
        target={f.target}
        most={f.unit === "percent" ? 100 : undefined}
        say={say}
        name={`${f.title} by ${grain}`}
        empty={
          known(f) === null ? `None in ${b.data.period.label}.` : "Too few days to draw."
        }
      />
    </ChartPanel>
  );
}

/** The parts of it, one way at a time. */
function Split({
  board: b,
  fig: f,
  dims,
  at,
}: {
  board: Board;
  fig: Figure;
  dims: string[];
  at: At;
}) {
  const router = useRouter();
  // In the address, so a chart's part can open the figure broken down its way.
  const [asked, setAsked] = useFilterParam("dim", dims[0]);
  const dim = dims.includes(asked) ? asked : dims[0];
  const split = useSplit(b, [f.key], dim);
  const label = (d: string) => b.catalogue.dimensions.find((x) => x.key === d)?.label ?? d;
  const { rows, withheld } = parts(split.of(f.key));
  const whole = rows.reduce((n, r) => n + r.count, 0);
  const open = (part: string) => {
    const href = b.drill.register(f.key, dim, part);
    return href ? () => router.push(href) : undefined;
  };
  const counts = f.unit === "count";
  const bullets = counts ? [] : partBullets(b, split.of(f.key), dim);
  const off = bullets.filter((r) => r.standing === "missed").length;
  return (
    <ChartPanel
      icon={ChartPie}
      title={`By ${label(dim).toLowerCase()}`}
      answer={
        counts && whole > 0
          ? { value: percent(rows[0].count, whole), words: rows[0].name }
          : f.target !== null && bullets.length > 0
            ? {
                value: `${number(off)} of ${number(bullets.length)}`,
                words: "off target",
              }
            : undefined
      }
      aside={
        <>
          <Withheld count={withheld} />
          {dims.length > 1 && (
            <ChartChoice
              label="Parts by"
              value={dim}
              onChange={setAsked}
              options={dims.map((d) => ({ value: d, name: label(d) }))}
            />
          )}
        </>
      }
      {...at}
    >
      {!counts ? (
        <Bullets
          // Where a part has no list of its own, it leads nowhere from here.
          rows={bullets.map((r) => ({
            ...r,
            href: b.drill.register(f.key, dim, r.key) ?? undefined,
          }))}
          name={`${f.title} by ${label(dim).toLowerCase()}`}
          empty={split.loading ? "" : "None in this period."}
        />
      ) : rows.length > RING ? (
        <Treemap
          tiles={rows.map((r) => ({ ...r, onPick: open(r.key) }))}
          empty="None in this period."
        />
      ) : (
        <PartsRing
          rows={rows.map((r, i) => ({ ...r, slot: slotAt(i), onPick: open(r.key) }))}
          centre={f.title.toLowerCase()}
        />
      )}
    </ChartPanel>
  );
}
