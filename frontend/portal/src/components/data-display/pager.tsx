/**
 * Paging, the same on every list (2026-12-25): 25 rows to a page until the
 * reader chooses otherwise, and one foot - how many rows, which rows these are,
 * and the pages.
 *
 * The staff console's, for lists that arrive whole: which page this is lives in
 * the address (`useListPage`, url-state.ts), so a reload or Back finds it.
 */
"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import * as React from "react";

/** Rows to a page, everywhere, and what else can be chosen. */
export const PAGE_ROWS = 25;
export const ROW_CHOICES = [10, 15, PAGE_ROWS, 50, 100];

export interface ListPage {
  /** 1 for the first page. */
  page: number;
  goTo: (page: number) => void;
  /** Rows to a page. */
  limit: number;
  setLimit: (rows: number) => void;
}

/** One page of a list, and its foot. */
export function usePaged<T>(
  items: T[],
  at: ListPage,
): { shown: T[]; foot: React.ReactNode } {
  const last = Math.max(1, Math.ceil(items.length / at.limit));
  // Records can leave, and take the last page with them.
  const page = Math.min(at.page, last);
  const shown = items.slice((page - 1) * at.limit, page * at.limit);
  return {
    shown,
    foot: (
      <Pager at={at} page={page} last={last} shown={shown.length} total={items.length} />
    ),
  };
}

/** A list's foot: how many rows to a page, which rows these are, and the pages. */
function Pager({
  at,
  page,
  last,
  shown,
  total,
}: {
  at: ListPage;
  page: number;
  last: number;
  shown: number;
  total: number;
}) {
  const id = React.useId();
  const first = (page - 1) * at.limit + 1;
  // The first page, the ones around this one, and the last.
  const pages = [1, page - 1, page, page + 1, last].filter(
    (n, i, all) => n >= 1 && n <= last && all.indexOf(n) === i,
  );
  return (
    <div
      data-one={last === 1 || undefined}
      className="list-foot flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
        <label htmlFor={id}>Rows per page</label>
        <select
          id={id}
          value={at.limit}
          onChange={(e) => at.setLimit(Number(e.target.value))}
          className="rows-choice select-chevron cursor-pointer appearance-none"
        >
          {ROW_CHOICES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <span className="list-count tabular">
          {first}–{first + shown - 1} of {total} {total === 1 ? "row" : "rows"}
        </span>
      </div>
      <nav aria-label="Pages" className="flex items-center gap-1">
        <button
          type="button"
          className="page-btn page-step"
          aria-label="Previous page"
          disabled={page === 1}
          onClick={() => at.goTo(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        {pages.map((n, i) => (
          <React.Fragment key={n}>
            {i > 0 && n - pages[i - 1] > 1 && (
              <span aria-hidden="true" className="px-1 text-xs text-text-subtle">
                …
              </span>
            )}
            <button
              type="button"
              className="page-btn tabular"
              aria-label={`Page ${n}`}
              aria-current={n === page ? "page" : undefined}
              onClick={() => at.goTo(n)}
            >
              {n}
            </button>
          </React.Fragment>
        ))}
        <button
          type="button"
          className="page-btn page-step"
          aria-label="Next page"
          disabled={page === last}
          onClick={() => at.goTo(page + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
