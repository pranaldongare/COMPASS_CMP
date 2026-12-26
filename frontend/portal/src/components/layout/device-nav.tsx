/**
 * The pages used most, one press away, where the sidebar is not in sight
 * (2026-12-26). The same in both apps.
 *
 * - a **phone** has them along the bottom of the screen, where the thumb is: four,
 *   and Menu for the rest;
 * - a **tablet** has them down the left side: seven, each an icon over its name,
 *   with Menu above them;
 * - a **desk** has the sidebar itself, and this is not shown.
 *
 * One list, and styles/devices.css says which of the two it is. Menu opens the
 * sidebar, the same one a desk has: over the bar on a phone, beside the strip on
 * a tablet. What is listed is the caller's, from what the server granted.
 */
"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import * as React from "react";

export interface DeviceNavItem {
  href: string;
  /** One word where there is one: it stands under an icon. */
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** What waits there, over the icon. */
  badge?: React.ReactNode;
}

/** As many as the strip on a tablet has room for; a phone shows the first four. */
export const DEVICE_NAV_MOST = 7;

export function DeviceNav({
  items,
  pathname,
  mark,
  menuOpen,
  onMenu,
}: {
  items: DeviceNavItem[];
  pathname: string;
  /** The product's mark, at the top of a tablet's strip. */
  mark: React.ReactNode;
  menuOpen: boolean;
  onMenu: () => void;
}) {
  const Sign = menuOpen ? X : Menu;
  return (
    <nav aria-label="Most used" className="device-nav no-print">
      <div className="device-mark">{mark}</div>
      <ul>
        {items.slice(0, DEVICE_NAV_MOST).map(({ href, label, icon: Icon, badge }) => {
          const here = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={here ? "page" : undefined}
                className="device-item"
              >
                <span className="device-disc">
                  <span aria-hidden="true">
                    <Icon />
                  </span>
                  {badge}
                </span>
                <span className="device-name">{label}</span>
              </Link>
            </li>
          );
        })}
        <li className="device-menu">
          <button
            type="button"
            className="device-item"
            onClick={onMenu}
            aria-expanded={menuOpen}
            aria-controls="sidebar-nav"
          >
            <span className="device-disc">
              <span aria-hidden="true">
                <Sign />
              </span>
            </span>
            <span className="device-name">{menuOpen ? "Close" : "Menu"}</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
