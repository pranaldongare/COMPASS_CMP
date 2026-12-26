/**
 * Everything that waits for one person is one list: each thing once, the most
 * urgent first, opening what it is about (2026-12-25).
 */
import { describe, expect, it } from "vitest";

import { byUrgency, dueWords, howMany, spanOf, workOf } from "@/features/dashboard/work";
import type { DashboardData } from "@/types";

const NOW = Date.parse("2026-12-25T09:00:00Z");
const REQUESTS = "Rights requests, soonest due first";

const day = (over: Partial<DashboardData>): DashboardData => ({
  role: "dpo",
  counts: {},
  queues: [],
  recent: [],
  attention: [],
  breaches: [],
  ...over,
});

const pending = {
  key: "pending_approval",
  label: "Projects pending approval",
  count: 1,
  severity: "info" as const,
  href: "/projects?status=pending_approval",
};

describe("workOf", () => {
  it("opens the destination the server gave the row, not its project", () => {
    const [kind] = workOf(
      day({
        queues: [
          {
            name: "Import exceptions",
            items: [
              {
                collection_uuid: "c-1",
                project_uuid: "p-1",
                source_collection_ref: "RUN-7",
                declared_asset_count: 9,
                mapped_asset_count: 4,
                href: "/collections/c-1",
              },
            ],
          },
        ],
      }),
      NOW,
    );
    expect(kind.tasks[0]).toMatchObject({
      href: "/collections/c-1",
      todo: "5 unaccounted for",
    });
  });

  it("names a site by itself, with its project beside it", () => {
    const [kind] = workOf(
      day({
        queues: [
          {
            name: "Sites awaiting a data source",
            items: [{ site_label: "Campus A", project_name: "Gait 2026" }],
          },
        ],
      }),
      NOW,
    );
    expect(kind.tasks[0]).toMatchObject({ name: "Campus A", code: "Gait 2026" });
  });

  it("says a thing once: a count is left out where its records are listed", () => {
    const listed = workOf(
      day({
        queues: [
          {
            name: "Pending Approval",
            items: [{ project_uuid: "p-1", project_name: "Keyboard" }],
          },
        ],
        attention: [pending],
      }),
      NOW,
    );
    expect(listed.map((k) => k.key)).toEqual(["Pending Approval"]);

    const alone = workOf(day({ attention: [{ ...pending, count: 4 }] }), NOW);
    expect(howMany(alone.flatMap((k) => k.tasks))).toBe(4);
  });

  it("keeps the count of a queue the query cut short", () => {
    const kinds = workOf(
      day({
        queues: [
          {
            name: "Pending Approval",
            capped: true,
            items: [{ project_uuid: "p-1", project_name: "Keyboard" }],
          },
        ],
        attention: [{ ...pending, count: 40 }],
      }),
      NOW,
    );
    expect(kinds.map((k) => [k.key, k.more])).toEqual([
      ["Pending Approval", true],
      ["pending_approval", false],
    ]);
  });

  it("puts what is late first, then this week, then what has no date", () => {
    const request = (name: string, due_at: string, overdue = false) => ({
      request_uuid: name,
      subject_name: name,
      due_at,
      overdue,
    });
    const tasks = workOf(
      day({
        queues: [
          {
            name: REQUESTS,
            items: [
              request("Far", "2027-03-23T09:00:00Z"),
              request("Soon", "2026-12-28T09:00:00Z"),
              request("Late", "2026-12-23T09:00:00Z", true),
            ],
          },
        ],
        attention: [pending],
      }),
      NOW,
    )
      .flatMap((k) => k.tasks)
      .sort(byUrgency);
    expect(tasks.map((t) => t.name)).toEqual([
      "Late",
      "Soon",
      "Projects pending approval",
      "Far",
    ]);
    expect(tasks.map(dueWords)).toEqual(["2 days late", "3 days left", "", "88 days left"]);
    expect(tasks.map(spanOf)).toEqual(["late", "7", null, "later"]);
  });
});
