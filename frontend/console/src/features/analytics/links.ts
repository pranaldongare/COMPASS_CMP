/**
 * Where a figure leads: its own page, with the filters it was read under, and
 * the register whose records it counts.
 */
import type { AnalyticsFilters } from "@/features/analytics/components/toolbar";
import type { NavKey } from "@/lib/permissions";

/** A figure's page, carrying the period, office and comparison, and the tab
 *  it was opened from so "Back" returns there. */
export function figureHref(
  key: string,
  filters: Pick<AnalyticsFilters, "period" | "start" | "end" | "office" | "compare">,
  from: string,
  /** Open it broken down this way. */
  dim?: string,
): string {
  const q = new URLSearchParams();
  if (filters.period) q.set("period", filters.period);
  if (filters.period === "custom") {
    if (filters.start) q.set("start", filters.start);
    if (filters.end) q.set("end", filters.end);
  }
  if (filters.office) q.set("office", filters.office);
  if (!filters.compare) q.set("compare", "off");
  if (dim) q.set("dim", dim);
  q.set("from", from);
  return `/analytics/figure/${encodeURIComponent(key)}?${q.toString()}`;
}

/** The overview a figure's page returns to, with the same filters. */
export function overviewHref(params: URLSearchParams): string {
  const q = new URLSearchParams();
  for (const k of ["period", "start", "end", "office", "compare"]) {
    const v = params.get(k);
    if (v) q.set(k, v);
  }
  const tab = params.get("from");
  if (tab) q.set("tab", tab);
  const s = q.toString();
  return s ? `/analytics?${s}` : "/analytics";
}

const REGISTER: Array<[prefix: string, nav: NavKey, label: string]> = [
  ["rights.", "requests", "Rights requests"],
  ["erasure.", "requests", "Rights requests"],
  ["holders.", "requests", "Rights requests"],
  ["breach.", "breaches", "Breaches"],
  ["delivery.", "breaches", "Breaches"],
  ["consent.", "consents", "Consents"],
  ["funnel.links_opened", "links", "Consent links"],
  ["funnel.", "consents", "Consents"],
  ["projects.", "projects", "Projects"],
  ["hr.", "hr-activities", "HR activities"],
  ["retention.", "retention", "Retention"],
  ["mine.projects", "projects", "Projects"],
  ["mine.links", "links", "Consent links"],
  ["mine.sites", "sites", "Collection sites"],
  ["mine.tickets", "tickets", "My tasks"],
  ["mine.", "consents", "Consents"],
  ["quality.processors", "processors", "Processors"],
  ["health.", "audit", "Audit trail"],
];

/** The register behind a figure - the page holding the records it counts -
 *  or null. Offered only to a role the server gave that page. */
export function registerFor(key: string): { nav: NavKey; label: string } | null {
  const hit = REGISTER.find(([prefix]) => key.startsWith(prefix));
  return hit ? { nav: hit[1], label: hit[2] } : null;
}

/** The dates a figure was counted over, as the registers take them. */
export interface DrillPeriod {
  start_date: string;
  end_date: string;
}

/**
 * Where a click on a figure - or on one part of it - leads (2026-11-30): the
 * register filtered to what was counted, for the same dates. A part is one
 * row of a breakdown (`dim`, its `key`). Null where the register has no way
 * to show that part, or the figure has no register; the caller then opens
 * the figure's own page. Snapshots ("as things stand") carry no dates.
 */
export function drillTarget(
  key: string,
  opts: {
    kind?: string;
    period?: DrillPeriod | null;
    dim?: string;
    part?: string | null;
  } = {},
): { nav: NavKey; href: string } | null {
  const { kind, period, dim, part } = opts;
  if (part === "_other") return null;
  const q = new URLSearchParams();
  const dated = period && kind !== "snapshot" && kind !== "live";
  const dates = (from = "from", to = "to") => {
    if (dated) {
      q.set(from, period!.start_date);
      q.set(to, period!.end_date);
    }
  };
  const out = (nav: NavKey, path: string) => {
    const s = q.toString();
    return { nav, href: s ? `${path}?${s}` : path };
  };
  // A part only narrows where the register has that filter.
  const by = (dims: Record<string, string>) => {
    if (!dim || part === undefined) return true;
    const param = dims[dim];
    if (!param || part === null) return false;
    q.set(param, part);
    return true;
  };

  if (
    key.startsWith("rights.") ||
    key.startsWith("erasure.") ||
    key.startsWith("holders.")
  ) {
    if (key === "rights.overdue" || key === "holders.overdue") q.set("overdue", "1");
    if (/^rights\.(closed|closed_on_time|on_time_rate|median_days_to_close)$/.test(key))
      q.set("date", "closed");
    dates();
    return by({ type: "type", status: "status" }) ? out("requests", "/requests") : null;
  }
  if (key.startsWith("breach.") || key.startsWith("delivery.")) {
    // The register opens on the open ones; a period's count is of every status.
    q.set("status", key === "breach.open" ? "open" : "all");
    dates();
    return by({}) ? out("breaches", "/breaches") : null;
  }
  if (key === "funnel.links_opened") return by({}) ? out("links", "/links") : null;
  if (key.startsWith("consent.") || key.startsWith("funnel.")) {
    if (key === "consent.withdrawn" || key === "consent.withdrawal_rate")
      q.set("status", "withdrawn");
    if (key === "consent.partial") q.set("status", "partial");
    if (key === "funnel.declined") q.set("status", "declined");
    if (key !== "consent.active" && key !== "consent.expiring_90d") dates();
    return by({}) ? out("consents", "/consents") : null;
  }
  if (key.startsWith("projects.")) {
    return by({ status: "status" }) ? out("projects", "/projects") : null;
  }
  if (key.startsWith("retention.")) {
    if (key === "retention.reviews_closed" || key === "retention.closed_on_time")
      q.set("status", "closed");
    return by({ kind: "kind" }) ? out("retention", "/retention") : null;
  }
  if (key.startsWith("hr.")) return by({}) ? out("hr-activities", "/hr-activities") : null;
  if (key.startsWith("mine.projects"))
    return by({ status: "status", project: "q" }) ? out("projects", "/projects") : null;
  if (key.startsWith("mine.links")) return by({}) ? out("links", "/links") : null;
  if (key.startsWith("mine.sites")) return by({}) ? out("sites", "/sites") : null;
  if (key.startsWith("mine.tickets")) return by({}) ? out("tickets", "/tickets") : null;
  if (key.startsWith("mine.")) {
    if (key === "mine.consents_withdrawn") q.set("status", "withdrawn");
    dates();
    return by({}) ? out("consents", "/consents") : null;
  }
  if (key.startsWith("quality.processors"))
    return by({}) ? out("processors", "/processors") : null;
  if (key.startsWith("health.")) {
    dates();
    return by({}) ? out("audit", "/audit") : null;
  }
  return null;
}
