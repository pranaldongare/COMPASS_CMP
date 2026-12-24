/**
 * The account: a round button with the person's initials, opening their card.
 *
 * The card's head says who is signed in, on the sidebar's colour; below it, what
 * is about the person rather than the page: their profile, the manual, light or
 * dark, their colour theme, and signing out. The themes are a second page of the
 * same card, so the first stays short. Choosing a look keeps the card open, and
 * the page is seen to change behind it. It opens under the button and ends on
 * the same right edge (styles/console-theme.css, `.account`).
 *
 * The console's own. `user-menu.tsx` is shared with the portal, and stays.
 */
"use client";

import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Moon,
  Sun,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { flushSync } from "react-dom";

import { helpHref } from "@/components/layout/help-link";
import { TINTS, setTint, useTint } from "@/components/layout/tint";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/menu";
import { statusLabel } from "@/components/ui/status";
import { initials } from "@/lib/format";
import { useAuth, useTheme } from "@/providers";

/** The page fades from one look to the next, where the browser can and the
 *  person has not asked for less movement. */
function changeLook(change: () => void) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || !("startViewTransition" in document)) change();
  else document.startViewTransition(() => flushSync(change));
}

export function AccountMenu() {
  const { me } = useAuth();
  if (!me) return null;
  return (
    <div className="account">
      <Menu
        label={`Account menu for ${me.full_name}`}
        triggerClassName="account-button"
        trigger={<span aria-hidden="true">{initials(me.full_name)}</span>}
      >
        <Card />
      </Menu>
    </div>
  );
}

/** What the menu holds. It is mounted when the menu opens, so it always opens on
 *  its first page. */
function Card() {
  const [page, setPage] = React.useState<"account" | "themes">("account");
  const themesRow = React.useRef<HTMLButtonElement>(null);
  if (page === "themes") {
    return (
      <Themes
        onBack={() => {
          flushSync(() => setPage("account"));
          themesRow.current?.focus();
        }}
      />
    );
  }
  return <Account themesRow={themesRow} onThemes={() => setPage("themes")} />;
}

function Account({
  themesRow,
  onThemes,
}: {
  themesRow: React.Ref<HTMLButtonElement>;
  onThemes: () => void;
}) {
  const { me, signOut } = useAuth();
  const { resolved, setTheme } = useTheme();
  const tint = useTint();
  const router = useRouter();
  if (!me) return null;
  const dark = resolved === "dark";
  // In full here, where there is room; a badge elsewhere says "DPO".
  const role = me.role === "dpo" ? "Data Protection Officer" : statusLabel("role", me.role);

  return (
    <>
      <div className="account-head">
        <span aria-hidden="true" className="account-face">
          {initials(me.full_name)}
        </span>
        {/* One width for the three lines; a longer one ends in dots, and is
            read in full under the pointer. */}
        <div className="account-who">
          <p className="account-name" title={me.full_name}>
            {me.full_name}
          </p>
          {me.email && <p title={me.email}>{me.email}</p>}
          <p className="account-role" title={role}>
            {role}
          </p>
        </div>
      </div>
      <div className="account-list">
        {me.nav.includes("profile") && (
          <MenuItem href="/account" icon={UserRound}>
            My profile
          </MenuItem>
        )}
        <MenuItem onSelect={() => router.push(helpHref())} icon={BookOpen}>
          Help manual
        </MenuItem>
        <MenuSeparator />
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          className="account-choice"
          aria-label={`Switch to ${dark ? "light" : "dark"} theme`}
          onClick={() => changeLook(() => setTheme(dark ? "light" : "dark"))}
        >
          <span className="min-w-0 flex-1">Dark theme</span>
          <span aria-hidden="true" className="account-switch" data-on={dark || undefined}>
            <span>{dark ? <Moon /> : <Sun />}</span>
          </span>
        </button>
        <button
          ref={themesRow}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className="account-choice"
          onClick={onThemes}
        >
          <span className="min-w-0 flex-1">Colour theme</span>
          <span className="account-now">
            <span aria-hidden="true" data-tint={tint} className="theme-dot" />
            {TINTS.find((t) => t.key === tint)?.label}
          </span>
          <ChevronRight aria-hidden="true" />
        </button>
        <MenuSeparator />
        <MenuItem onSelect={signOut} icon={LogOut} tone="danger">
          Sign out
        </MenuItem>
      </div>
    </>
  );
}

/** Circles in a row, as `.theme-grid` lays them. */
const ACROSS = 4;
const STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowLeft: -1,
  ArrowDown: ACROSS,
  ArrowUp: -ACROSS,
};

/** The colour themes, each a circle of its own colours. */
function Themes({ onBack }: { onBack: () => void }) {
  const tint = useTint();
  const back = React.useRef<HTMLButtonElement>(null);
  const grid = React.useRef<HTMLDivElement>(null);

  // Start on the theme in use, as the menu starts on its first row.
  React.useEffect(() => {
    grid.current?.querySelector<HTMLElement>("[aria-current]")?.focus();
  }, []);

  // The arrows move as the eye does; up from the first row is the way back.
  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const tiles = [...(grid.current?.querySelectorAll("button") ?? [])];
    const to = tiles.indexOf(event.currentTarget) + step;
    (to < 0 ? back.current : tiles[to])?.focus();
  }

  return (
    <div className="account-list account-themes">
      <button
        ref={back}
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="account-back"
        aria-label="Colour theme, back to your account"
        onClick={onBack}
      >
        <ChevronLeft aria-hidden="true" />
        <span>Colour theme</span>
      </button>
      <div ref={grid} role="group" aria-label="Colour theme" className="theme-grid">
        {TINTS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="menuitem"
            tabIndex={-1}
            aria-current={t.key === tint || undefined}
            data-tint={t.key}
            className="theme-tile"
            onClick={() => changeLook(() => setTint(t.key))}
            onKeyDown={onKeyDown}
          >
            <span aria-hidden="true" className="theme-dot">
              <Check />
            </span>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
