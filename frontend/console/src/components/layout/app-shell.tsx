/**
 * The authenticated shell: navigation sidebar and content region.
 *
 * Navigation is rendered from `me.nav`, which the server computes from the
 * permission matrix. The frontend does not decide who sees what - it would be a
 * second copy of the rules, and a second copy drifts.
 *
 * The layout (2026-12-24, after the reference privacy suite the user named;
 * styles/console-theme.css):
 *
 * - a light green **sidebar** the height of the window: the product at the top, then
 *   the destinations in groups, each with a round icon disc, the current page
 *   a green pill. It has one width and every group open: nothing folds;
 * - no top bar: the page starts at the top of the window, with three round
 *   buttons in its corner - help, notifications, the account. Ctrl K still
 *   opens the command palette. A phone keeps a slim bar, for the button that
 *   opens the sidebar as a drawer;
 * - the **page** beside it, on a pale green ground: a disc, the module's tag and
 *   a two-colour title on every destination, the way back above the title on a
 *   record, the page's actions at the right.
 *
 * The sidebar groups destinations into sections. The grouping is purely
 * presentational: a section renders only when the server has granted at least
 * one item inside it, so a role with three destinations gets three links and
 * no empty headings.
 */
"use client";

import { Bell, ChevronRight, CircleHelp, House, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { createPortal } from "react-dom";

import { AccountMenu } from "@/components/layout/account-menu";
import {
  CommandPalette,
  rememberVisit,
  useCommandPaletteShortcut,
} from "@/components/layout/command-palette";
import {
  SECTIONS,
  destinationOf,
  labelFor,
  locate,
  sectionsFor,
  sidebarFor,
  type NavSection,
} from "@/components/layout/nav";
import { type Crumb } from "@/components/layout/pill-trail";
import {
  TitleCountSlot,
  ToolbarSlotProvider,
  useToolbarSlot,
} from "@/components/layout/toolbar-slot";
import { useDrawer } from "@/components/layout/use-drawer";
import { BrandMark } from "@/components/ui/graphics";
import { Tooltip } from "@/components/ui/overlay";
import { TwoTone } from "@/components/ui/two-tone";
import { config } from "@/lib/config";
import { cn } from "@/lib/format";
import { useMyTickets, useRequestsAttention } from "@/features/rights/queries";
import { useAuth } from "@/providers";
// Straight from the module: page tests stand in for "@/providers" and the
// header must render without a session there.
import { useOptionalAuth } from "@/providers/auth-provider";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { me } = useAuth();
  const pathname = usePathname();
  // The drawer is open for one route. Navigating anywhere closes it, which is
  // derived here rather than done in an effect: an effect would render the
  // drawer over the new page for one frame before closing it.
  const [openedAt, setOpenedAt] = React.useState<string | null>(null);
  const mobileOpen = openedAt === pathname;
  const setMobileOpen = React.useCallback(
    (open: boolean) => setOpenedAt(open ? pathname : null),
    [pathname],
  );
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const togglePalette = React.useCallback(() => setPaletteOpen((open) => !open), []);
  useCommandPaletteShortcut(togglePalette);

  React.useEffect(() => {
    document.addEventListener("mouseover", nameCutCell);
    return () => document.removeEventListener("mouseover", nameCutCell);
  }, []);

  // The server says which sections this role has; nothing renders that it
  // did not grant.
  const sections = sectionsFor(me);
  const here = locate(sections, pathname);
  const hereHref = here?.item.href;

  // The palette's "Recent" group: the destinations visited, not every detail
  // page under them.
  React.useEffect(() => {
    if (hereHref) rememberVisit(hereHref);
  }, [hereHref]);

  return (
    <div className="console-frame flex min-h-dvh">
      <Sidebar
        sections={sidebarFor(me)}
        pathname={pathname}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="relative flex min-w-0 flex-1 flex-col">
        <PhoneBar mobileOpen={mobileOpen} onDrawer={() => setMobileOpen(!mobileOpen)} />
        <CornerTools />

        {/* Inert under the open drawer: not reachable by Tab, not read out. */}
        <main id="main" inert={mobileOpen} className="console-sheet min-w-0 flex-1">
          <div className="w-full px-4 pb-10">
            <ToolbarSlotProvider>{children}</ToolbarSlotProvider>
          </div>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}

/** A cell cut to one line says the whole of it under the pointer. */
function nameCutCell(event: MouseEvent) {
  if (!(event.target instanceof Element)) return;
  const cell = event.target.closest<HTMLElement>("td");
  if (!cell || (cell.title && !cell.dataset.cut)) return;
  const cut = [cell, ...cell.querySelectorAll<HTMLElement>("p, a, div, .truncate")].some(
    (el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 1,
  );
  if (cut) {
    cell.title = cell.innerText.trim().replace(/\s*\n+\s*/g, " · ");
    cell.dataset.cut = "true";
  } else if (cell.dataset.cut) {
    cell.removeAttribute("title");
    delete cell.dataset.cut;
  }
}

/** The product's mark: the shield, white on the green disc. */
function Mark() {
  return (
    <span
      aria-hidden="true"
      className="disc size-9 shadow-[0_0_0_4px_rgb(26_119_242/0.22)]"
    >
      <BrandMark className="size-5" />
    </span>
  );
}

/** The product's mark and name. */
function Lockup() {
  return (
    <Link
      href="/dashboard"
      aria-label={`${config.productName} home`}
      className="flex min-w-0 shrink-0 items-center gap-2.5 rounded-lg px-1.5 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
    >
      <Mark />
      <span className="min-w-0 leading-tight">
        <span className="lockup-name block truncate text-lg leading-5 font-black tracking-tight text-text">
          {config.productName}
        </span>
        <span className="lockup-sub block truncate text-xs text-text-subtle">
          Privacy management
        </span>
      </span>
    </Link>
  );
}

/** What happened to your work: the bell, for a role that has the page. */
function BellLink({ className }: { className: string }) {
  const { me } = useAuth();
  const pathname = usePathname();
  if (!me?.nav.includes("notifications")) return null;
  return (
    <Tooltip content="Notifications" side="bottom">
      <Link
        href="/notifications"
        aria-label="Notifications"
        aria-current={pathname === "/notifications" ? "page" : undefined}
        className={className}
      >
        <Bell className="size-[1.125rem]" />
      </Link>
    </Tooltip>
  );
}

/**
 * Help, notifications and the account, as round buttons in the page's top
 * right corner. They lie level with the tag over a page's title, which is
 * short, so they take no height of their own; `PageHeader` keeps its actions
 * below them. They scroll away with the page. On a phone the bar has them.
 */
function CornerTools() {
  return (
    <header className="no-print pointer-events-none absolute inset-x-0 top-0 z-20 hidden lg:block">
      <div className="flex w-full justify-end px-4 pt-3">
        <div className="corner-tools pointer-events-auto flex items-center gap-2">
          <Tooltip content="Help manual" side="bottom">
            <Link href="/help" aria-label="Help manual" className="corner-btn">
              <CircleHelp className="size-[1.125rem]" />
            </Link>
          </Tooltip>
          <BellLink className="corner-btn" />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}

/** A square icon button for a phone's bar. */
const barButton =
  "bar-btn relative inline-grid size-9 shrink-0 place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]";

/** Below lg only, where the sidebar is a drawer and needs a button. */
function PhoneBar({ mobileOpen, onDrawer }: { mobileOpen: boolean; onDrawer: () => void }) {
  return (
    <header className="console-bar no-print sticky top-0 z-30 flex h-14 items-center gap-1.5 border-b px-3 sm:px-4 lg:hidden">
      <button
        type="button"
        className={barButton}
        onClick={onDrawer}
        aria-expanded={mobileOpen}
        aria-controls="sidebar-nav"
        aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
      >
        {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      <Lockup />
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <BellLink className={barButton} />
        <AccountMenu />
      </div>
    </header>
  );
}

function Sidebar({
  sections,
  pathname,
  mobileOpen,
  onClose,
}: {
  sections: NavSection[];
  pathname: string;
  mobileOpen: boolean;
  onClose: () => void;
}) {
  const { me } = useAuth();
  const drawer = useDrawer<HTMLDivElement>(mobileOpen, onClose);
  // The list is longer than a laptop's window: the current page is brought
  // into it. The list alone scrolls; scrollIntoView would move the page too.
  React.useEffect(() => {
    const list = document.querySelector<HTMLElement>("#sidebar-nav .rail-list");
    const at = list?.querySelector<HTMLElement>("[aria-current]");
    if (!list || !at) return;
    const box = list.getBoundingClientRect();
    const item = at.getBoundingClientRect();
    if (item.top >= box.top && item.bottom <= box.bottom) return;
    list.scrollTop += item.top - box.top - (box.height - item.height) / 2;
  }, [pathname, mobileOpen]);
  return (
    <>
      {/* Scrim. Clicking it closes the drawer; it is hidden from assistive tech
          because the menu button and Escape already do the job. */}
      {mobileOpen && (
        <div
          className="fixed inset-0 top-14 z-20 bg-[rgb(20_80_52/0.42)] lg:hidden"
          aria-hidden="true"
          onClick={onClose}
        />
      )}

      <nav
        id="sidebar-nav"
        aria-label="Main"
        className={cn(
          "console-rail no-print shrink-0 flex-col",
          "lg:sticky lg:top-0 lg:z-20 lg:h-dvh lg:w-[13.25rem]",
          mobileOpen
            ? "fixed top-14 bottom-0 left-0 z-20 flex w-[17rem] shadow-[var(--shadow-pop)]"
            : "hidden lg:flex",
        )}
      >
        <div className="hidden px-2.5 pt-3.5 pb-4 lg:block">
          <Lockup />
        </div>
        {/* The list alone scrolls; the name above and the account below stay. */}
        <div
          ref={drawer}
          className="rail-list min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2.5 pt-3 pb-7 lg:pt-1"
        >
          {sections.map((section, i) => (
            <NavGroup key={section.title} title={section.title} first={i === 0}>
              {section.items.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                const label = labelFor(item, me?.role);
                return (
                  <li key={`${section.title}:${item.href}`}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className="console-nav-item flex h-[2.0625rem] items-center gap-2 rounded-full pr-1 pl-[0.3125rem] text-[0.8333rem] transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
                    >
                      <span
                        aria-hidden="true"
                        className="nav-disc grid size-6 shrink-0 place-items-center rounded-full"
                      >
                        <Icon className="size-[0.8125rem]" />
                      </span>
                      <span className="min-w-0 flex-1 truncate" title={label}>
                        {label}
                      </span>
                      {item.key === "tickets" && <TicketsBadge />}
                      {item.key === "requests" && <RequestsBadge />}
                    </Link>
                  </li>
                );
              })}
            </NavGroup>
          ))}
        </div>
      </nav>
    </>
  );
}

/** One group of the sidebar: its module's name, then the pages. Always open. */
function NavGroup({
  title,
  first,
  children,
}: {
  title: string;
  first: boolean;
  children: React.ReactNode;
}) {
  const headingId = React.useId();
  return (
    <div className={cn(!first && "mt-4")}>
      {/* The first group is this role's daily work: no heading to be seen. */}
      <p
        id={headingId}
        className={first ? "sr-only" : "rail-heading mb-1 px-2.5 leading-5"}
      >
        {title}
      </p>
      <ul aria-labelledby={headingId} className="space-y-px">
        {children}
      </ul>
    </div>
  );
}

/** The steps to this page from the dashboard: the menu destination it sits
 *  under, then the page itself when it is a record under that destination.
 *  None on the dashboard. */
function trailFor(pathname: string, title: string, role: string | undefined): Crumb[] {
  if (pathname === "/dashboard" || pathname === "/") return [];
  const home: Crumb = { label: "Dashboard", href: "/dashboard" };
  const dest = destinationOf(pathname);
  if (!dest) return [home, { label: title }];
  const label = labelFor(dest, role);
  if (dest.href === pathname) return [home, { label, icon: dest.icon }];
  return [home, { label, href: dest.href, icon: dest.icon }, { label: title }];
}

/** The path to this page: home, the module, the list, the record. On the same
 *  line as the page's corner tools, so it takes no height of its own. The
 *  module is a heading of the sidebar, not a page, so it is not a link. */
function Breadcrumbs({
  crumbs,
  className,
  leads = false,
}: {
  crumbs: Trail;
  className?: string;
  /** The page's name stands by itself, so the last step here is not the page. */
  leads?: boolean;
}) {
  return (
    <nav aria-label="Breadcrumb" className={cn("crumbs min-w-0", className)}>
      <ol className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
        {crumbs.map((crumb, i) => {
          const last = !leads && i === crumbs.length - 1;
          return (
            <li key={i} className="flex min-w-0 items-center gap-1.5">
              {i > 0 && (
                <ChevronRight
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-text-subtle"
                />
              )}
              {crumb.node ? (
                <span className="crumb">{crumb.node}</span>
              ) : crumb.href && !last ? (
                <Link href={crumb.href} className="crumb">
                  {crumb.home && <House aria-hidden="true" className="size-3.5" />}
                  {crumb.label}
                </Link>
              ) : (
                <span className="crumb truncate" aria-current={last ? "page" : undefined}>
                  {crumb.home && <House aria-hidden="true" className="size-3.5" />}
                  {crumb.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

type Trail = {
  label?: string;
  href?: string;
  home?: boolean;
  /** A page's own link back to its list, which keeps the list's filters. */
  node?: React.ReactNode;
}[];

/** Page heading with optional description and actions. Used on every page so
 *  the vertical rhythm is identical throughout. */
export function PageHeader({
  title,
  description,
  actions,
  breadcrumb,
  eyebrow,
  hero = false,
  heading = true,
}: {
  title: string;
  /** The page's one line under its title. */
  description?: string;
  actions?: React.ReactNode;
  breadcrumb?: React.ReactNode;
  /** A short kicker above the title - the kind of record this page is. */
  eyebrow?: string;
  /** Kept for callers; the disc is the destination's own icon. */
  icon?: React.ComponentType<{ className?: string }> | null;
  /** The dashboard's greeting: a larger title. */
  hero?: boolean;
  /** `false` when the page draws its own h1 - a record's summary card. */
  heading?: boolean;
}) {
  const pathname = usePathname() ?? "";
  const role = useOptionalAuth()?.me?.role;
  const trail = trailFor(pathname, title, role);
  const dest = destinationOf(pathname);
  // The module a destination sits in: "Rights & incidents" over "Rights requests".
  const moduleTitle = dest
    ? SECTIONS.find((s) => s.items.some((i) => i.href === dest.href))?.title
    : undefined;
  const record = trail.length > 2;
  const crumbs: Trail = [
    { label: "Dashboard", href: "/dashboard", home: true },
    ...(trail.length > 0 && moduleTitle ? [{ label: moduleTitle }] : []),
    // A record whose page names its own way back shows that link in place of
    // the list's: the two would say the same thing twice.
    ...(breadcrumb
      ? [{ node: breadcrumb }, { label: title }]
      : trail.slice(1).map((c) => ({ label: c.label, href: c.href }))),
  ];
  const tag = hero || record ? eyebrow : undefined;
  // A destination's own page: its icon as the disc, its title in two colours.
  // A record's title is its name, and stays whole.
  const own = hero || !record;
  const Disc = !hero && dest && trail.length === 2 ? dest.icon : null;
  // A list's buttons stand at the end of its filters, in one row with them.
  const slot = useToolbarSlot();
  const buttons = actions && (
    <div
      className="flex max-w-full min-w-0 flex-wrap items-center gap-2 sm:justify-end lg:self-end"
      data-testid="page-actions"
    >
      {actions}
    </div>
  );

  // A section's own page: the way here as a pill on the line of the corner's
  // buttons; under it the page's icon, its name in two greens and how many its
  // list holds. What the page is for is said to
  // a screen reader only (2026-12-24, the user's order). Its buttons stand at
  // the end of the filters, or of the name where the page has none.
  if (heading && own && !hero) {
    return (
      <div className="top-line mb-4 pt-3">
        {crumbs.length > 1 && (
          <Breadcrumbs
            crumbs={crumbs.slice(0, -1)}
            leads
            className="hidden min-h-10 items-center sm:flex lg:mr-40"
          />
        )}
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:mt-2.5">
          <div className="flex min-w-0 items-center gap-3">
            {Disc && (
              <span aria-hidden="true" className="disc title-disc">
                <Disc />
              </span>
            )}
            <h1 className="page-title min-w-0 truncate text-text">
              <TwoTone>{title}</TwoTone>
            </h1>
            <TitleCountSlot />
          </div>
          {description && <p className="sr-only">{description}</p>}
          {slot ? createPortal(buttons, slot) : buttons}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("pt-3", heading ? "mb-4" : "mb-3")}>
      <Breadcrumbs
        crumbs={crumbs}
        className={cn("flex min-h-10 items-center lg:mr-40", heading && "mb-2.5")}
      />
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        {heading ? (
          <div className="flex min-w-0 flex-1 basis-[22rem] items-center gap-3">
            {Disc && (
              <span aria-hidden="true" className="disc title-disc">
                <Disc />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className={cn("text-text", hero ? "page-title-hero" : "page-title")}>
                  {own ? <TwoTone>{title}</TwoTone> : title}
                </h1>
                {tag && <span className="kicker">{tag}</span>}
              </div>
              {description && (
                <p className="mt-0.5 line-clamp-2 max-w-[80rem] text-sm leading-5 text-pretty text-text-subtle">
                  {description}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="min-w-0 flex-1" />
        )}
        {own && !hero && slot ? createPortal(buttons, slot) : buttons}
      </div>
    </div>
  );
}

/**
 * How many of this person's open tickets carry something they have not read
 * - a new ticket, a message from the Privacy Office, a ticket sent back.
 * The one conversation staff are in should be visible from every page.
 */
function TicketsBadge() {
  const tickets = useMyTickets();
  const count = (tickets.data ?? []).filter(
    (t) =>
      (t.ticket_status === "issued" || t.ticket_status === "escalated") &&
      t.unread_for_holder > 0,
  ).length;
  return (
    <NavCount
      count={count}
      label={`${count} ticket${count === 1 ? "" : "s"} with unread messages`}
    />
  );
}

/** The office's side of the same bell: open tickets a team has written on
 * that nobody in the office has read. Cleared by opening the thread. */
function RequestsBadge() {
  const attention = useRequestsAttention();
  const count = attention.data?.threads_unread ?? 0;
  return (
    <NavCount
      count={count}
      label={`${count} ticket thread${count === 1 ? "" : "s"} unread`}
    />
  );
}

function NavCount({ count, label }: { count: number; label: string }) {
  if (!count) return null;
  return (
    <span
      className="rail-count ml-auto inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-2xs leading-5 font-semibold"
      aria-label={label}
    >
      {count}
    </span>
  );
}
