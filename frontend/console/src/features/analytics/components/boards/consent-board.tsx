/**
 * Analytics: how the work goes. From a link to a consent, project by project,
 * what people decided, and how long each step of a request takes.
 */
"use client";

import {
  Eye,
  FileSignature,
  Filter,
  Link2,
  MailCheck,
  MoveRight,
  Timer,
  Undo2,
  UsersRound,
  Vote,
  Waypoints,
} from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";

import {
  Bullets,
  ChartPanel,
  Dumbbells,
  FlowChart,
  Funnel,
  Lollipops,
  MetricTiles,
  number,
  percent,
} from "@/components/charts";
import {
  type Board,
  bullet,
  type Draw,
  EveryFigure,
  figureOf,
  OverTime,
  partBullets,
  Rows,
  tile,
  useSplit,
  Withheld,
} from "@/features/analytics/components/boards/board";
import { madeOf, PartsRing } from "@/features/analytics/components/boards/scorecard-board";
import { countOf, known, parts } from "@/features/analytics/measures";
import { shownValue } from "@/features/analytics/format";

/** What this tab's charts read that is another tab's: the scorecard's consents
 *  and the last of a request's steps. */
export const BORROWED = [
  "consent.given",
  "consent.withdrawn",
  "consent.partial",
  "rights.median_days_to_close",
];

const STEPS = [
  "rights.median_days_to_acknowledge",
  "rights.median_days_to_verify",
  "rights.median_days_to_respond",
  "rights.median_days_to_close",
];

const DECIDED = [
  { key: "full", name: "Given in full" },
  { key: "part", name: "Given in part" },
  { key: "withdrawn", name: "Withdrawn" },
];

export function ConsentBoard({ board: b }: { board: Board }) {
  const router = useRouter();
  const [asked, setAsked] = React.useState("funnel.links_opened");
  const [end, setEnd] = React.useState<string | null>(null);
  const projects = useSplit(
    b,
    ["funnel.links_opened", "consent.given", "consent.partial", "consent.withdrawn"],
    "project",
  );
  const channels = useSplit(b, ["delivery.notice_rate"], "channel");
  const categories = useSplit(b, ["hr.consents"], "category");

  const metrics = [
    tile(b, "funnel.links_opened", Link2),
    tile(b, "funnel.notices_served", Eye),
    tile(b, "consent.given", FileSignature),
    tile(b, "consent.withdrawn", Undo2),
  ].filter((m) => m !== null);
  const drawn = figureOf(b, asked) ?? figureOf(b, metrics[0]?.key ?? "");
  const count = (key: string) => known(figureOf(b, key)) ?? 0;
  const tooFew = (...keys: string[]) => keys.some((k) => figureOf(b, k)?.suppressed);
  /** What is shown for a count that is withheld, or nothing to replace. */
  const text = (key: string) =>
    tooFew(key) ? shownValue(null, true, "count", b.data.threshold) : undefined;
  const go = (href: string | null) => (href ? () => router.push(href) : undefined);

  const time: Draw | null = drawn
    ? (at) => (
        <OverTime key="time" board={b} figure={drawn} layers={madeOf(b, drawn)} at={at} />
      )
    : null;

  const [opened, shown, given, partial, declined, withdrawn] = [
    "funnel.links_opened",
    "funnel.notices_served",
    "consent.given",
    "consent.partial",
    "funnel.declined",
    "consent.withdrawn",
  ].map(count);
  // One of them withheld, and a share of the rest would be a wrong one.
  const answers: Draw | null =
    given + declined === 0 || tooFew("consent.given", "consent.partial", "funnel.declined")
      ? null
      : (at) => (
          <ChartPanel
            key="answers"
            icon={Vote}
            title="How people answered"
            answer={{ value: percent(given, given + declined), words: "gave consent" }}
            {...at}
          >
            <PartsRing
              rows={[
                {
                  key: "full",
                  name: "Given in full",
                  count: Math.max(0, given - partial),
                  slot: 1 as const,
                  onPick: go(b.drill.part("consent.given")),
                },
                {
                  key: "part",
                  name: "Given in part",
                  count: partial,
                  slot: 2 as const,
                  onPick: go(b.drill.part("consent.partial")),
                },
                {
                  key: "declined",
                  name: "Declined",
                  count: declined,
                  slot: 3 as const,
                  onPick: go(b.drill.part("funnel.declined")),
                },
              ].filter((r) => r.count > 0)}
              centre="answers"
            />
          </ChartPanel>
        );

  const by = (key: string) => parts(projects.of(key));
  const at = (key: string, project: string) =>
    by(key).rows.find((r) => r.key === project)?.count ?? 0;
  const agreed = by("consent.given");
  const names = [
    ...new Map(
      [
        ...by("funnel.links_opened").rows,
        ...agreed.rows,
        ...by("consent.withdrawn").rows,
      ].map((r) => [r.key, r.name]),
    ),
  ].map(([key, name]) => ({ key, name }));
  const decided = (project: string, what: string) =>
    what === "withdrawn"
      ? at("consent.withdrawn", project)
      : what === "part"
        ? at("consent.partial", project)
        : Math.max(0, at("consent.given", project) - at("consent.partial", project));
  const flowing = names
    .filter((p) => DECIDED.some((d) => decided(p.key, d.key) > 0))
    .sort((x, y) => at("consent.given", y.key) - at("consent.given", x.key));
  const flow: Draw | null =
    flowing.length < 2
      ? null
      : (place) => (
          <ChartPanel
            key="flow"
            icon={Waypoints}
            title="What people decided, by project"
            answer={{
              value: number(
                flowing.reduce(
                  (n, p) => n + DECIDED.reduce((m, d) => m + decided(p.key, d.key), 0),
                  0,
                ),
              ),
              words: `decisions in ${flowing.length} projects`,
            }}
            aside={
              <Withheld
                count={
                  agreed.withheld +
                  by("consent.partial").withheld +
                  by("consent.withdrawn").withheld
                }
              />
            }
            {...place}
          >
            {/* Room for a name of two lines beside each end. */}
            <div className="flex min-h-104 flex-1 flex-col">
              <FlowChart
                left={flowing.slice(0, 9).map((p) => ({
                  ...p,
                  onPick: go(b.drill.figure("consent.given", "project")),
                }))}
                right={DECIDED}
                count={decided}
                name="Decisions in each project"
                one="decision"
                many="decisions"
                lit={{ left: b.lit ?? undefined, right: end ?? undefined }}
                onLit={(on) => {
                  b.setLit(on?.left ?? null);
                  setEnd(on?.right ?? null);
                }}
                onPick={() => undefined}
                empty="None in this period."
              />
            </div>
          </ChartPanel>
        );

  /** A share only of the step before it, and only where it is a part of it. */
  const carried = (n: number, of: number) =>
    of > 0 && n <= of ? percent(n, of) : undefined;
  const funnel: Draw | null =
    opened + shown + given === 0 && !tooFew("consent.given")
      ? null
      : (place) => (
          <ChartPanel
            key="funnel"
            icon={Filter}
            title="From link to consent"
            answer={
              shown > 0 && given <= shown && !tooFew("consent.given")
                ? { value: percent(given, shown), words: "of notices shown were agreed to" }
                : undefined
            }
            {...place}
          >
            <Funnel
              steps={[
                {
                  key: "opened",
                  name: "Links opened",
                  count: opened,
                  href: b.drill.part("funnel.links_opened"),
                },
                {
                  key: "shown",
                  name: "Notices shown",
                  count: shown,
                  carried: carried(shown, opened),
                  href: b.drill.figure("funnel.notices_served"),
                },
                {
                  key: "given",
                  name: "Consents given",
                  count: given,
                  text: text("consent.given"),
                  carried: tooFew("consent.given") ? undefined : carried(given, shown),
                  href: b.drill.part("consent.given"),
                },
                {
                  key: "withdrawn",
                  name: "Withdrawn",
                  count: withdrawn,
                  text: text("consent.withdrawn"),
                  carried: tooFew("consent.given", "consent.withdrawn")
                    ? undefined
                    : carried(withdrawn, given),
                  href: b.drill.part("consent.withdrawn"),
                },
              ]}
              empty="None in this period."
            />
          </ChartPanel>
        );

  const turned = names
    .map((p) => ({
      ...p,
      from: at("funnel.links_opened", p.key),
      to: countOf(projects.of("consent.given"), p.key),
      href: b.drill.figure("funnel.links_opened", "project"),
    }))
    .sort((x, y) => y.from - (y.to ?? 0) - (x.from - (x.to ?? 0)) || y.from - x.from);
  const conversion: Draw | null =
    turned.length < 2
      ? null
      : (place) => (
          <ChartPanel
            key="conversion"
            icon={MoveRight}
            title="Links opened and consents given"
            answer={{
              value: text("consent.given") ?? number(given),
              words: `consents from ${number(opened)} links opened`,
            }}
            {...place}
          >
            <Dumbbells
              pairs={turned.slice(0, 10)}
              from="Links opened"
              to="Consents given"
              empty="None in this period."
              lit={b.lit}
              onLit={b.setLit}
            />
          </ChartPanel>
        );

  const steps = STEPS.flatMap((k) => figureOf(b, k) ?? []);
  const reached = steps.filter((f) => known(f) !== null);
  const speed: Draw | null =
    steps.length === 0
      ? null
      : (place) => (
          <ChartPanel
            key="speed"
            icon={Timer}
            title="How long a request takes"
            answer={
              reached.length > 0
                ? {
                    value: bullet(b, reached[reached.length - 1]).text,
                    words: reached[reached.length - 1].title
                      .replace("Median days to", "to")
                      .toLowerCase(),
                  }
                : undefined
            }
            {...place}
          >
            <Bullets
              rows={steps.map((f) => ({
                ...bullet(b, f),
                name: f.title.replace("Median days to ", "To "),
              }))}
              name="Days from receipt to each step"
              empty=""
            />
          </ChartPanel>
        );

  const sent = partBullets(b, channels.of("delivery.notice_rate"), "channel");
  const delivery: Draw | null =
    sent.length === 0
      ? null
      : (place) => (
          <ChartPanel
            key="delivery"
            icon={MailCheck}
            title="Breach notices delivered"
            {...place}
          >
            <Bullets rows={sent} name="Breach notices delivered by channel" empty="" />
          </ChartPanel>
        );
  const hr = parts(categories.of("hr.consents")).rows;
  const category: Draw | null =
    hr.length === 0
      ? null
      : (place) => (
          <ChartPanel key="hr" icon={UsersRound} title="HR consents by category" {...place}>
            <Lollipops people={hr.slice(0, 8)} empty="None in this period." />
          </ChartPanel>
        );

  return (
    <>
      <MetricTiles metrics={metrics} value={drawn?.key ?? ""} onChange={setAsked} />
      <Rows
        rows={[
          [time, answers],
          [flow, funnel],
          [conversion, speed],
          [category, delivery],
          [(place) => <EveryFigure key="every" board={b} at={place} />],
        ]}
      />
    </>
  );
}
