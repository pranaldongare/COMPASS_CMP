/**
 * The colour a person works in: green, the console's own, or one they choose on
 * their account card (2026-12-24, asked for by the user).
 *
 * A choice turns every green by the same angle, so lightness - and with it the
 * contrast of every word - stays as it was designed. The colours themselves are
 * in styles/console-tints.css, read from `data-tint` on <html>. The name of the
 * colour is kept in this browser only; it says nothing about the person.
 *
 * The sign-in pages, and a browser that cannot turn a colour, stay green.
 */
"use client";

import * as React from "react";

export const TINTS = [
  { key: "green", label: "Green" },
  { key: "teal", label: "Teal" },
  { key: "blue", label: "Blue" },
  { key: "indigo", label: "Indigo" },
  { key: "violet", label: "Violet" },
] as const;

export type Tint = (typeof TINTS)[number]["key"];

const KEY = "cmp-tint";
const DEFAULT: Tint = "green";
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

/** Whether this browser can turn a colour, the test console-tints.css makes. */
export function canTint(): boolean {
  return CSS.supports("color", "oklch(from red l c calc(h + 1))");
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

/** Wears the chosen colour for as long as a signed-in page is on screen. */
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
