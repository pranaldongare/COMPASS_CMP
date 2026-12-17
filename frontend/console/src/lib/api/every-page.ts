import type { Page } from "@/types";

/** How many pages of 200 a picker follows before it stops: 2,000 rows. */
export const EVERY_PAGE_CAP = 10;

/**
 * Every page of a register, followed to its end - for a picker that must
 * offer every row, not the newest few. Capped, so a runaway cursor cannot
 * loop for ever; 200 a page is the API's largest.
 */
export async function everyPage<T>(
  list: (filters: Record<string, unknown>) => Promise<Page<T>>,
  sort: string,
  filters: Record<string, unknown> = {},
): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | null | undefined;
  for (let page = 0; page < EVERY_PAGE_CAP; page += 1) {
    const got = await list({ ...filters, sort, limit: 200, cursor: cursor ?? undefined });
    rows.push(...got.items);
    cursor = got.next_cursor;
    if (!cursor) break;
  }
  return rows;
}
