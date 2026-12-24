/**
 * The account: a round button with the person's initials, opening their card.
 *
 * The card's head says who is signed in - name, address and role - on the
 * sidebar's green; below it, what is about the person rather than the page:
 * their profile, the manual, the theme, and signing out. It opens under the
 * button and ends on the same right edge (styles/console-theme.css, `.account`).
 *
 * The console's own. `user-menu.tsx` is shared with the portal, and stays.
 */
"use client";

import { BookOpen, LogOut, Moon, Sun, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";

import { helpHref } from "@/components/layout/help-link";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/menu";
import { statusLabel } from "@/components/ui/status";
import { initials } from "@/lib/format";
import { useAuth, useTheme } from "@/providers";

export function AccountMenu() {
  const { me, signOut } = useAuth();
  const { resolved, setTheme } = useTheme();
  const router = useRouter();
  if (!me) return null;
  const next = resolved === "dark" ? "light" : "dark";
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
            <p className="truncate text-[0.9375rem] leading-5 font-black text-[var(--rail-name)]">
              {me.full_name}
            </p>
            {me.email && (
              <p
                className="truncate text-xs leading-[1.125rem] text-[var(--rail-text)]"
                title={me.email}
              >
                {me.email}
              </p>
            )}
            <p className="account-role">{role}</p>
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
          <MenuItem onSelect={() => setTheme(next)} icon={resolved === "dark" ? Sun : Moon}>
            Switch to {next} theme
          </MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={signOut} icon={LogOut} tone="danger">
            Sign out
          </MenuItem>
        </div>
      </Menu>
    </div>
  );
}
