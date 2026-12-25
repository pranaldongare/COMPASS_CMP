/**
 * What the home page counts, from the reads the pages behind it make. Nothing is
 * asked for a second time and nothing is guessed: a month the feed does not hold
 * in full is not drawn.
 */
import type { Layer, Month } from "@/components/charts";
import { eventSentence } from "@/components/data-display/audit-detail";
import { type UpdateKind, updateKind } from "@/features/notifications/kind";
import type { AuditEntry, MyRequest } from "@/types";

const DAY = 86_400_000;
/** A year of months at most, and never so few that they are not a row. */
const MOST_MONTHS = 12;
const LEAST_MONTHS = 6;

const LONG = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const SHORT = new Intl.DateTimeFormat("en-GB", { month: "short" });

/* ---------------------------------------------------------------- by month */

const KINDS: { key: UpdateKind; name: string; slot: Layer["slot"] }[] = [
  { key: "consents", name: "Consents and notices", slot: 1 },
  { key: "requests", name: "Requests", slot: 2 },
  { key: "other", name: "Other", slot: 3 },
];

export interface Activity {
  months: Month[];
  layers: Layer[];
  totals: number[];
  total: number;
  /** The month with the most, where one stands out. */
  busiest?: string;
}

/** Her updates by month and kind, up to this one. */
export function activityByMonth(items: AuditEntry[], total: number, now: number): Activity {
  const index = (at: Date) => at.getFullYear() * 12 + at.getMonth();
  const last = index(new Date(now));
  const seen = items.map((e) => index(new Date(e.occurred_at)));
  let first = seen.length > 0 ? Math.min(...seen) : last;
  // The feed is cut at its length: its oldest month may be only half here.
  if (items.length < total) first = Math.min(last, first + 1);
  first = Math.max(last - MOST_MONTHS + 1, Math.min(first, last - LEAST_MONTHS + 1));
  // Months before what the feed holds would be drawn as empty, and are not known.
  if (items.length < total) first = Math.max(first, Math.min(last, Math.min(...seen) + 1));

  const months = Array.from({ length: last - first + 1 }, (_, i) => {
    const day = new Date(Math.floor((first + i) / 12), (first + i) % 12, 1);
    return { key: String(first + i), name: LONG.format(day), short: SHORT.format(day) };
  });
  const layers = KINDS.map(({ key, name, slot }) => ({
    key,
    name,
    slot,
    values: months.map(
      (m) =>
        items.filter(
          (e, i) => String(seen[i]) === m.key && updateKind(e.event_type) === key,
        ).length,
    ),
  })).filter((l) => l.values.some((n) => n > 0));
  const totals = months.map((_, i) => layers.reduce((n, l) => n + l.values[i], 0));
  const most = Math.max(0, ...totals);
  const top = totals.flatMap((n, i) => (n === most ? [i] : []));
  return {
    months,
    layers,
    totals,
    total: totals.reduce((n, v) => n + v, 0),
    busiest:
      top.length === 1 && totals.some((n) => n > 0 && n < most)
        ? months[top[0]].name.split(" ")[0]
        : undefined,
  };
}

/* ------------------------------------------------------------ time taken */

export type Pace = "met" | "running" | "late";

export interface Clocked {
  request: MyRequest;
  /** Days from when it was received to its answer, or to today. */
  days: number;
  /** Days there are for it. */
  allowed: number;
  pace: Pace;
}

const between = (from: string, to: number) =>
  Math.max(0, Math.round((to - new Date(from).getTime()) / DAY));

/** Each request against its deadline: what is still running first and the
 *  nearest deadline of those, then the latest answered. */
export function requestClocks(
  requests: MyRequest[],
  isOpen: (r: MyRequest) => boolean,
  now: number,
) {
  return requests
    .flatMap((request): Clocked[] => {
      const open = isOpen(request);
      const answered = request.responded_at ?? request.closed_at;
      // Closed with no answer date: there is nothing to measure.
      if (!open && !answered) return [];
      const end = open ? now : new Date(answered!).getTime();
      const allowed = between(request.received_at, new Date(request.due_at).getTime());
      const late = open ? request.clock.overdue : end > new Date(request.due_at).getTime();
      return [
        {
          request,
          // While it runs, the server's own count of the days left is the one shown.
          days: open
            ? Math.max(0, allowed - request.clock.days_remaining)
            : between(request.received_at, end),
          allowed,
          pace: late ? "late" : open ? "running" : "met",
        },
      ];
    })
    .sort((a, b) => {
      const running = Number(isOpen(b.request)) - Number(isOpen(a.request));
      if (running !== 0) return running;
      return isOpen(a.request)
        ? a.request.due_at.localeCompare(b.request.due_at)
        : b.request.received_at.localeCompare(a.request.received_at);
    });
}

/* ---------------------------------------------------------------- the feed */

export interface Happening {
  entry: AuditEntry;
  /** How many times in a row the same thing happened. */
  times: number;
}

/** The feed with the same thing told once, however often it happened in a row. */
export function happenings(items: AuditEntry[]): Happening[] {
  const same = (a: AuditEntry, b: AuditEntry) =>
    eventSentence(a) === eventSentence(b) && a.entity_label === b.entity_label;
  return items.reduce<Happening[]>((all, entry) => {
    const before = all[all.length - 1];
    if (before && same(before.entry, entry)) before.times += 1;
    else all.push({ entry, times: 1 });
    return all;
  }, []);
}
