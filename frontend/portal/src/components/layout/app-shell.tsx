/**
 * The authenticated shell: navigation sidebar and content region.
 *
 * This is the data principal's portal, so the only destinations are her own:
 * her consents, her rights requests, her notifications and her profile. Each
 * is still gated on `me.nav`, which the server computes from the permission
 * matrix - the frontend does not decide who sees what, it only knows where
 * each key leads in this deployment.
 *
 * The layout is the staff console's (2026-12-25; styles/portal-theme.css):
 *
 * - a light green **sidebar** the height of the window: the product at the top,
 *   then the destinations, each with a round icon disc, the current page a green
 *   pill. It has one width, and nothing folds;
 * - no top bar: the page starts at the top of the window, with three round
 *   buttons in its corner - help, updates, the account;
 * - a phone has one bar (styles/portal-phone.css, 2026-12-26): the page's name, or
 *   the way back, with help and the account beside it. Home has the product's name
 *   there instead, and the updates are in the bar at the foot;
 * - on a phone and a tablet the pages used most stay in sight, at the foot or
 *   down the side, and the sidebar opens from there (device-nav.tsx and
 *   styles/devices.css, 2026-12-26);
 * - the **page** beside it, on a pale green ground: its name at the top left,
 *   level with the corner's buttons, with its icon before it.
 */
"use client";

import {
  ArrowLeft,
  Bell,
  CircleHelp,
  FileText,
  House,
  Scale,
  ShieldAlert,
  UserRound,
  UserRoundCheck,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";

import { AccountMenu } from "@/components/layout/account-menu";
import { DeviceNav } from "@/components/layout/device-nav";
import { useDrawer } from "@/components/layout/use-drawer";
import { BrandMark } from "@/components/ui/graphics";
import { Tooltip } from "@/components/ui/overlay";
import { useMyBreachNotices } from "@/features/breach-notices";
import { config } from "@/lib/config";
import { cn } from "@/lib/format";
import { useAuth } from "@/providers";

interface NavItem {
  /** Must match a value in `me.nav`, which the server computes from the
   *  permission matrix. Anything not in that list is not rendered. None for
   *  Home, which summarises the others and is everybody's. */
  key?: string;
  href: string;
  label: string;
  /** One word, where it stands under an icon (device-nav.tsx). */
  short: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

/** Only for somebody who has been sent one: see `useSections`. */
const BREACH_NOTICES: NavItem = {
  href: "/breach-notices",
  label: "Breach notices",
  short: "Breaches",
  icon: ShieldAlert,
};

const SECTIONS: NavSection[] = [
  {
    title: "Your data",
    items: [
      // The portal's home (2026-10-11): what she agreed to and what she
      // asked for, on one page, each figure opening the page below it.
      { href: "/home", label: "Home", short: "Home", icon: House },
      // The server's "consents" and "requests" keys. On the staff console the
      // same keys lead to the registers; here they lead to her own records.
      {
        key: "consents",
        href: "/my-consents",
        label: "My consents",
        short: "Consents",
        icon: FileText,
      },
      {
        key: "requests",
        href: "/my-requests",
        label: "My requests",
        short: "Requests",
        icon: Scale,
      },
      // Granted with requests: a nomination is the right to have a request
      // made for you (s.14). Its own page, not the foot of My requests.
      {
        key: "requests",
        href: "/my-nominations",
        label: "My nominations",
        short: "Nominees",
        icon: UserRoundCheck,
      },
      // The full list behind the corner's bell. "My profile" is on the
      // account card, with sign-out (UX review 2026-10-05).
      {
        key: "notifications",
        href: "/notifications",
        label: "Updates",
        short: "Updates",
        icon: Bell,
      },
    ],
  },
  {
    // The public reporting page (ADR 0037), which had no way in but the link
    // the Privacy Office hands out (2026-11-16). No key: it is everybody's.
    title: "Something wrong?",
    items: [
      {
        href: "/report-incident",
        label: "Report an incident",
        short: "Report",
        icon: ShieldAlert,
      },
    ],
  },
];

/** A page's own icon, before its name: the sidebar's, and the two pages that
 *  are reached another way. */
const ICONS: Pick<NavItem, "href" | "icon">[] = [
  ...SECTIONS.flatMap((s) => s.items),
  BREACH_NOTICES,
  { href: "/account", icon: UserRound },
];

/** Everything there is, the four a phone has room for first. */
const FIRST = ["/home", "/my-consents", "/my-requests", "/notifications"];

function mostUsed(sections: NavSection[]) {
  const place = (href: string) => FIRST.indexOf(href) + 1 || FIRST.length + 1;
  return sections
    .flatMap((section) => section.items)
    .sort((a, b) => place(a.href) - place(b.href))
    .map(({ href, short, icon }) => ({ href, label: short, icon }));
}

/** The server says which destinations this account has; nothing renders that
 *  it did not grant. A breach notice was reached only from the update that
 *  announced it, and stays findable here once there is one. */
function useSections(): NavSection[] {
  const { me } = useAuth();
  const notices = useMyBreachNotices();
  const told = (notices.data?.length ?? 0) > 0;
  return SECTIONS.map((section, i) => ({
    ...section,
    items: [...section.items, ...(i === 0 && told ? [BREACH_NOTICES] : [])].filter(
      (item) => !item.key || me?.nav.includes(item.key),
    ),
  })).filter((section) => section.items.length > 0);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const sections = useSections();
  // The drawer is open for one route. Navigating anywhere closes it, which is
  // derived here rather than done in an effect: an effect would render the
  // drawer over the new page for one frame before closing it.
  const [openedAt, setOpenedAt] = React.useState<string | null>(null);
  const mobileOpen = openedAt === pathname;
  const setMobileOpen = React.useCallback(
    (open: boolean) => setOpenedAt(open ? pathname : null),
    [pathname],
  );

  return (
    <div className="portal-frame flex min-h-dvh">
      <DeviceNav
        items={mostUsed(sections)}
        pathname={pathname}
        mark={<Mark />}
        menuOpen={mobileOpen}
        onMenu={() => setMobileOpen(!mobileOpen)}
      />
      <Sidebar
        sections={sections}
        pathname={pathname}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="relative flex min-w-0 flex-1 flex-col">
        <PhoneBar home={pathname === "/home"} />
        <CornerTools />

        {/* Inert under the open drawer: not reachable by Tab, not read out. */}
        <main id="main" inert={mobileOpen} className="portal-sheet min-w-0 flex-1">
          <div className="w-full px-4 pb-10">{children}</div>
        </main>
      </div>
    </div>
  );
}

/** The product's mark: the shield, white on the green disc. */
function Mark() {
  return (
    <span aria-hidden="true" className="disc size-9">
      <BrandMark className="size-5" />
    </span>
  );
}

/** The product's mark and name. */
function Lockup() {
  return (
    <Link
      href="/home"
      aria-label={`${config.productName} home`}
      className="flex min-w-0 shrink-0 items-center gap-2.5 rounded-lg px-1.5 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
    >
      <Mark />
      <span className="min-w-0 leading-tight">
        <span className="lockup-name block truncate text-lg leading-5 font-black tracking-tight text-text">
          {config.productName}
        </span>
        <span className="lockup-sub block truncate text-xs text-text-subtle">
          {config.appName}
        </span>
      </span>
    </Link>
  );
}

/** What has happened that concerns her: the bell, for whoever has the page. */
function BellLink({ className }: { className: string }) {
  const { me } = useAuth();
  const pathname = usePathname();
  if (!me?.nav.includes("notifications")) return null;
  return (
    <Tooltip content="Updates" side="bottom">
      <Link
        href="/notifications"
        aria-label="All your updates"
        aria-current={pathname === "/notifications" ? "page" : undefined}
        className={className}
      >
        <Bell className="size-[1.125rem]" />
      </Link>
    </Tooltip>
  );
}

/**
 * Help, updates and the account, as round buttons in the page's top right
 * corner, on the line of the page's name. They take no height of their own, and
 * `PageHeader` leaves them their room. They scroll away with the page. On a
 * phone the bar has them.
 */
function CornerTools() {
  return (
    <header className="no-print pointer-events-none absolute inset-x-0 top-0 z-20 hidden md:block">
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

function HelpButton() {
  return (
    <Link href="/help" aria-label="Help manual" className={barButton}>
      <CircleHelp className="size-5" />
    </Link>
  );
}

/** A phone's only. On Home it is the bar, with the product's name; on every other
 *  page the bar is the page's own (`PageHeader`), and these stand at its end. */
function PhoneBar({ home }: { home: boolean }) {
  return (
    <header
      className={cn(
        "portal-bar phone-bar no-print md:hidden",
        home ? "is-home" : "is-page",
      )}
    >
      {home ? (
        <>
          <HelpButton />
          <Lockup />
          <AccountMenu />
        </>
      ) : (
        <div className="phone-tools">
          <HelpButton />
          <AccountMenu />
        </div>
      )}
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
  const drawer = useDrawer<HTMLDivElement>(mobileOpen, onClose);
  return (
    <>
      {/* Scrim. Clicking it closes the drawer; it is hidden from assistive tech
          because the menu button and Escape already do the job. */}
      {mobileOpen && (
        <div
          className="app-shade fixed inset-0 z-20 bg-[var(--shade)] lg:hidden"
          aria-hidden="true"
          onClick={onClose}
        />
      )}

      <nav
        id="sidebar-nav"
        aria-label="Main"
        className={cn(
          "portal-rail no-print shrink-0 flex-col",
          "lg:sticky lg:top-0 lg:z-20 lg:h-dvh lg:w-[13.25rem]",
          mobileOpen ? "app-drawer flex" : "hidden lg:flex",
        )}
      >
        <div className="hidden px-2.5 pt-3.5 pb-4 lg:block">
          <Lockup />
        </div>
        <div
          ref={drawer}
          className="rail-list min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2.5 pt-3 pb-7 lg:pt-1"
        >
          {sections.map((section, i) => (
            <NavGroup key={section.title} title={section.title} first={i === 0}>
              {section.items.map((item) => (
                <NavLink key={item.href} item={item} pathname={pathname} />
              ))}
            </NavGroup>
          ))}
        </div>
      </nav>
    </>
  );
}

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
  const Icon = item.icon;
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className="portal-nav-item flex items-center gap-2 rounded-full pr-1 pl-[0.3125rem] transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
      >
        <span
          aria-hidden="true"
          className="nav-disc grid size-6 shrink-0 place-items-center rounded-full"
        >
          <Icon className="size-[0.8125rem]" />
        </span>
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
      </Link>
    </li>
  );
}

/** One group of the sidebar: its name, then the pages. */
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
      {/* The first group is everything of hers: no heading to be seen. */}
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

/** Page heading with optional actions. Used on every page so the vertical
 *  rhythm is identical throughout. */
export function PageHeader({
  title,
  description,
  actions,
  back,
  heading = true,
}: {
  title: string;
  /** What the page is for: said to a screen reader only, as on the console. */
  description?: string;
  actions?: React.ReactNode;
  /** In place of the page's icon, where one page is opened from another. */
  back?: { href: string; label: string };
  /** False on a record's page, whose own head has its name: the way back stands
   *  here alone, in words. */
  heading?: boolean;
}) {
  const pathname = usePathname() ?? "";
  const Disc = ICONS.find((d) => d.href === pathname)?.icon;
  return (
    <div
      className="page-top mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-3 md:pr-40"
      data-home={pathname === "/home" || undefined}
    >
      <div className="min-w-0">
        <div className="head-name">
          {back ? (
            <div className={cn("head-back", heading && "head-back-icon")}>
              <Link href={back.href}>
                <ArrowLeft aria-hidden="true" />
                {back.label}
              </Link>
            </div>
          ) : (
            Disc && (
              <span aria-hidden="true" className="disc title-disc">
                <Disc />
              </span>
            )
          )}
          {heading && <h1 className="page-title min-w-0">{title}</h1>}
        </div>
        {description && <p className="sr-only">{description}</p>}
      </div>
      {actions && (
        <div
          className="flex min-h-10 max-w-full min-w-0 flex-wrap items-center gap-2 self-start sm:justify-end"
          data-testid="page-actions"
        >
          {actions}
        </div>
      )}
    </div>
  );
}
