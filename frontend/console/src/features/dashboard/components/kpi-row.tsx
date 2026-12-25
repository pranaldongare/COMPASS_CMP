/**
 * The four figures at the top of a dashboard (2026-10-10).
 *
 * The dashboard opened on a list of numbers; this is the summary above it: the
 * four figures that say where this role's work stands, each a link to the rows
 * behind it, with one line of context, on the cards Analytics and the audit
 * trail have. Chosen per role from the counts the
 * server already sends - nothing new is fetched, and a figure the server did
 * not send for this role is simply not shown.
 */
"use client";

import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  FolderKanban,
  Inbox,
  Link2,
  Scale,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

import { FactTile, number } from "@/components/charts";
import { COUNT_LABELS, COUNT_LINKS } from "@/features/dashboard/components/config";

interface Figure {
  key: string;
  label?: string;
  icon: LucideIcon;
  href?: string;
  /** A line under the figure, from the other counts. */
  hint?: (counts: Record<string, number>) => string | undefined;
  /** The hint says something is late or waiting for this person. */
  alarm?: (counts: Record<string, number>) => boolean;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const FIGURES: Record<string, Figure[]> = {
  dpo: [
    {
      key: "requests_open",
      icon: Scale,
      hint: (c) =>
        c.requests_overdue
          ? `${c.requests_overdue} overdue`
          : c.requests_due_7d
            ? `${c.requests_due_7d} due within 7 days`
            : "none overdue",
      alarm: (c) => (c.requests_overdue ?? 0) > 0,
    },
    {
      key: "open_breaches",
      label: "Open breaches",
      icon: ShieldAlert,
      href: "/breaches",
      hint: (c) =>
        c.breach_duties_late
          ? `${plural(c.breach_duties_late, "duty", "duties")} late`
          : "no duty late",
      alarm: (c) => (c.breach_duties_late ?? 0) > 0,
    },
    {
      key: "total_consents",
      icon: FileText,
      hint: (c) => (c.withdrawals != null ? `${c.withdrawals} withdrawn` : undefined),
    },
    {
      key: "pending_approval",
      label: "Projects awaiting approval",
      icon: FolderKanban,
      hint: (c) =>
        c.unapproved_languages
          ? `${plural(c.unapproved_languages, "notice text")} to approve`
          : undefined,
    },
  ],
  dco: [
    {
      key: "approved_projects",
      icon: CheckCircle2,
      hint: () => "ready to collect",
    },
    { key: "active_links", icon: Link2 },
    { key: "consents", icon: FileText },
    {
      key: "tickets_for_me",
      icon: Inbox,
      alarm: (c) => (c.tickets_for_me ?? 0) > 0,
      hint: (c) => (c.tickets_for_me ? "waiting on you" : "none waiting"),
    },
  ],
  rco: [
    {
      key: "approved_projects",
      icon: CheckCircle2,
      hint: () => "ready to collect",
    },
    { key: "active_links", icon: Link2 },
    { key: "consents", icon: FileText },
    {
      key: "tickets_for_me",
      icon: Inbox,
      alarm: (c) => (c.tickets_for_me ?? 0) > 0,
      hint: (c) => (c.tickets_for_me ? "waiting on you" : "none waiting"),
    },
  ],
  dco_admin: [
    { key: "projects", icon: FolderKanban },
    { key: "approved_projects", icon: CheckCircle2 },
    {
      key: "sites_awaiting_source",
      icon: AlertTriangle,
      alarm: (c) => (c.sites_awaiting_source ?? 0) > 0,
      hint: (c) => (c.sites_awaiting_source ? "needs set-up" : "all set up"),
    },
    {
      key: "sources_without_owner",
      icon: UserPlus,
      alarm: (c) => (c.sources_without_owner ?? 0) > 0,
      hint: (c) => (c.sources_without_owner ? "assign an owner" : "all owned"),
    },
  ],
  rnd_user: [
    { key: "total", label: "Your projects", icon: FolderKanban },
    {
      key: "in_draft",
      icon: FileText,
      hint: (c) => (c.in_draft ? "finish to submit" : undefined),
    },
    {
      key: "pending_approval",
      icon: Scale,
      hint: (c) => (c.pending_approval ? "with the DPO" : undefined),
    },
    {
      key: "approved",
      icon: CheckCircle2,
      hint: (c) => (c.approved ? "collecting" : undefined),
    },
  ],
  // The Legal office (increment 8): its requests and breaches as the DPO's,
  // and the HR track's own work - activities live, versions to approve.
  legal: [
    {
      key: "requests_open",
      icon: Scale,
      hint: (c) =>
        c.requests_in_intake
          ? `${c.requests_in_intake} in the shared intake`
          : c.requests_overdue
            ? `${c.requests_overdue} overdue`
            : "none overdue",
      alarm: (c) => (c.requests_overdue ?? 0) > 0,
    },
    {
      key: "open_breaches",
      label: "Open breaches",
      icon: ShieldAlert,
      href: "/breaches",
      hint: (c) =>
        c.breach_duties_late
          ? `${plural(c.breach_duties_late, "duty", "duties")} late`
          : "no duty late",
      alarm: (c) => (c.breach_duties_late ?? 0) > 0,
    },
    {
      key: "activities_live",
      icon: Sparkles,
      hint: (c) => (c.total_consents != null ? `${c.total_consents} consents` : undefined),
    },
    {
      key: "versions_in_draft",
      icon: FileText,
      hint: (c) => (c.versions_in_draft ? "to approve" : "none waiting"),
    },
  ],
  hr_user: [
    { key: "activities_live", label: "Your live activities", icon: Sparkles },
    {
      key: "consents",
      icon: FileText,
      hint: (c) =>
        c.withdrawals_7d ? `${c.withdrawals_7d} withdrawn this week` : undefined,
    },
    {
      key: "links_expiring_7d",
      icon: Link2,
      alarm: (c) => (c.links_expiring_7d ?? 0) > 0,
      hint: (c) => (c.links_expiring_7d ? "extend or let close" : "none ending"),
    },
    {
      key: "tickets_for_me",
      icon: Inbox,
      alarm: (c) => (c.tickets_for_me ?? 0) > 0,
      hint: (c) => (c.tickets_for_me ? "waiting on you" : "none waiting"),
    },
  ],
  admin: [
    {
      key: "users_active",
      label: "Active accounts",
      icon: Users,
      href: "/users?status=active",
    },
    {
      key: "users_pending",
      label: "Accounts pending",
      icon: UserPlus,
      href: "/users?status=pending",
      hint: (c) =>
        c.staff_invites_pending
          ? `${plural(c.staff_invites_pending, "invitation")} unanswered`
          : undefined,
    },
    {
      key: "grievances_about_dpo",
      icon: Scale,
      alarm: (c) => (c.grievances_about_dpo ?? 0) > 0,
      hint: (c) =>
        c.grievances_to_escalate ? `${c.grievances_to_escalate} to review` : undefined,
    },
    {
      key: "suspended_registry_rows",
      label: "Suspended sources and processors",
      icon: AlertTriangle,
      href: "/sources?status=suspended",
    },
  ],
};

/** This role's four, of those the server counted. */
export const figuresOf = (role: string | undefined, counts: Record<string, number>) =>
  (FIGURES[role ?? ""] ?? []).filter((f) => f.key in counts);

export function KpiRow({
  role,
  counts,
  trends = {},
}: {
  role: string | undefined;
  counts: Record<string, number>;
  /** New per day this week, by count key: the line in a card. */
  trends?: Record<string, number[]>;
}) {
  const figures = figuresOf(role, counts);
  if (figures.length === 0) return null;
  return (
    <section
      aria-label="At a glance"
      className="grid grid-cols-2 gap-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none"
    >
      {figures.map((f, i) => (
        <FactTile
          key={f.key}
          name={f.label ?? COUNT_LABELS[f.key] ?? f.key}
          value={number(counts[f.key] ?? 0)}
          hint={f.hint?.(counts)}
          alarm={f.alarm?.(counts)}
          icon={f.icon}
          trend={trends[f.key]}
          href={f.href ?? COUNT_LINKS[f.key]}
          order={i}
        />
      ))}
    </section>
  );
}
