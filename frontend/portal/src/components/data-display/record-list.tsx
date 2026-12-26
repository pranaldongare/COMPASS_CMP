/**
 * A list of cards, a page of it at a time, with its foot. The list arrives whole;
 * the page it is on is in the address (`useListPage`).
 */
"use client";

import * as React from "react";

import { usePaged } from "@/components/data-display/pager";
import { useListPage } from "@/components/data-display/url-state";

export function RecordList<T>({
  items,
  label,
  keyOf,
  row,
}: {
  items: T[];
  label: string;
  keyOf: (item: T) => string;
  row: (item: T) => React.ReactNode;
}) {
  const { shown, foot } = usePaged(items, useListPage());
  const keys = shown.map(keyOf);
  const [listRef, remember] = useReturnToRow(keys);
  return (
    <div>
      <ul
        ref={listRef}
        aria-label={label}
        className="record-list"
        onClickCapture={(event) => remember(event, keys)}
      >
        {shown.map((item) => (
          <li key={keyOf(item)}>{row(item)}</li>
        ))}
      </ul>
      {foot}
    </div>
  );
}

/**
 * Coming back to a list lands on the row you opened.
 *
 * The URL already brings back the filter and the page; this brings back the
 * place in it. A click inside a row records that row's key for this exact
 * URL, in the tab's session storage; when the list next renders at that URL
 * with that row on it, the row is scrolled into view and its first link
 * focused - so a keyboard user returns to the row they left, not to the top.
 */
const RETURN_KEY = "cmp:list-return";

function useReturnToRow(
  keys: string[],
): [(body: HTMLElement | null) => void, (event: React.MouseEvent, keys: string[]) => void] {
  const ref = React.useRef<HTMLElement | null>(null);
  const setBody = React.useCallback((body: HTMLElement | null) => {
    ref.current = body;
  }, []);
  const joined = keys.join("|");

  React.useEffect(() => {
    if (!joined) return;
    let saved: { url: string; key: string } | null = null;
    try {
      saved = JSON.parse(window.sessionStorage.getItem(RETURN_KEY) ?? "null");
    } catch {
      return;
    }
    const here = `${window.location.pathname}${window.location.search}`;
    if (!saved || saved.url !== here || !joined.split("|").includes(saved.key)) return;
    // Rows are the body's direct children, in the order of the keys.
    const row = ref.current?.children[joined.split("|").indexOf(saved.key)];
    const target = row?.querySelector<HTMLElement>("a, button") ?? null;
    target?.scrollIntoView({ block: "center" });
    target?.focus({ preventScroll: true });
    window.sessionStorage.removeItem(RETURN_KEY);
  }, [joined]);

  const remember = (event: React.MouseEvent, rowKeys: string[]) => {
    const body = ref.current;
    if (!body) return;
    const at = [...body.children].findIndex((row) => row.contains(event.target as Node));
    const key = rowKeys[at];
    if (!key) return;
    try {
      window.sessionStorage.setItem(
        RETURN_KEY,
        JSON.stringify({
          url: `${window.location.pathname}${window.location.search}`,
          key,
        }),
      );
    } catch {
      // Storage refused (private mode, quota): the list still works, it just
      // will not return to the row.
    }
  };

  return [setBody, remember];
}
