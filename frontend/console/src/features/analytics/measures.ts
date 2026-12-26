/**
 * What the figures endpoint answers, as the charts take it: a line with every
 * bucket in it, the parts of a figure, and how it stands against its target.
 */
import type { Moment, Standing } from "@/components/charts";
import { formatChange } from "@/features/analytics/format";
import { shiftDay } from "@/features/audit/days";
import { todayLocal } from "@/lib/dates";
import type { AnalyticsPeriod, Figure, FigurePart, Figures } from "@/types";

/** A line is this long at least, so that there is something to compare. */
const LEAST = 10;

/** The value, or null where it is withheld or there is nothing to count. */
export function known(f: Figure | undefined): number | null {
  return f && !f.suppressed ? f.value : null;
}

/** The parts that may be shown, most first as the server sends them, and how
 *  many are withheld. */
export function parts(f: Figure | undefined): {
  rows: { key: string; name: string; count: number }[];
  withheld: number;
} {
  const all = f?.breakdown ?? [];
  return {
    rows: all.flatMap((p) =>
      p.suppressed || p.value === null
        ? []
        : [{ key: p.key ?? p.label, name: p.label, count: p.value }],
    ),
    withheld: all.filter((p) => p.suppressed).length,
  };
}

/** One part's count beside another figure's: null where it is withheld, nought
 *  only where there is none. */
export function countOf(f: Figure | undefined, key: string): number | null {
  const part = partOf(f, key);
  return part?.suppressed ? null : (part?.value ?? 0);
}

export function partOf(f: Figure | undefined, key: string): FigurePart | undefined {
  return f?.breakdown.find((p) => (p.key ?? p.label) === key);
}

/** The bucket after this one. */
function after(bucket: string, grain: string): string {
  if (grain === "day") return shiftDay(bucket, 1);
  if (grain === "week") return shiftDay(bucket, 7);
  const [year, month] = bucket.split("-").map(Number);
  return month === 12
    ? `${year + 1}-01-01`
    : `${year}-${String(month + 1).padStart(2, "0")}-01`;
}

/** The bucket a day is in, as the server cuts them: weeks from Monday. */
function bucketOf(day: string, grain: string): string {
  if (grain === "month") return `${day.slice(0, 7)}-01`;
  if (grain === "day") return day;
  const weekday = (new Date(`${day}T12:00:00`).getDay() + 6) % 7;
  return shiftDay(day, -weekday);
}

/** The first and the last day two buckets go from and to, inside the period. */
export function stretch(from: string, to: string, data: Figures) {
  const end = shiftDay(after(to, data.grain ?? "day"), -1);
  const { start_date, end_date } = data.period;
  return {
    start: from < start_date ? start_date : from,
    end: end > end_date ? end_date : end,
  };
}

/**
 * Every bucket of the period up to today, those with nothing included: the
 * server sends only the ones that have any. A period that begins long before
 * the first of them begins shortly before it here, or the line is mostly flat.
 */
export function moments(data: Figures): Moment[] {
  const grain = data.grain ?? "day";
  const period: AnalyticsPeriod = data.period;
  const today = todayLocal();
  const last =
    period.end_date > today && period.start_date <= today ? today : period.end_date;
  const all: string[] = [];
  for (let b = bucketOf(period.start_date, grain); b <= last; b = after(b, grain))
    all.push(b);
  const seen = data.metrics.flatMap((m) =>
    m.series.filter((p) => p.bucket && p.value).map((p) => p.bucket!.slice(0, 10)),
  );
  const first = seen.length > 0 ? all.indexOf(seen.sort()[0]) : -1;
  const kept =
    first < 0 ? all : all.slice(Math.max(0, Math.min(first - 1, all.length - LEAST)));
  const years = new Set(kept.map((b) => b.slice(0, 4))).size > 1;
  return kept.map((b) => {
    const at = new Date(`${b}T12:00:00`);
    const say = (o: Intl.DateTimeFormatOptions) => at.toLocaleDateString("en-GB", o);
    if (grain === "month")
      return {
        key: b,
        name: say({ month: "long", year: "numeric" }),
        short: say({ month: "short", ...(years ? { year: "2-digit" } : {}) }),
      };
    const day = say({ day: "numeric", month: "short", year: "numeric" });
    return {
      key: b,
      name: grain === "week" ? `Week of ${day}` : day,
      short: say({ day: "numeric", month: "short" }),
    };
  });
}

/** A figure's own line over those moments. */
export function line(f: Figure | undefined, over: Moment[]): number[] {
  const at = new Map(
    (f?.series ?? []).map((p) => [
      p.bucket?.slice(0, 10),
      p.suppressed ? 0 : (p.value ?? 0),
    ]),
  );
  return over.map((m) => at.get(m.key) ?? 0);
}

export function standing(status: string | null): Standing {
  if (status === "green") return "met";
  if (status === "amber") return "near";
  return status === "red" ? "missed" : "none";
}

const WORST: Record<Standing, number> = { missed: 0, near: 1, met: 2, none: 3 };

/** The worst first: what a reader is looking for. */
export function byStanding(a: Figure, b: Figure): number {
  return WORST[standing(a.status)] - WORST[standing(b.status)];
}

/** The period before, said short: "Nov 2026", or "30 days before". */
export function beforeWords(previous: AnalyticsPeriod): string {
  const days =
    Math.round((Date.parse(previous.end) - Date.parse(previous.start)) / 86_400_000) || 1;
  if (/^\w+ \d{4}$/.test(previous.label)) return previous.label;
  if (/\d - \d/.test(previous.label))
    return days === 1 ? "the day before" : `${days} days before`;
  return previous.label;
}

/** What it is beside the period before, or nothing to say. */
export function changeWords(f: Figure, data: Figures): string | null {
  if (f.change === null || !data.previous || f.kind === "snapshot" || f.kind === "live")
    return null;
  return `${f.change === 0 ? "Same as" : `${formatChange(f.change, f.unit)} vs`} ${beforeWords(data.previous)}`;
}
