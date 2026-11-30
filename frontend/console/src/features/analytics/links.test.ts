/**
 * Where a click on a figure, or on one part of it, leads (2026-11-30): the
 * register narrowed to what was counted, for the same dates - or nothing,
 * so the chart opens the figure's own page instead.
 */
import { describe, expect, it } from "vitest";

import { drillTarget, figureHref } from "@/features/analytics/links";

const period = { start_date: "2026-11-01", end_date: "2026-11-30" };

describe("drillTarget", () => {
  it("opens the requests received in the period, narrowed to a kind", () => {
    expect(
      drillTarget("rights.received", {
        kind: "count",
        period,
        dim: "type",
        part: "erasure",
      }),
    ).toEqual({
      nav: "requests",
      href: "/requests?from=2026-11-01&to=2026-11-30&type=erasure",
    });
  });

  it("dates a closed figure by the day closed", () => {
    expect(drillTarget("rights.on_time_rate", { kind: "ratio", period })?.href).toBe(
      "/requests?date=closed&from=2026-11-01&to=2026-11-30",
    );
  });

  it("carries no dates for a figure of how things stand", () => {
    expect(drillTarget("rights.overdue", { kind: "snapshot", period })?.href).toBe(
      "/requests?overdue=1",
    );
    expect(
      drillTarget("projects.active", {
        kind: "snapshot",
        period,
        dim: "status",
        part: "approved",
      })?.href,
    ).toBe("/projects?status=approved");
  });

  it("opens breaches of every status for a period's count", () => {
    expect(drillTarget("breach.incidents", { kind: "count", period })?.href).toBe(
      "/breaches?status=all&from=2026-11-01&to=2026-11-30",
    );
    expect(drillTarget("breach.open", { kind: "snapshot", period })?.href).toBe(
      "/breaches?status=open",
    );
  });

  it("names the consents' status where the figure counts one", () => {
    expect(drillTarget("consent.withdrawn", { kind: "count", period })?.href).toBe(
      "/consents?status=withdrawn&from=2026-11-01&to=2026-11-30",
    );
    expect(drillTarget("funnel.declined", { kind: "count", period })?.href).toBe(
      "/consents?status=declined&from=2026-11-01&to=2026-11-30",
    );
  });

  it("opens the retention register by kind", () => {
    expect(
      drillTarget("retention.reviews_closed", {
        kind: "count",
        period,
        dim: "kind",
        part: "validity",
      })?.href,
    ).toBe("/retention?status=closed&kind=validity");
  });

  it("offers nothing where the register cannot show the part", () => {
    expect(
      drillTarget("rights.received", { period, dim: "office", part: "rnd" }),
    ).toBeNull();
    expect(
      drillTarget("rights.received", { period, dim: "type", part: "_other" }),
    ).toBeNull();
    expect(
      drillTarget("breach.duty_on_time_rate", { period, dim: "duty", part: "board" }),
    ).toBeNull();
    expect(drillTarget("nothing.like.this")).toBeNull();
  });
});

describe("figureHref", () => {
  it("opens the figure broken down the way a part was", () => {
    const href = figureHref(
      "breach.duty_on_time_rate",
      { period: "this_quarter", start: "", end: "", office: "", compare: true },
      "management",
      "duty",
    );
    expect(href).toBe(
      "/analytics/figure/breach.duty_on_time_rate?period=this_quarter&dim=duty&from=management",
    );
  });
});
