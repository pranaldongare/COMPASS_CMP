/**
 * Everything the audit dashboard draws, for one set of filters, in one answer.
 *
 * The trail's own endpoints count it: `/audit/summary` for the whole, once more
 * for each role (which gives who against what, and who by the day), and once for
 * the period before. The hour of the day and the people behind the entries are
 * not counted by the server, so those come from the entries themselves, the
 * latest thousand at most; `partial` says when that is not all of them.
 *
 * One query rather than one a chart, so a press changes every chart at once and
 * no two of them ever answer different questions.
 */
"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getAuditReport } from "@/features/analytics";
import { getAuditSummary, listAudit } from "@/features/audit/api";
import {
  AUDIT_ROLES,
  type AuditFilterState,
  toApiParams,
} from "@/features/audit/components/audit-filters";
import { daysBetween, indianTime, shiftDay } from "@/features/audit/days";
import { todayLocal } from "@/lib/dates";
import type { ApiError } from "@/lib/errors";
import { keys } from "@/lib/query";
import type { AuditEntry, AuditSummary } from "@/types";

/** The reports worth a look (features/analytics), in the order they are drawn. */
export const REVIEWS = [
  { key: "privileged", name: "Privileged actions" },
  { key: "security", name: "Security events" },
  { key: "data_access", name: "Personal data opened" },
  { key: "integrity", name: "Trail checks and exports" },
  { key: "configuration", name: "Settings changed" },
  { key: "regulatory", name: "Regulatory evidence" },
];

const PAGES = 5;
const PAGE = 200;

export interface AuditPicture {
  /** What was asked, so that what is picked is drawn with its own numbers. */
  filters: AuditFilterState;
  summary: AuditSummary;
  /** Each role that can be asked for, by itself. */
  roles: Record<string, AuditSummary | undefined>;
  /** Without the role asked for, so the others can still be seen and pressed. */
  everyRole: AuditSummary["by_actor_role"];
  /** Without the area asked for. */
  everyArea: AuditSummary["by_group"];
  /** Without the event asked for. */
  everyEvent: AuditSummary["by_event"];
  /** The sign-in events, for the same people and days. */
  signIns: AuditSummary["by_event"];
  /** As many days as were asked for, before them; null where no first day was. */
  before: { total: number; days: number } | null;
  /** The latest first. */
  entries: AuditEntry[];
  /** There are more than were read. */
  partial: boolean;
  /** Null where the question is narrower than a report can be asked. */
  reviews: { key: string; name: string; count: number }[] | null;
}

async function latest(params: Record<string, string>) {
  const entries: AuditEntry[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < PAGES; i += 1) {
    const page = await listAudit({ ...params, limit: PAGE, cursor });
    entries.push(...page.items);
    cursor = page.next_cursor ?? undefined;
    if (!cursor) break;
  }
  return { entries, partial: Boolean(cursor) };
}

async function review(filters: AuditFilterState, first: string | undefined) {
  const { from, to, actor_role, ...narrower } = filters;
  if (Object.values(narrower).some(Boolean)) return null;
  const end = to || todayLocal();
  // The server's periods are a year at most.
  const year = shiftDay(end, -364);
  const since = from || first || end;
  const answers = await Promise.all(
    REVIEWS.map(({ key, name }) =>
      getAuditReport(key, {
        period: "custom",
        start: since < year ? year : since,
        end,
        limit: 1,
        role: actor_role || undefined,
      }).then(
        (r) => ({ key, name, count: r.total }),
        // Counts this person may not read are left out: the rest still stands.
        () => null,
      ),
    ),
  );
  return answers.filter((r) => r !== null);
}

async function auditPicture(filters: AuditFilterState): Promise<AuditPicture> {
  const count = (f: AuditFilterState) => getAuditSummary({ ...toApiParams(f), days: 365 });
  const { actor_role, event_group, event_type, from } = filters;
  const until = filters.to || todayLocal();
  const days = from ? daysBetween(from, until) : 0;

  const [summary, noRole, noArea, noEvent, auth, before, read] = await Promise.all([
    count(filters),
    actor_role ? count({ ...filters, actor_role: "" }) : null,
    event_group || event_type
      ? count({ ...filters, event_group: "", event_type: "" })
      : null,
    event_type ? count({ ...filters, event_type: "" }) : null,
    count({ ...filters, event_group: "auth", event_type: "" }),
    from
      ? count({ ...filters, from: shiftDay(from, -days), to: shiftDay(from, -1) })
      : null,
    latest(toApiParams(filters)),
  ]);

  const present = summary.by_actor_role
    .map((r) => r.key)
    .filter((r) => AUDIT_ROLES.includes(r));
  const first = summary.first_at ? indianTime(summary.first_at).day : undefined;
  const [byRole, reviews] = await Promise.all([
    Promise.all(
      present.map(async (role) => [
        role,
        actor_role ? summary : await count({ ...filters, actor_role: role }),
      ]),
    ),
    review(filters, first),
  ]);

  return {
    filters,
    summary,
    roles: Object.fromEntries(byRole),
    everyRole: (noRole ?? summary).by_actor_role,
    everyArea: (noArea ?? summary).by_group,
    everyEvent: (noEvent ?? summary).by_event,
    signIns: auth.by_event,
    before: before && { total: before.total, days },
    ...read,
    reviews,
  };
}

export function useAuditPicture(filters: AuditFilterState, enabled = true) {
  return useQuery<AuditPicture, ApiError>({
    queryKey: keys.audit.summary({ ...filters, picture: true }),
    queryFn: () => auditPicture(filters),
    // The charts stay in place while a new question is counted, not blank.
    placeholderData: keepPreviousData,
    // Some thirty small reads: not again for every glance away from the tab.
    refetchOnWindowFocus: false,
    enabled,
  });
}
