/**
 * Pickers offer every row, not the newest page (review 2026-12): a project's
 * processor whose source was registered before the latest hundred could not
 * be chosen at all.
 */
import { describe, expect, it } from "vitest";

import { EVERY_PAGE_CAP, everyPage } from "@/lib/api/every-page";
import { listAllSources } from "@/features/registry/api";
import { makePage } from "@/test/fixtures";
import { API, HttpResponse, http, server } from "@/test/server";

describe("everyPage", () => {
  it("follows the cursor to the end, keeping the filters on every page", async () => {
    const seen: Record<string, unknown>[] = [];
    const rows = await everyPage(
      async (filters) => {
        seen.push(filters);
        return filters.cursor === "p2"
          ? makePage(["c"])
          : makePage(["a", "b"], { nextCursor: "p2" });
      },
      "name",
      { status: "active" },
    );
    expect(rows).toEqual(["a", "b", "c"]);
    expect(seen).toEqual([
      { status: "active", sort: "name", limit: 200, cursor: undefined },
      { status: "active", sort: "name", limit: 200, cursor: "p2" },
    ]);
  });

  it("stops at the cap rather than looping on a cursor that never ends", async () => {
    let calls = 0;
    await everyPage(
      async () => {
        calls += 1;
        return makePage([calls], { nextCursor: "again" });
      },
      "name",
    );
    expect(calls).toBe(EVERY_PAGE_CAP);
  });

  it("reaches the API with the filter and the cursor", async () => {
    const asked: string[] = [];
    server.use(
      http.get(`${API}/sources`, ({ request }) => {
        const url = new URL(request.url);
        asked.push(url.search);
        return HttpResponse.json(
          url.searchParams.get("cursor")
            ? makePage([{ source_uuid: "old" }])
            : makePage([{ source_uuid: "new" }], { nextCursor: "c2" }),
        );
      }),
    );
    const rows = await listAllSources({ status: "active" });
    expect(rows.map((s) => s.source_uuid)).toEqual(["new", "old"]);
    expect(asked[0]).toContain("status=active");
    expect(asked[1]).toContain("cursor=c2");
  });
});
