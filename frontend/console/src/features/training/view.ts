/**
 * How a person likes to see their course - cards or a list, and in which order -
 * kept in this browser beside their progress. Storage that is missing or blocked
 * is not an error: the choice then lasts until the page is left.
 */
"use client";

import * as React from "react";

export const VIEWS = ["cards", "list"] as const;
export type View = (typeof VIEWS)[number];

export const ORDERS = ["course", "todo", "short"] as const;
export type Order = (typeof ORDERS)[number];

const chosen = new Map<string, string>();
const listeners = new Set<() => void>();

function read(key: string): string | null {
  const known = chosen.get(key);
  if (known !== undefined) return known;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function subscribe(tell: () => void): () => void {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
}

/** One of `options`, the first until another is chosen. */
function useChoice<T extends string>(
  name: string,
  options: readonly T[],
): [T, (next: T) => void] {
  const key = `cmp.training.${name}`;
  const stored = React.useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const choose = (next: T) => {
    chosen.set(key, next);
    try {
      window.localStorage.setItem(key, next);
    } catch {
      // Not remembered; it still applies now.
    }
    listeners.forEach((tell) => tell());
  };
  return [options.find((o) => o === stored) ?? options[0], choose];
}

export const useView = () => useChoice("view", VIEWS);
export const useOrder = () => useChoice("order", ORDERS);
