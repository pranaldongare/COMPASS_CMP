/**
 * The colour theme a person reads in: Samsung blue, the portal's own, or one they choose
 * on their account card (2026-12-25, as on the staff console).
 *
 * The themes themselves are in styles/portal-tints.css, read from `data-tint`
 * on <html>. The name of the theme is kept in this browser only; it says nothing
 * about the person. The sign-in and public pages
 * stay Samsung blue.
 */
"use client";

import * as React from "react";

export const TINTS = [
  { key: "samsung", label: "Samsung" },
  { key: "emerald", label: "Emerald" },
  { key: "teal", label: "Teal" },
  { key: "blue", label: "Blue" },
  { key: "indigo", label: "Indigo" },
  { key: "violet", label: "Violet" },
  { key: "plum", label: "Plum" },
  { key: "slate", label: "Slate" },
] as const;

export type Tint = (typeof TINTS)[number]["key"];

const KEY = "cmp-tint-2";
const DEFAULT: Tint = "samsung";
const listeners = new Set<() => void>();
let current: Tint | null = null;

function read(): Tint {
  if (current) return current;
  try {
    const stored = localStorage.getItem(KEY);
    current = TINTS.find((t) => t.key === stored)?.key ?? DEFAULT;
  } catch {
    // Storage blocked by policy: the choice lasts until the page is reloaded.
    current = DEFAULT;
  }
  return current;
}

export function setTint(next: Tint) {
  current = next;
  try {
    if (next === DEFAULT) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    // As above.
  }
  listeners.forEach((tell) => tell());
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
}

export function useTint(): Tint {
  return React.useSyncExternalStore(subscribe, read, () => DEFAULT);
}

/** Wears the chosen theme for as long as a signed-in page is on screen. */
export function useTintOnPage() {
  const tint = useTint();
  React.useLayoutEffect(() => {
    const root = document.documentElement;
    if (tint === DEFAULT) return;
    root.dataset.tint = tint;
    return () => {
      delete root.dataset.tint;
    };
  }, [tint]);
}

/** The same, for a page that is drawn on the server. */
export function TintOnPage() {
  useTintOnPage();
  return null;
}
