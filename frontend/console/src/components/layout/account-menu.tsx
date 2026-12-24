/**
 * The account: a round button with the person's initials, opening their card.
 *
 * The card's head says who is signed in, on the sidebar's colour; below it, what
 * is about the person rather than the page: their profile, the manual, light or
 * dark, the colour they work in, and signing out. The two choices keep the card
 * open, so the page is seen to change behind it. It opens under the button and
 * ends on the same right edge (styles/console-theme.css, `.account`).
 *
 * The console's own. `user-menu.tsx` is shared with the portal, and stays.
 */
"use client";

import { BookOpen, Check, LogOut, Moon, Sun, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { flushSync } from "react-dom";

import { helpHref } from "@/components/layout/help-link";
import { TINTS, canTint, setTint, useTint } from "@/components/layout/tint";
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
  const { me, signOut } = useAuth();
  const { resolved, setTheme } = useTheme();
  const tint = useTint();
  const router = useRouter();
  if (!me) return null;
  const dark = resolved === "dark";
  // In full here, where there is room; a badge elsewhere says "DPO".
  const role = me.role === "dpo" ? "Data Protection Officer" : statusLabel("role", me.role);

  return (
    <div className="account">
      <Menu
        label={`Account menu for ${me.full_name}`}
        triggerClassName="account-button"
        trigger={<span aria-hidden="true">{initials(me.full_name)}</span>}
      >
        <div className="account-head">
          <span aria-hidden="true" className="account-face">
            {initials(me.full_name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="account-name" title={me.full_name}>
              {me.full_name}
            </p>
            {me.email && (
              <p className="account-line" title={me.email}>
                {me.email}
              </p>
            )}
            <p className="account-line account-role">{role}</p>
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
          {canTint() && <Swatches value={tint} />}
          <MenuSeparator />
          <MenuItem onSelect={signOut} icon={LogOut} tone="danger">
            Sign out
          </MenuItem>
        </div>
      </Menu>
    </div>
  );
}

/** The colours, each a menu item so the arrow keys reach it; left and right
 *  move along the row as the eye does. */
function Swatches({ value }: { value: string }) {
  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const all = [...(event.currentTarget.parentElement?.querySelectorAll("button") ?? [])];
    event.preventDefault();
    all[(all.indexOf(event.currentTarget) + step + all.length) % all.length]?.focus();
  }
  return (
    <div role="group" aria-label="Colour" className="account-tints">
      <span aria-hidden="true" className="flex-1">
        Colour
      </span>
      {TINTS.map((t) => (
        <button
          key={t.key}
          type="button"
          role="menuitem"
          tabIndex={-1}
          title={t.label}
          aria-label={t.label}
          aria-current={t.key === value || undefined}
          data-swatch={t.key}
          className="account-tint"
          onClick={() => changeLook(() => setTint(t.key))}
          onKeyDown={onKeyDown}
        >
          <Check aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
