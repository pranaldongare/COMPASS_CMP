/**
 * Your work: the reader's own projects, what came of their links, and what they
 * have running.
 */
"use client";

import {
  FileSignature,
  FolderKanban,
  Link2,
  Rocket,
  Ticket,
  Undo2,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";

import {
  ChartPanel,
  Dumbbells,
  MetricTiles,
  percent,
  RadialBars,
} from "@/components/charts";
import { statusLabel } from "@/components/ui/status";
import {
  type Board,
  type Draw,
  EveryFigure,
  figureOf,
  OverTime,
  Rows,
  slotAt,
  tile,
  useSplit,
  Withheld,
} from "@/features/analytics/components/boards/board";
import { madeOf, PartsRing } from "@/features/analytics/components/boards/scorecard-board";
import { shownValue } from "@/features/analytics/format";
import { countOf, known, parts } from "@/features/analytics/measures";

const RUNNING = [
  { key: "mine.projects", name: "Projects" },
  { key: "mine.links_active", name: "Links live" },
  { key: "mine.sites_active", name: "Sites active" },
];

export function WorkBoard({ board: b }: { board: Board }) {
  const router = useRouter();
  const [asked, setAsked] = React.useState("mine.links_opened");
  const stages = useSplit(b, ["mine.projects"], "status");
  const projects = useSplit(b, ["mine.links_opened", "mine.consents_given"], "project");

  const metrics = [
    tile(b, "mine.links_opened", Link2),
    tile(b, "mine.consents_given", FileSignature),
    tile(b, "mine.consents_withdrawn", Undo2),
    tile(b, "mine.tickets_returned", Ticket),
  ].filter((m) => m !== null);
  const drawn = figureOf(b, asked) ?? figureOf(b, metrics[0]?.key ?? "");
  const time: Draw | null = drawn
    ? (at) => (
        <OverTime key="time" board={b} figure={drawn} layers={madeOf(b, drawn)} at={at} />
      )
    : null;

  const state = parts(stages.of("mine.projects")).rows;
  const all = state.reduce((n, r) => n + r.count, 0);
  const standing: Draw | null =
    all === 0
      ? null
      : (at) => (
          <ChartPanel
            key="standing"
            icon={FolderKanban}
            title="Where your projects stand"
            answer={{
              value: percent(state[0].count, all),
              words: statusLabel("project", state[0].key).toLowerCase(),
            }}
            {...at}
          >
            <PartsRing
              rows={state.map((r, i) => {
                const href = b.drill.part("mine.projects", "status", r.key);
                return {
                  ...r,
                  name: statusLabel("project", r.key),
                  slot: slotAt(i),
                  onPick: () => router.push(href),
                };
              })}
              centre="projects"
            />
          </ChartPanel>
        );

  const [openedOf, givenOf] = ["mine.links_opened", "mine.consents_given"].map((k) =>
    projects.of(k),
  );
  const [opened, given] = [parts(openedOf), parts(givenOf)];
  const names = new Map([...opened.rows, ...given.rows].map((r) => [r.key, r.name]));
  const pairs = [...names].map(([key, name]) => ({
    key,
    name,
    from: countOf(openedOf, key),
    to: countOf(givenOf, key),
    href: b.drill.part("mine.projects", "project", key),
  }));
  const [links, consents] = ["mine.links_opened", "mine.consents_given"].map((k) => {
    const f = figureOf(b, k);
    return shownValue(f?.value ?? 0, f?.suppressed ?? false, "count", b.data.threshold);
  });
  const turned: Draw | null =
    pairs.length === 0
      ? null
      : (at) => (
          <ChartPanel
            key="turned"
            icon={Users}
            title="Links opened and consents given"
            answer={{
              value: consents,
              words: `consents from ${links} links opened`,
            }}
            aside={<Withheld count={opened.withheld + given.withheld} />}
            {...at}
          >
            <Dumbbells
              pairs={pairs.slice(0, 10)}
              from="Links opened"
              to="Consents given"
              empty="None in this period."
              lit={b.lit}
              onLit={b.setLit}
            />
          </ChartPanel>
        );

  const running = RUNNING.flatMap((r) => {
    const f = figureOf(b, r.key);
    return f
      ? [
          {
            ...r,
            count: known(f) ?? 0,
            text: f.suppressed
              ? shownValue(null, true, f.unit, b.data.threshold)
              : undefined,
            href: b.drill.part(r.key),
          },
        ]
      : [];
  });
  const live: Draw | null = !running.some((r) => r.count > 0 || r.text)
    ? null
    : (at) => (
        <ChartPanel key="running" icon={Rocket} title="What you have running" {...at}>
          <RadialBars rows={running} empty="Nothing is running." />
        </ChartPanel>
      );

  return (
    <>
      <MetricTiles metrics={metrics} value={drawn?.key ?? ""} onChange={setAsked} />
      <Rows
        rows={[
          [time, standing],
          [turned, live],
          [(at) => <EveryFigure key="every" board={b} at={at} />],
        ]}
      />
    </>
  );
}
