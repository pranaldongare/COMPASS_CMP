/**
 * A list's state is its address: every filter, and the page. A reload, a shared
 * link, or Back from a record finds the same list.
 *
 * Written with the History API, which Next keeps `useSearchParams` in step with,
 * and from `window.location` at the moment of the write, not from the render's
 * copy: two writes in one handler must not undo each other.
 */
"use client";

import { useSearchParams } from "next/navigation";
import * as React from "react";

import { type ListPage, PAGE_ROWS, ROW_CHOICES } from "@/components/data-display/pager";

const PAGE = "page";
/** How many rows a page holds, when the reader has chosen. */
const ROWS = "rows";

function write(change: (params: URLSearchParams) => void): void {
  const url = new URL(window.location.href);
  change(url.searchParams);
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

/** Every one of them in the address, by its name. "" is not set, and is left out.
 *  A change goes back to the first page. */
export function useFilters<Name extends string>(
  names: readonly Name[],
): {
  values: Record<Name, string>;
  set: (name: Name, value: string) => void;
  clear: () => void;
  any: boolean;
} {
  const params = useSearchParams();
  const values = Object.fromEntries(
    names.map((name) => [name, params.get(name) ?? ""]),
  ) as Record<Name, string>;
  return {
    values,
    set: (name, value) =>
      write((p) => {
        if (value) p.set(name, value);
        else p.delete(name);
        p.delete(PAGE);
      }),
    clear: () =>
      write((p) => {
        for (const name of [...names, PAGE]) p.delete(name);
      }),
    any: names.some((name) => values[name] !== ""),
  };
}

/** Which page of the list this is, and how many rows it holds. */
export function useListPage(): ListPage {
  const params = useSearchParams();
  const rows = Number(params.get(ROWS));
  return {
    page: Math.max(1, Math.floor(Number(params.get(PAGE))) || 1),
    limit: ROW_CHOICES.includes(rows) ? rows : PAGE_ROWS,
    goTo: (page) => {
      write((p) => (page > 1 ? p.set(PAGE, String(page)) : p.delete(PAGE)));
      window.scrollTo({ top: 0 });
    },
    setLimit: (next) =>
      write((p) => {
        if (next === PAGE_ROWS) p.delete(ROWS);
        else p.set(ROWS, String(next));
        p.delete(PAGE);
      }),
  };
}

/** The same address with some of it changed: a record opened from a filtered list
 *  keeps the filters, so the way back keeps them too. */
export function useAddress(
  path: string,
): (change: Record<string, string | null>) => string {
  const params = useSearchParams();
  return React.useCallback(
    (change) => {
      const next = new URLSearchParams(params.toString());
      for (const [name, value] of Object.entries(change)) {
        if (value) next.set(name, value);
        else next.delete(name);
      }
      const search = next.toString();
      return search ? `${path}?${search}` : path;
    },
    [params, path],
  );
}
