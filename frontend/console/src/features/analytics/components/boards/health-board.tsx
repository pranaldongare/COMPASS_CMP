/**
 * Health: whether the platform's parts work, the codes people sign in with, and
 * what was refused. Each part is judged from figures the tab already holds.
 */
"use client";

import {
  Activity,
  Ban,
  CircleX,
  KeyRound,
  Layers,
  LogIn,
  MailWarning,
  ShieldCheck,
} from "lucide-react";
import * as React from "react";

import {
  type Bullet,
  Bullets,
  ChartPanel,
  ColumnChart,
  Dial,
  MetricTiles,
  number,
  percent,
  slotColor,
  type Standing,
} from "@/components/charts";
import {
  type Board,
  type Draw,
  EveryFigure,
  figureOf,
  less,
  OverTime,
  type Part,
  partBullets,
  Rows,
  targets,
  tile,
  useSplit,
} from "@/features/analytics/components/boards/board";
import { madeOf } from "@/features/analytics/components/boards/scorecard-board";
import { known, line, parts, standing } from "@/features/analytics/measures";
import { eventWords } from "@/features/audit/words";
import type { Figure } from "@/types";

/** More jobs than this waiting, and the workers are behind. */
const BACKED_UP = 500;

/** The parts of the platform, each with its word and how it stands. */
function systems(b: Board): Bullet[] {
  const get = (k: string) => figureOf(b, k);
  const n = (k: string) => known(get(k)) ?? 0;
  const part = (key: string, name: string, text: string, stands: Standing): Bullet[] =>
    get(key)
      ? [
          {
            key,
            name,
            text,
            value: null,
            target: null,
            standing: stands,
            href: b.drill.figure(key),
          },
        ]
      : [];
  const codes = get("health.otp_success_rate");
  const checks = n("health.audit_checks");
  const failed = (key: string, name: string) =>
    part(
      key,
      name,
      n(key) > 0 ? `${n(key)} failed` : "Healthy",
      n(key) > 0 ? "near" : "met",
    );
  return [
    // No check in the period proves nothing either way, so it says so.
    ...part(
      "health.audit_breaks",
      "Audit trail chain",
      n("health.audit_breaks") > 0 ? "Broken" : checks === 0 ? "Not checked" : "Intact",
      n("health.audit_breaks") > 0 ? "missed" : checks === 0 ? "near" : "met",
    ),
    ...part(
      "health.otp_success_rate",
      "Sign-in codes",
      known(codes) === null ? "No codes yet" : `${known(codes)}% entered`,
      codes?.status ? standing(codes.status) : "met",
    ),
    ...failed("health.breach_notice_failures", "Breach notice delivery"),
    ...failed("health.board_mail_failures", "Board report mail"),
    ...failed("health.reports_failed", "Reports"),
    ...failed("health.employee_check_failures", "Employee check"),
    ...part(
      "health.datavault_failing",
      "DataVault sync",
      n("health.datavault_failing") > 0
        ? `${n("health.datavault_failing")} refused`
        : `${n("health.datavault_pending")} waiting`,
      n("health.datavault_failing") > 0 ? "missed" : "met",
    ),
    ...part(
      "health.queue_depth",
      "Workers and queues",
      `${n("health.queue_depth")} waiting`,
      n("health.queue_depth") > BACKED_UP ? "near" : "met",
    ),
  ];
}

/** "MFA failed": that it is about signing in, the card says. */
const failure = (key: string) => eventWords(key.replace(/^auth\./, ""));

/** Codes sent are the ones entered and the ones not. */
function drawnAs(b: Board, f: Figure): Part[] {
  const entered = figureOf(b, "health.otp_verified");
  if (f.key !== "health.otp_requested" || !entered) return madeOf(b, f);
  const [sent, used] = [line(f, b.moments), line(entered, b.moments)];
  return [
    {
      key: "used",
      name: "Entered correctly",
      slot: 1,
      values: sent.map((n, i) => Math.min(n, used[i])),
    },
    { key: "unused", name: "Not entered", slot: 2, values: less(sent, used) },
  ];
}

export function HealthBoard({ board: b }: { board: Board }) {
  const [asked, setAsked] = React.useState("health.otp_requested");
  const flows = useSplit(b, ["health.otp_success_rate"], "flow");
  const events = useSplit(b, ["health.sign_in_failures"], "event");
  const queues = useSplit(b, ["health.queue_depth"], "queue");

  const metrics = [
    tile(b, "health.otp_requested", KeyRound),
    tile(b, "health.sign_in_failures", CircleX),
    tile(b, "health.access_denied", Ban),
    tile(b, "health.audit_checks", ShieldCheck),
  ].filter((m) => m !== null);
  const drawn = figureOf(b, asked) ?? figureOf(b, metrics[0]?.key ?? "");
  const time: Draw | null = drawn
    ? (at) => (
        <OverTime key="time" board={b} figure={drawn} layers={drawnAs(b, drawn)} at={at} />
      )
    : null;

  const all = systems(b);
  const well = all.filter((s) => s.standing === "met").length;
  const now: Draw | null =
    all.length === 0
      ? null
      : (at) => (
          <ChartPanel
            key="systems"
            icon={Activity}
            title="Every part of the platform"
            answer={{ value: `${well} of ${all.length}`, words: "healthy" }}
            {...at}
          >
            <Dial
              className="mx-auto mb-3 max-w-44"
              parts={[{ key: "well", share: well / all.length, color: slotColor(1) }]}
              value={percent(well, all.length)}
            />
            <Bullets rows={all} name="Parts of the platform" empty="" />
          </ChartPanel>
        );

  const rate = flows.of("health.otp_success_rate");
  const codes = partBullets(b, rate, "flow");
  const success: Draw | null =
    codes.length < 2
      ? null
      : (at) => (
          <ChartPanel
            key="codes"
            icon={LogIn}
            title="Codes entered correctly"
            answer={
              known(rate) === null
                ? undefined
                : { value: `${known(rate)}%`, words: "of the codes sent" }
            }
            {...at}
          >
            <Bullets rows={codes} name="Codes entered correctly by flow" empty="" />
          </ChartPanel>
        );

  const failures = parts(events.of("health.sign_in_failures")).rows;
  const tried = failures.reduce((n, r) => n + r.count, 0);
  const refused: Draw | null =
    tried === 0
      ? null
      : (at) => (
          <ChartPanel
            key="refused"
            icon={MailWarning}
            title="Why sign-ins failed"
            answer={{
              value: percent(failures[0].count, tried),
              words: failure(failures[0].key),
            }}
            {...at}
          >
            <ColumnChart
              columns={failures.slice(0, 8).map((r) => ({ ...r, name: failure(r.key) }))}
              total={tried}
              empty="None in this period."
            />
          </ChartPanel>
        );

  const waiting = parts(queues.of("health.queue_depth")).rows;
  const depth = waiting.reduce((n, r) => n + r.count, 0);
  const work: Draw | null =
    depth === 0
      ? null
      : (at) => (
          <ChartPanel
            key="queues"
            icon={Layers}
            title="Work waiting"
            answer={{ value: number(depth), words: "jobs in the queues" }}
            {...at}
          >
            <ColumnChart columns={waiting} total={depth} empty="" />
          </ChartPanel>
        );

  return (
    <>
      <MetricTiles metrics={metrics} value={drawn?.key ?? ""} onChange={setAsked} />
      <Rows
        rows={[
          [time, now],
          [success, refused, targets(b, b.data.metrics)],
          [work],
          [(at) => <EveryFigure key="every" board={b} at={at} />],
        ]}
      />
    </>
  );
}
