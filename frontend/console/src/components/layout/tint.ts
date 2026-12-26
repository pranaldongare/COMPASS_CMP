/**
 * The colour theme a person works in: Blue, the console's own (2026-12-26, the user's
 * choice), or one they choose on their account card.
 *
 * The themes themselves are in styles/console-tints.css and console-mint.css, read from
 * `data-tint` on <html>. The server writes Blue there (app/layout.tsx), so a page opens in
 * it, and the pages outside the frame - sign-in, the public ones - stay in it. Samsung is
 * the ground the others are laid over, so it is the page without the attribute.
 * The name of the theme is kept in this browser only; it says nothing about the person.
 */
"use client";

import * as React from "react";

export const TINTS = [
  { key: "blue", label: "Blue" },
  { key: "samsung", label: "Samsung" },
  { key: "mint", label: "Mint" },
  { key: "emerald", label: "Emerald" },
  { key: "teal", label: "Teal" },
  { key: "indigo", label: "Indigo" },
  { key: "violet", label: "Violet" },
  { key: "plum", label: "Plum" },
  { key: "slate", label: "Slate" },
] as const;

export type Tint = (typeof TINTS)[number]["key"];

const KEY = "cmp-tint-2";
/** The same word as `data-tint` in app/layout.tsx. */
const DEFAULT: Tint = "blue";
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
    if (tint === "samsung") delete root.dataset.tint;
    else root.dataset.tint = tint;
    return () => {
      root.dataset.tint = DEFAULT;
    };
  }, [tint]);
}

/** The same, for a page that is drawn on the server. */
export function TintOnPage() {
  useTintOnPage();
  return null;
}
