/** Data quality: the registers with no gap, and how many records each gap has. */
"use client";

import { Database, ListChecks } from "lucide-react";
import * as React from "react";

import {
  Bullets,
  ChartPanel,
  ColumnChart,
  Dial,
  number,
  percent,
  slotColor,
} from "@/components/charts";
import { useRouter } from "next/navigation";
import {
  type Board,
  bullet,
  type Draw,
  Rows,
  Withheld,
} from "@/features/analytics/components/boards/board";
import { known } from "@/features/analytics/measures";

export function QualityBoard({ board: b }: { board: Board }) {
  const router = useRouter();
  const checks = b.data.metrics.map((f) => ({
    f,
    gaps: known(f) ?? 0,
    // Too few to count is a gap all the same, never a clean check.
    clean: !f.suppressed && (f.value ?? 0) === 0,
  }));
  const clean = checks.filter((c) => c.clean).length;
  const withheld = checks.filter((c) => c.f.suppressed).length;
  const gaps = checks.reduce((n, c) => n + c.gaps, 0);
  const score: Draw = (at) => (
    <ChartPanel
      key="score"
      icon={ListChecks}
      title="Checks with no gap"
      answer={{ value: `${clean} of ${checks.length}`, words: "checks are clean" }}
      {...at}
    >
      <Dial
        className="mx-auto mb-4 max-w-60"
        parts={[{ key: "clean", share: clean / checks.length, color: slotColor(1) }]}
        value={percent(clean, checks.length)}
      />
      <Bullets
        rows={checks.map(({ f, gaps: n, clean: none }) => ({
          ...bullet(b, f),
          text: f.suppressed ? bullet(b, f).text : number(n),
          standing: none ? "met" : bullet(b, f).standing,
        }))}
        name="Checks of the registers"
        empty=""
      />
    </ChartPanel>
  );
  const where: Draw = (at) => (
    <ChartPanel
      key="where"
      icon={Database}
      title="Where the gaps are"
      answer={{
        value: number(gaps),
        words: gaps === 1 ? "record to fix" : "records to fix",
      }}
      aside={<Withheld count={withheld} />}
      {...at}
    >
      <ColumnChart
        columns={checks.map(({ f, gaps: n }) => ({
          key: f.key,
          name: f.title,
          count: n,
          onPick: () => router.push(b.drill.register(f.key) ?? b.drill.figure(f.key)),
        }))}
        total={gaps}
        empty="Nothing is missing."
      />
    </ChartPanel>
  );
  return <Rows rows={[[where, score]]} />;
}
