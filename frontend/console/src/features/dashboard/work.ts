/**
 * What is waiting for one person, as one list (2026-12-25).
 *
 * The server sends it in three shapes that overlap: queues of records, open
 * breaches, and counts that need attention. The same project came up in all of
 * them. Here each thing is one task: what it is about, what to do, by when, and
 * where. A count is a task only where no list behind it is already here.
 */
import type { BreachSummary, DashboardData } from "@/types";

export interface Task {
  id: string;
  /** Which kind of work: a key of `Kind`. */
  kind: string;
  name: string;
  /** A person: their initials lead the row. */
  person: boolean;
  /** What the register calls it. */
  code: string;
  todo: string;
  href: string | null;
  due: string | null;
  /** Whole days until it is due; null where nothing says. */
  days: number | null;
  late: boolean;
  /** Of a rights request: what is asked for. */
  asks: string | null;
  /** How many there are, for a task that is a count. */
  count: number | null;
}

export interface Kind {
  key: string;
  name: string;
  tasks: Task[];
  /** The query stopped at its limit: there are more than these. */
  more: boolean;
  /** The register that has all of them. */
  href: string | null;
}

/** Each queue by the name the server gives it: a short one here, and those that
 *  tell more than they ask for, which come last. */
const QUEUES: Record<string, { name: string; quiet?: true }> = {
  "Tickets past their date": { name: "Late tickets" },
  "Rights requests, soonest due first": { name: "Rights requests" },
  "Teams have written on their tickets": { name: "New replies" },
  "Retention floors passed - erasure due": { name: "Erasure due" },
  "Pending Approval": { name: "Projects to approve" },
  "New collectors awaiting your decision": { name: "New collectors" },
  "Drafts whose purposes are not activated": { name: "Purposes to activate", quiet: true },
  "Tickets addressed to you": { name: "Your tickets" },
  "Template versions in draft": { name: "Templates to approve" },
  "Activity links ending within a week": { name: "Links ending" },
  "Import exceptions": { name: "Import gaps" },
  "Approved projects ready to collect": { name: "Ready to collect" },
  "Sites awaiting a data source": { name: "Sites without a source" },
  "Processors with no collection set up": { name: "Collections to set up" },
  "Needs your action": { name: "Your projects" },
  "Waiting for DPO review": { name: "With the DPO", quiet: true },
  "Grievances about the DPO - yours to review": { name: "Grievances about the DPO" },
  "Lockouts (24h)": { name: "Lockouts today", quiet: true },
  "Suspended sources and processors": { name: "Suspended", quiet: true },
};

export const queueName = (name: string) => QUEUES[name]?.name ?? name;

/** A count that needs attention, and the queue that lists the same things. */
const LISTED: Record<string, string> = {
  requests_overdue: "Rights requests, soonest due first",
  requests_due_7d: "Rights requests, soonest due first",
  requests_unverified: "Rights requests, soonest due first",
  pending_approval: "Pending Approval",
  tickets_for_me: "Tickets addressed to you",
  tickets_overdue: "Tickets addressed to you",
  grievances_about_dpo: "Grievances about the DPO - yours to review",
  versions_in_draft: "Template versions in draft",
  links_expiring_7d: "Activity links ending within a week",
  sites_awaiting_source: "Sites awaiting a data source",
};
/** A count's short name, where its label is a sentence. */
const SHORT: Record<string, string> = {
  incident_reports_waiting: "Reported incidents",
  breach_tickets_returned: "Breach tickets",
  breach_tickets_overdue: "Late breach tickets",
  grievances_to_escalate: "Grievances to escalate",
  unapproved_languages: "Notice text",
  staff_invites_pending: "Invitations",
  flagged_assets: "Unmapped assets",
  requests_in_intake: "Shared intake",
  sources_without_owner: "Sources without an owner",
};
const OF_A_BREACH = new Set(["breach_duties_late", "breach_duties_outstanding"]);

const DAY = 86_400_000;
const daysTo = (at: string, now: number) => Math.ceil((Date.parse(at) - now) / DAY);

const text = (...values: unknown[]): string =>
  (values.find((v) => typeof v === "string" && v !== "") as string | undefined) ?? "";

type Item = Record<string, unknown>;

/** Where a row opens: the place the server gave it, or the record it is about. */
function opens(item: Item): string | null {
  if (typeof item.href === "string") return item.href;
  if (item.ticket) return `/tickets?ticket=${String(item.holder_uuid)}`;
  if (item.request_uuid) return `/requests/${String(item.request_uuid)}`;
  if (item.project_uuid) return `/projects/${String(item.project_uuid)}`;
  if (item.collection_uuid) return `/collections/${String(item.collection_uuid)}`;
  return null;
}

function toDo(item: Item): string {
  if (typeof item.declared_asset_count === "number") {
    const gap = item.declared_asset_count - Number(item.mapped_asset_count ?? 0);
    return `${gap} unaccounted for`;
  }
  if (typeof item.action === "string") return item.action;
  if (item.processor_uuid) return "Decide on this collector";
  return typeof item.status === "string" ? item.status : "";
}

function task(queue: string, item: Item, i: number, now: number): Task {
  const due = typeof item.due_at === "string" ? item.due_at : null;
  const person = text(item.subject_name, item.full_name);
  const code = text(
    item.reference,
    item.internal_project_name,
    item.source_collection_ref,
    item.source_code,
  );
  const project = text(item.project_name);
  // A site and a new collector are read with the project they belong to.
  const part = text(item.site_label, item.legal_name);
  const name = person || part || project || text(item.name) || code || "Record";
  const beside = part && project ? project : code;
  return {
    id: `${queue}-${opens(item) ?? ""}-${i}`,
    kind: queue,
    name,
    person: person !== "",
    code: beside === name ? "" : beside,
    todo: toDo(item),
    href: opens(item),
    due,
    days: due ? daysTo(due, now) : null,
    late: item.overdue === true,
    asks: typeof item.request_type === "string" ? item.request_type : null,
    count: null,
  };
}

/** An open breach, by the duty that runs out first. */
function breach(b: BreachSummary, now: number): Task {
  const left = b.obligations.filter((d) => d.state === "outstanding");
  const late = left.filter((d) => d.clock.overdue || d.clock.past_target);
  const due =
    left
      .flatMap((d) => d.due_at ?? d.clock.target_at ?? [])
      .sort()
      .at(0) ?? null;
  return {
    id: b.breach_uuid,
    kind: "breaches",
    name: b.title,
    person: false,
    code: b.reference,
    todo:
      b.obligations.length === 0
        ? "Decide if it is a breach"
        : late.length > 0
          ? `${late.length} of ${left.length} duties late`
          : left.length > 0
            ? `${left.length} ${left.length === 1 ? "duty" : "duties"} to do`
            : "Duties done",
    href: `/breaches/${b.breach_uuid}`,
    due,
    days: due ? daysTo(due, now) : null,
    late: late.length > 0,
    asks: null,
    count: null,
  };
}

/** Late first, then what is due this week, then what can be done any day, then
 *  what has time. Those that only tell something come after all of them. */
function rank(t: Task): number {
  if (QUEUES[t.kind]?.quiet) return 1e6;
  if (t.late) return -1e6 + (t.days ?? 0);
  if (t.days === null) return 7.5;
  return t.days;
}
export const byUrgency = (a: Task, b: Task) => rank(a) - rank(b);

export function workOf(data: DashboardData, now: number): Kind[] {
  const kinds: Kind[] = data.queues.map((q) => ({
    key: q.name,
    name: queueName(q.name),
    tasks: q.items.map((item, i) => task(q.name, item, i, now)),
    more: q.capped ?? false,
    href: q.href ?? null,
  }));
  kinds.unshift({
    key: "breaches",
    name: "Breaches",
    tasks: data.breaches.map((b) => breach(b, now)),
    more: false,
    href: "/breaches",
  });

  // "#q-..." is the queue itself; the others are read off the same records.
  const queueOf = (key: string, href: string) =>
    data.queues.find((q) =>
      href.startsWith("#q-") ? href === `#q-${q.slug}` : q.name === LISTED[key],
    );
  const listed = (key: string, href: string) => {
    if (OF_A_BREACH.has(key)) return data.breaches.length > 0;
    const queue = queueOf(key, href);
    // They are all here unless the query stopped at its limit.
    return queue !== undefined && queue.items.length > 0 && !queue.capped;
  };
  for (const row of data.attention) {
    if (listed(row.key, row.href)) continue;
    const href = row.href.startsWith("#")
      ? (queueOf(row.key, row.href)?.href ?? null)
      : row.href;
    kinds.push({
      key: row.key,
      name: SHORT[row.key] ?? row.label,
      more: false,
      href: null,
      tasks: [
        {
          id: row.key,
          kind: row.key,
          name: row.label,
          person: false,
          code: "",
          todo: "",
          href,
          due: null,
          days: null,
          late: row.severity === "critical",
          asks: null,
          count: row.count,
        },
      ],
    });
  }
  return kinds.filter((k) => k.tasks.length > 0);
}

/** How many things there are: a task that is a count stands for all of them. */
export const howMany = (tasks: Task[]) => tasks.reduce((n, t) => n + (t.count ?? 1), 0);

/* ------------------------------------------------------------ when it is due */

/** Each span of time, by the last day in it. */
const SPANS = [
  { key: "late", name: "Late", last: -1 },
  { key: "7", name: "In 7 days", last: 7 },
  { key: "30", name: "In 30 days", last: 30 },
  { key: "60", name: "In 60 days", last: 60 },
  { key: "later", name: "Later", last: Infinity },
];

export function spanOf(t: Task): string | null {
  if (t.late) return "late";
  if (t.days === null) return null;
  return SPANS.slice(1).find((s) => t.days! <= s.last)!.key;
}

export function spans(tasks: Task[]) {
  return SPANS.map((s) => ({
    key: s.key,
    name: s.name,
    count: tasks.filter((t) => spanOf(t) === s.key).length,
  }));
}

export function dueWords(t: Task): string {
  if (t.days === null) return t.late ? "Late" : "";
  if (t.late) {
    const over = Math.max(0, -t.days);
    return over === 0 ? "Late" : `${over} ${over === 1 ? "day" : "days"} late`;
  }
  if (t.days <= 0) return "Due today";
  return `${t.days} ${t.days === 1 ? "day" : "days"} left`;
}
