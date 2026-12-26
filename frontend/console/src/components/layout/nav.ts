/**
 * Where the console can take somebody, and what each destination is called.
 *
 * One list, read by the sidebar, the header's breadcrumb and the command
 * palette, so the three cannot disagree about a page's name or its section.
 *
 * It is not a permission list. `me.nav`, which the server computes from the
 * permission matrix, decides which of these a person sees; anything it does not
 * name is not rendered anywhere.
 */
import {
  Activity,
  BadgeCheck,
  ChartColumn,
  Bell,
  Boxes,
  Building2,
  ClipboardCheck,
  Database,
  DatabaseZap,
  FileCheck,
  FileStack,
  FileText,
  FolderKanban,
  Gauge,
  HandHelping,
  Inbox,
  Layers,
  Globe,
  GraduationCap,
  Hourglass,
  ListTodo,
  Link2,
  MapPin,
  MessageSquareText,
  Scale,
  Settings2,
  ShieldAlert,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Tags,
  Upload,
  UserRound,
  Users,
} from "lucide-react";
import type * as React from "react";

import type { Me } from "@/types";

export interface NavItem {
  /** Must match a value in `me.nav`. Anything not in that list is not rendered. */
  key: string;
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Other words somebody might type for it in the command palette. */
  keywords?: string;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

// The modules (2026-12-23), as enterprise consent platforms group them:
// consent, notices and purposes, rights and incidents, workflows, the data
// inventory, security and audit, settings. Presentational only - the server
// decides which destinations a role has; a module with none is not shown.
export const SECTIONS: NavSection[] = [
  {
    title: "Overview",
    items: [
      {
        key: "dashboard",
        href: "/dashboard",
        label: "Dashboard",
        icon: Gauge,
        keywords: "home",
      },
      // Figures over a period against their targets, the ready-made reports
      // and the files made of them (ADR 0045). Management's home.
      {
        key: "analytics",
        href: "/analytics",
        label: "Analytics",
        icon: ChartColumn,
        keywords:
          "reports scorecard figures kpi metrics health audit report record of processing",
      },
    ],
  },
  {
    title: "Consent management",
    items: [
      {
        key: "consents",
        href: "/consents",
        label: "Consents",
        icon: FileText,
        keywords: "artefact register",
      },
      { key: "links", href: "/links", label: "Consent links", icon: Link2 },
      { key: "sites", href: "/sites", label: "Collection sites", icon: MapPin },
    ],
  },
  {
    title: "Notices & purposes",
    items: [
      {
        key: "notices",
        href: "/notices",
        label: "Notices",
        icon: ScrollText,
        keywords: "privacy notice",
      },
      // The Legal office's templates (0052). The DPO reaches theirs from
      // Notices; the Legal PoC has no Notices section of their own yet.
      {
        key: "templates",
        href: "/notices/templates",
        label: "Notice templates",
        icon: FileStack,
        keywords: "tpl hr",
      },
      { key: "purposes", href: "/purposes", label: "Purposes", icon: ClipboardCheck },
    ],
  },
  {
    title: "Rights & incidents",
    items: [
      // The DPO's register of rights requests, and - for the administrator -
      // the grievances escalated away from the DPO.
      {
        key: "requests",
        href: "/requests",
        label: "Rights requests",
        icon: Scale,
        keywords: "erasure access correction grievance",
      },
      // Personal data breaches: the register, and every duty's clock (S3-01).
      {
        key: "breaches",
        href: "/breaches",
        label: "Breaches",
        icon: ShieldAlert,
        keywords: "incident cert-in board rule 7 personal data breach",
      },
    ],
  },
  {
    title: "Workflows",
    items: [
      {
        key: "projects",
        href: "/projects",
        label: "Projects",
        icon: FolderKanban,
        keywords: "study",
      },
      {
        key: "approvals",
        href: "/approvals",
        // The stored proofs - not the queue of things awaiting a decision.
        label: "Approval documents",
        icon: FileCheck,
        keywords: "review",
      },
      // What runs out: consents whose validity ends, data whose retention
      // has passed (ADR 0047). The officers' register.
      {
        key: "retention",
        href: "/retention",
        label: "Retention",
        icon: Hourglass,
        keywords: "retention expiry validity erase anonymise reconsent lapse",
      },
      // What the Privacy Office asked me to answer about retention.
      {
        key: "retention-actions",
        href: "/retention-actions",
        label: "Retention actions",
        icon: ListTodo,
        keywords: "retention erase erasure answer expiry",
      },
    ],
  },
  {
    title: "Data inventory",
    items: [
      {
        key: "processors",
        href: "/processors",
        label: "Processors",
        icon: Building2,
        keywords: "vendor third party",
      },
      { key: "sources", href: "/sources", label: "Data sources", icon: Database },
      { key: "collections", href: "/collections", label: "Collections", icon: Layers },
      {
        key: "imports",
        href: "/imports",
        label: "Imports",
        icon: Boxes,
        keywords: "manifest upload",
      },
      {
        key: "exports",
        href: "/exports",
        label: "Exports",
        icon: Upload,
        keywords: "csv download",
      },
    ],
  },
  {
    title: "HR privacy",
    items: [
      // One run of a category: live as it is created (ADR 0033).
      {
        key: "hr-activities",
        href: "/hr-activities",
        label: "HR activities",
        icon: Sparkles,
        keywords: "wellness csr bgv hr activity",
      },
      // The kinds of HR activity the Legal office governs (ADR 0033).
      {
        key: "hr-categories",
        href: "/hr-categories",
        label: "HR categories",
        icon: Tags,
        keywords: "wellness csr bgv hr track",
      },
    ],
  },
  {
    title: "Security & audit",
    items: [
      {
        key: "audit",
        href: "/audit",
        label: "Audit trail",
        icon: ShieldCheck,
        keywords: "log history",
      },
      {
        key: "users",
        href: "/users",
        label: "Users",
        icon: Users,
        keywords: "staff accounts",
      },
      {
        key: "delegate",
        href: "/delegate",
        label: "Delegations",
        icon: HandHelping,
        keywords: "cover leave",
      },
    ],
  },
  {
    title: "Settings",
    items: [
      // The words of every email and SMS the platform sends.
      {
        key: "messages",
        href: "/messages",
        // The words the platform sends; not an inbox.
        label: "Message templates",
        icon: MessageSquareText,
        keywords: "email sms templates",
      },
      // Who hears of a breach: the administrator keeps it with the two officers.
      {
        key: "breach-settings",
        href: "/breach-settings",
        label: "Breach settings",
        icon: Settings2,
        keywords: "organisation board public link report recipients",
      },
      // Where DataVault is reached (0070): the administrator's.
      {
        key: "datavault",
        href: "/datavault",
        label: "DataVault connection",
        icon: DatabaseZap,
        keywords: "datavault databank address api key lookup assets",
      },
      // VerifyEmail and the organisation's domains (ADR 0046): the administrator's.
      {
        key: "employee-check",
        href: "/employee-check",
        label: "Employee check",
        icon: BadgeCheck,
        keywords: "verifyemail employee active domains organisation email sign-in",
      },
      // The address links to the portal start with (0072): the administrator's.
      {
        key: "portal-address",
        href: "/portal-address",
        label: "Portal address",
        icon: Globe,
        keywords: "portal address url ip domain link consent link starting host",
      },
      // Grafana, the technical monitoring (2026-12-02): the administrator's.
      {
        key: "monitoring",
        href: "/monitoring",
        label: "Monitoring",
        icon: Activity,
        keywords:
          "grafana monitoring metrics alerts dashboards health servers prometheus logs",
      },
    ],
  },
  {
    title: "You",
    items: [
      // A rights request's holder that is one of our own teams is answered
      // here, by whoever that team named - whatever their role.
      {
        key: "tickets",
        href: "/tickets",
        label: "My tasks",
        icon: Inbox,
        keywords: "tickets for you",
      },
      // Each role's own modules, step by step (2026-11-24).
      {
        key: "training",
        href: "/training",
        label: "Training",
        icon: GraduationCap,
        keywords: "learn how to course guide",
      },
      { key: "notifications", href: "/notifications", label: "Notifications", icon: Bell },
      {
        key: "profile",
        href: "/account",
        label: "My profile",
        icon: UserRound,
        keywords: "account settings",
      },
    ],
  },
];

/** The same section reads differently by role: the administrator's share of
 * the rights register is the grievances escalated away from the DPO. */
export function labelFor(item: NavItem, role: string | undefined): string {
  if (item.key === "requests" && role === "admin") return "Grievances about the DPO";
  // The register is scoped to their own for these roles, and says so.
  if (item.key === "projects" && (role === "rnd_user" || role === "dco" || role === "rco"))
    return "My projects";
  return item.label;
}

/**
 * Each role's daily work, in the order it runs - the first group of its
 * sidebar (UX review 2026-10-05). The sidebar used to list every section in
 * one order for everybody, which put a DPO's rights requests below
 * governance, consent, registry and data movement. Only keys the server
 * granted are shown; what a role has beyond these follows in the usual groups.
 */
const DAILY_WORK: Record<string, string[]> = {
  dpo: ["dashboard", "requests", "breaches", "tickets", "projects", "notices"],
  rnd_user: ["dashboard", "projects", "approvals", "tickets", "notices"],
  dco_admin: ["dashboard", "sites", "sources", "tickets", "links", "projects"],
  dco: ["dashboard", "projects", "sites", "links", "tickets", "collections"],
  rco: ["dashboard", "projects", "sites", "links", "tickets", "collections"],
  admin: ["dashboard", "users", "requests", "messages", "processors", "sources", "audit"],
  breach_holder: ["tickets"],
  // The HR track (ADR 0032): their registers join as the increments land.
  legal: [
    "dashboard",
    "requests",
    "breaches",
    "hr-activities",
    "hr-categories",
    "templates",
    "purposes",
    "tickets",
  ],
  hr_user: ["dashboard", "hr-activities", "links", "consents", "tickets"],
  // The scorecard is management's daily work, and all of it (ADR 0045).
  management: ["analytics", "tickets"],
};

/** One word for a destination, where its name stands under an icon. */
const SHORT: Record<string, string> = {
  tickets: "Tasks",
  projects: "Projects",
  templates: "Templates",
  "retention-actions": "Actions",
  messages: "Templates",
  audit: "Audit",
  sources: "Sources",
  sites: "Sites",
  links: "Links",
  approvals: "Approvals",
  "hr-activities": "Activities",
  "hr-categories": "Categories",
};

/** The name as the phone's bar and the tablet's strip have it (device-nav.tsx). */
export function shortLabelFor(item: NavItem, role: string | undefined): string {
  if (item.key === "requests") return role === "admin" ? "Grievances" : "Requests";
  return SHORT[item.key] ?? labelFor(item, role);
}

/** In the page's corner - the account menu and the bell - not the sidebar as well. */
const NOT_IN_SIDEBAR = new Set(["profile", "notifications"]);

/** The sidebar: this role's daily work first, then the rest in their groups. */
export function sidebarFor(me: Me | null | undefined): NavSection[] {
  const granted = sectionsFor(me);
  const byKey = new Map(granted.flatMap((s) => s.items).map((item) => [item.key, item]));
  const first = (DAILY_WORK[me?.role ?? ""] ?? ["dashboard"])
    .map((key) => byKey.get(key))
    .filter((item): item is NavItem => Boolean(item));
  const taken = new Set(first.map((item) => item.key));
  const rest = granted
    .map((section) => ({
      ...section,
      items: section.items.filter((i) => !taken.has(i.key) && !NOT_IN_SIDEBAR.has(i.key)),
    }))
    .filter((section) => section.items.length > 0);
  return [{ title: "Your work", items: first }, ...rest];
}

/** The sections this person has, with only the destinations the server granted. */
export function sectionsFor(me: Me | null | undefined): NavSection[] {
  return SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => me?.nav.includes(item.key)),
  })).filter((section) => section.items.length > 0);
}

/** The destination a path sits under, and its section: `/projects/abc` is Projects. */
export function locate(
  sections: NavSection[],
  pathname: string,
): { section: NavSection; item: NavItem } | null {
  for (const section of sections) {
    for (const item of section.items) {
      if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
        return { section, item };
      }
    }
  }
  return null;
}

/** The menu destination a page sits under, whoever is signed in - the
 *  longest href that is the path or a parent of it (2026-10-10, for the
 *  breadcrumb). */
export function destinationOf(pathname: string): NavItem | null {
  let found: NavItem | null = null;
  for (const section of SECTIONS) {
    for (const item of section.items) {
      if (
        (pathname === item.href || pathname.startsWith(`${item.href}/`)) &&
        item.href.length > (found?.href.length ?? 0)
      ) {
        found = item;
      }
    }
  }
  return found;
}

/** The menu icon of a destination's own page, whoever is signed in - for the
 *  tile beside a page's title (2026-10-10). Only an exact match: a record
 *  under a destination is not that destination's page. */
export function iconForPage(pathname: string): NavItem["icon"] | undefined {
  for (const section of SECTIONS) {
    for (const item of section.items) {
      if (item.href === pathname) return item.icon;
    }
  }
  return undefined;
}
