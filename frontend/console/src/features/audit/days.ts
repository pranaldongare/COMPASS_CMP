/**
 * The trail's days and hours. A day is India's day, whatever the reader's own
 * clock says: it is how the server counts them, and how the filters ask.
 */
import { todayLocal } from "@/lib/dates";
import type { Timestamp } from "@/types";

const INDIA = 5.5 * 60 * 60 * 1000;

/** `day` as `YYYY-MM-DD`, `weekday` from Monday as nought, `hour` from midnight. */
export function indianTime(at: Timestamp | Date): {
  day: string;
  weekday: number;
  hour: number;
} {
  const there = new Date(new Date(at).getTime() + INDIA);
  return {
    day: there.toISOString().slice(0, 10),
    weekday: (there.getUTCDay() + 6) % 7,
    hour: there.getUTCHours(),
  };
}

/** The day `n` days from this one. */
export function shiftDay(day: string, n: number): string {
  const at = new Date(`${day}T12:00:00`);
  at.setDate(at.getDate() + n);
  return todayLocal(at);
}

/** How many days from one to the other, both counted. */
export function daysBetween(from: string, to: string): number {
  const noon = (day: string) => new Date(`${day}T12:00:00`).getTime();
  return Math.round((noon(to) - noon(from)) / 86_400_000) + 1;
}

/**
 * Every day up to `until`, those with nothing included: the server sends only
 * the days that have any, and three busy days side by side would read as the
 * whole month. From the first that has any, and `least` days at least, so there
 * is something to compare.
 */
export function everyDay(first: string | undefined, until: string, least = 7): string[] {
  const latest = shiftDay(until, 1 - least);
  const days: string[] = [];
  for (let d = first && first < latest ? first : latest; d <= until; d = shiftDay(d, 1))
    days.push(d);
  return days;
}
