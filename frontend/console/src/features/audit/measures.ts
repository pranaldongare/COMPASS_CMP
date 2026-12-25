/**
 * What the audit dashboard works out from its picture: a figure over time and by
 * whom or where, the hours of the week, the people behind it. No drawing here.
 *
 * Where every entry was read, they are counted one by one. Where they were not
 * (`partial`), the count of entries comes from the server's own days, and the
 * figures only the entries can give start on the first day read in full.
 */
import { hourName, type Moment, type Slot } from "@/components/charts";
import type { AuditFilterState } from "@/features/audit/components/audit-filters";
import { daysBetween, everyDay, indianTime, shiftDay } from "@/features/audit/days";
import type { AuditPicture } from "@/features/audit/picture";
import { todayLocal } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import type { AuditEntry } from "@/types";

/** What can be drawn over time. `event` is the most common one, inside an area. */
export type Measure = "entries" | "people" | "signins" | "event" | "records";
/** What it can be parted by. `kind` is the area; or, inside one, the event. */
export type Split = "role" | "kind";

export const SIGNED_IN = "auth.login_succeeded";

/** Sign-ins that did not go through, whatever stopped them. */
const REFUSED = [
  "auth.login_failed",
  "auth.login_locked_out",
  "auth.mfa_failed",
  "auth.otp_failed",
  "auth.sso_assertion_refused",
  "auth.sso_identity_conflict",
];

export const countOf = (counts: { key: string; count: number }[], key: string) =>
  counts.find((r) => r.key === key)?.count ?? 0;

/** The three kinds of actor a reviewer tells apart. The other staff, and what the
 *  platform did by itself, are one part of a chart, each still named beside it. */
const ROLES = ["dpo", "admin", "data_subject"];
const slotAmong = (named: string[], key: string | null): Slot =>
  key !== null && named.includes(key) ? ((named.indexOf(key) + 1) as Slot) : 4;
export const roleSlot = (role: string | null) => slotAmong(ROLES, role);

/** The one day asked for, if it is one. */
export function onlyDay(f: AuditFilterState): string | null {
  return f.from && f.from === (f.to || todayLocal()) ? f.from : null;
}

/** An event's area is its first word. */
const areaOf = (event: string) => event.split(".")[0];

export function signIns(p: AuditPicture) {
  const passed = countOf(p.signIns, SIGNED_IN);
  const refused = REFUSED.map((key) => ({ key, count: countOf(p.signIns, key) })).filter(
    (r) => r.count > 0,
  );
  const stopped = refused.reduce((n, r) => n + r.count, 0);
  return { passed, refused, stopped, tried: passed + stopped };
}

/** "23 Dec": the year is in the note. */
const shortDay = (day: string) => formatDate(day).split(" ").slice(0, 2).join(" ");

interface Timeline {
  by: "hour" | "day" | "week";
  moments: Moment[];
  /** Which moment something falls in; none outside them. */
  place: (day: string, hour: number) => number | undefined;
}

/** As many days as are drawn by the hour. */
const HOURLY = 3;

function byTheHour(days: string[]): Timeline {
  const now = indianTime(new Date());
  const moments = days.flatMap((day) => {
    // Today is drawn up to now: the hours to come are not empty ones.
    const hours = day === now.day ? Math.max(2, now.hour + 1) : 24;
    return Array.from({ length: hours }, (_, h) => ({ day, h }));
  });
  const step = [1, 2, 3, 4, 6, 12, 24].find((s) => moments.length / s <= 8) ?? 24;
  const at = new Map(moments.map(({ day, h }, i) => [`${day}T${h}`, i]));
  return {
    by: "hour",
    moments: moments.map(({ day, h }) => ({
      key: `${day}T${h}`,
      name: `${days.length > 1 ? `${shortDay(day)}, ` : ""}${hourName(h)} to ${hourName((h + 1) % 24)}`,
      short: days.length > 1 && h === 0 ? shortDay(day) : hourName(h),
      tick: h % step === 0,
    })),
    place: (day, hour) => at.get(`${day}T${hour}`),
  };
}

function timeline(p: AuditPicture, sampled: boolean): Timeline {
  const { from } = p.filters;
  const until = p.filters.to || todayLocal();
  if (from && daysBetween(from, until) <= HOURLY)
    return byTheHour(everyDay(from, until, 1));

  const oldest = p.entries.at(-1);
  // The oldest day read may be missing its morning.
  const days = sampled
    ? everyDay(oldest && shiftDay(indianTime(oldest.occurred_at).day, 1), until, 2)
    : from
      ? everyDay(from, until, 1)
      : everyDay(p.summary.by_day[0]?.day, until);
  const step = days.length > 62 ? 7 : 1;
  // Counted back from the last day, so it is the first week that is cut short.
  const short = days.length % step;
  const at = new Map(
    days.map((d, i) => [
      d,
      short ? Math.ceil((i - short + 1) / step) : Math.floor(i / step),
    ]),
  );
  return {
    by: step === 7 ? "week" : "day",
    moments: days
      .filter((_, i) => i === 0 || (i - short) % step === 0)
      .map((d) => ({
        key: d,
        name: step === 7 ? `Week of ${formatDate(d)}` : formatDate(d),
        short: shortDay(d),
      })),
    place: (d) => at.get(d),
  };
}

/** The part of a chart an area, or an event inside one, is drawn in: the largest
 *  three have their own. By the whole, so a filter never repaints them. */
function kindsNamed(p: AuditPicture): string[] {
  return (p.filters.event_group ? p.everyEvent : p.everyArea).slice(0, 3).map((r) => r.key);
}

export interface Series {
  by: Timeline["by"];
  moments: Moment[];
  /** From the baseline up; `key` is null for everything that has no own part. */
  layers: { key: string | null; slot: Slot; values: number[]; count?: number }[];
  totals: number[];
  /** Read from the latest entries only. */
  sampled: boolean;
}

/** People and records are counted once however often they come up, so they cannot
 *  be parted by something one of them can have two of. */
export function canSplit(measure: Measure, split: Split): boolean {
  if (measure === "records") return false;
  return measure !== "people" || split === "role";
}

export function series(p: AuditPicture, measure: Measure, split: Split): Series {
  // The server's own days, for want of every entry; it has no hours.
  const { from, to } = p.filters;
  const hourly = Boolean(from) && daysBetween(from, to || todayLocal()) <= HOURLY;
  const counted = p.partial && !hourly && measure === "entries" && split === "role";
  const sampled = p.partial && !counted;
  const { by, moments, place } = timeline(p, sampled);
  const distinct = measure === "people" || measure === "records";
  const parted = canSplit(measure, split);
  const named = split === "role" ? ROLES : kindsNamed(p);
  const values = ([1, 2, 3, 4] as const).map(() => moments.map(() => 0));
  const once = values.map(() => new Set<string>());

  if (counted) {
    const add = (
      slot: number,
      days: { day: string; count: number }[] | undefined,
      sign = 1,
    ) => {
      for (const d of days ?? []) {
        const i = place(d.day, 0);
        if (i !== undefined) values[slot][i] += sign * d.count;
      }
    };
    // The rest is the whole without the three that have their own part.
    add(3, p.summary.by_day);
    ROLES.forEach((role, i) => {
      add(i, p.roles[role]?.by_day);
      add(3, p.roles[role]?.by_day, -1);
    });
  } else {
    const top = p.summary.by_event[0]?.key;
    const seen = new Set<string>();
    for (const e of p.entries) {
      if (measure === "signins" && e.event_type !== SIGNED_IN) continue;
      if (measure === "event" && e.event_type !== top) continue;
      const { day: on, hour } = indianTime(e.occurred_at);
      const i = place(on, hour);
      if (i === undefined) continue;
      const kind = p.filters.event_group ? e.event_type : areaOf(e.event_type);
      const slot = parted ? slotAmong(named, split === "role" ? e.actor_role : kind) : 3;
      if (distinct) {
        const id =
          measure === "people" ? e.actor_uuid : `${e.entity_type}#${String(e.entity_id)}`;
        if (!id || seen.has(`${i} ${id}`)) continue;
        seen.add(`${i} ${id}`);
        once[slot - 1].add(id);
      }
      values[slot - 1][i] += 1;
    }
  }

  return {
    by,
    moments,
    layers: values
      .map((v, i) => ({
        key: parted ? (named[i] ?? null) : null,
        slot: (i + 1) as Slot,
        values: v,
        count: distinct ? once[i].size : undefined,
      }))
      .filter((l) => l.values.some((n) => n > 0)),
    totals: moments.map((_, i) => values.reduce((n, v) => n + v[i], 0)),
    sampled,
  };
}

export interface Actor {
  key: string;
  name: string;
  role: string | null;
  count: number;
}

/** The people behind the entries, the busiest first. */
export function people(entries: AuditEntry[]): Actor[] {
  const found = new Map<string, Actor>();
  for (const e of entries) {
    if (!e.actor_uuid || !e.actor_name) continue;
    const known = found.get(e.actor_uuid);
    if (known) known.count += 1;
    else
      found.set(e.actor_uuid, {
        key: e.actor_uuid,
        name: e.actor_name,
        role: e.actor_role,
        count: 1,
      });
  }
  return [...found.values()].sort((a, b) => b.count - a.count);
}

/** Seven days from Monday of 24 hours, and the dates each weekday was. */
export function week(entries: AuditEntry[]) {
  const hours = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  const dates = Array.from({ length: 7 }, () => new Set<string>());
  let late = 0;
  for (const e of entries) {
    const { day, weekday, hour } = indianTime(e.occurred_at);
    hours[weekday][hour] += 1;
    dates[weekday].add(day);
    if (hour < 8 || hour >= 20) late += 1;
  }
  return { hours, dates: dates.map((d) => [...d]), late };
}

/** How many different people, and different records, the entries are about. */
export function reach(entries: AuditEntry[]) {
  return {
    people: new Set(entries.map((e) => e.actor_uuid).filter(Boolean)).size,
    records: new Set(entries.map((e) => `${e.entity_type}#${e.entity_id}`)).size,
  };
}
