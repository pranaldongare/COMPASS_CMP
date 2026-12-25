/**
 * Paging, the same on every list (2026-12-25): 25 rows to a page until the
 * reader chooses otherwise, and one foot - how many rows, which rows these are,
 * and the pages.
 *
 * Where a list is comes from a `PageStack`: `useCursorStack` keeps it in the
 * address, for a page's own list; `useLocalStack` keeps it here, for a list
 * inside a record or one whose filters are not in the address either.
 */
"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft } from "lucide-react";
import * as React from "react";

/** Rows to a page, everywhere, and what else can be chosen. */
export const PAGE_ROWS = 25;
export const ROW_CHOICES = [10, 15, PAGE_ROWS, 50, 100];

export interface PageStack {
  cursor: string | undefined;
  canGoBack: boolean;
  /** 1 for the first page: how many pages back the cursor stack goes, plus one. */
  page: number;
  next: (cursor: string | null) => void;
  back: () => void;
  /** To a page already passed through: a cursor list knows the way back only. */
  goTo: (page: number) => void;
  reset: () => void;
  /** Rows to a page: what the query asks for. */
  limit: number;
  setLimit: (rows: number) => void;
}

/** Paging kept in the component. It belongs to one set of filters: any change
 *  to them starts again at the first page. */
export function useLocalStack(filters = ""): PageStack {
  const [at, setAt] = React.useState<{
    filters: string;
    cursors: (string | undefined)[];
    limit: number;
  }>({ filters, cursors: [undefined], limit: PAGE_ROWS });
  const cursors = at.filters === filters ? at.cursors : [undefined];
  const turn = (next: (string | undefined)[], limit = at.limit) =>
    setAt({ filters, cursors: next, limit });
  return {
    cursor: cursors[cursors.length - 1],
    canGoBack: cursors.length > 1,
    page: cursors.length,
    next: (cursor) => turn([...cursors, cursor ?? undefined]),
    back: () => turn(cursors.slice(0, -1)),
    goTo: (page) => turn(cursors.slice(0, page)),
    reset: () => turn([undefined]),
    limit: at.limit,
    setLimit: (rows) => turn([undefined], rows),
  };
}

/** One page of a list that arrives whole, and its foot. */
export function usePaged<T>(
  items: T[],
  stack: PageStack,
): { shown: T[]; foot: React.ReactNode } {
  const { page, limit, goTo } = stack;
  const last = Math.max(1, Math.ceil(items.length / limit));
  // Records can leave, and take the last page with them.
  const at = Math.min(page, last);
  const past = items.length > 0 && page > last;
  React.useEffect(() => {
    if (past) goTo(last);
  });
  const shown = items.slice((at - 1) * limit, at * limit);
  return {
    shown,
    foot: (
      <Pager
        stack={stack}
        shown={shown.length}
        total={items.length}
        hasNext={at < last}
        onNext={() => stack.next(String(at + 1))}
      />
    ),
  };
}

/**
 * A list's foot: how many rows to a page, which rows these are, and the pages.
 *
 * The lists are cursor-paginated, so only the pages already passed through and
 * the next one can be opened; those are the numbers shown.
 */
export function Pager({
  stack,
  shown,
  total,
  hasNext,
  onNext,
  refreshing = false,
}: {
  stack: PageStack;
  shown: number;
  total: number | null;
  hasNext: boolean;
  onNext: () => void;
  refreshing?: boolean;
}) {
  const id = React.useId();
  const { page, limit } = stack;
  const first = (page - 1) * limit + 1;
  // The first page, then the ones around this one.
  const pages = [1, page - 1, page, ...(hasNext ? [page + 1] : [])].filter(
    (n, i, all) => n >= 1 && all.indexOf(n) === i,
  );
  const choices = ROW_CHOICES.includes(limit) ? ROW_CHOICES : [limit, ...ROW_CHOICES];
  return (
    <div className="list-foot flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
        <label htmlFor={id}>Rows per page</label>
        <select
          id={id}
          value={limit}
          onChange={(e) => stack.setLimit(Number(e.target.value))}
          className="rows-choice select-chevron cursor-pointer appearance-none"
        >
          {choices.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <span className="tabular">
          {first}–{first + shown - 1}
          {total != null && <> of {total}</>} {total === 1 ? "row" : "rows"}
        </span>
        {refreshing && (
          <span className="inline-flex items-center gap-1.5 text-accent-text">
            <span
              className="size-1.5 animate-pulse rounded-full bg-accent"
              aria-hidden="true"
            />
            refreshing
          </span>
        )}
      </div>
      <nav aria-label="Pages" className="flex items-center gap-1">
        <button
          type="button"
          className="page-btn page-step"
          aria-label="First page"
          disabled={!stack.canGoBack}
          onClick={stack.reset}
        >
          <ChevronsLeft aria-hidden="true" />
        </button>
        <button
          type="button"
          className="page-btn page-step"
          aria-label="Previous page"
          disabled={!stack.canGoBack}
          onClick={stack.back}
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
              onClick={() => {
                if (n > page) onNext();
                else if (n < page) stack.goTo(n);
              }}
            >
              {n}
            </button>
          </React.Fragment>
        ))}
        <button
          type="button"
          className="page-btn page-step"
          aria-label="Next page"
          disabled={!hasNext}
          onClick={onNext}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
