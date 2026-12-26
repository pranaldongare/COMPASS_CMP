/**
 * What goes from one side to the other: a ribbon between two things as thick as
 * they share. Pointing at either end, or at a ribbon, lights what belongs to it.
 */
"use client";

import * as React from "react";

import { NoData, number, TIP } from "@/components/charts/panel";
import { fitWords, LETTER, useSize } from "@/components/charts/size";
import { cn } from "@/lib/format";

export interface FlowEnd {
  key: string;
  name: string;
  picked?: boolean;
  onPick?: () => void;
}

const GAP = 6;
/** The least an end takes, so its name can be read. */
const LEAST = 22;
const BAR = 8;

/** The most a unit can be worth, for a side to fit its height. */
function worth(counts: number[], height: number): number {
  const room = height - GAP * (counts.length - 1);
  let [low, high] = [0, room / counts.reduce((n, c) => n + c, 0)];
  for (let i = 0; i < 30; i += 1) {
    const mid = (low + high) / 2;
    if (counts.reduce((n, c) => n + Math.max(LEAST, c * mid), 0) > room) high = mid;
    else low = mid;
  }
  return low;
}

/** Where each end stands: its slot, spread over the height. */
function stand(counts: number[], unit: number, height: number) {
  const slots = counts.map((c) => Math.max(LEAST, c * unit));
  const free = height - slots.reduce((n, s) => n + s, 0);
  const gap = counts.length > 1 ? free / (counts.length - 1) : 0;
  const lead = counts.length > 1 ? 0 : free / 2;
  return slots.map((slot, i) => ({
    top: lead + slots.slice(0, i).reduce((n, s) => n + s + gap, 0),
    slot,
  }));
}

export function FlowChart({
  left,
  right,
  count,
  name,
  one,
  many,
  lit,
  onLit,
  onPick,
  empty,
}: {
  left: FlowEnd[];
  right: FlowEnd[];
  count: (left: string, right: string) => number;
  /** What the chart is of, for a screen reader. */
  name: string;
  one: string;
  many: string;
  /** The end the page is pointing at, here or in another chart. */
  lit: { left?: string; right?: string } | null;
  onLit: (lit: { left?: string; right?: string } | null) => void;
  /** Asks for both ends; absent for a pair that cannot be asked for. */
  onPick: (left: string, right: string) => (() => void) | undefined;
  empty: string;
}) {
  const host = React.useRef<HTMLDivElement>(null);
  const { w, h } = useSize(host);
  const [over, setOver] = React.useState<{ l: string; r: string } | null>(null);

  const sum = (counts: number[]) => counts.reduce((n, c) => n + c, 0);
  const from = left
    .map((l) => ({ ...l, count: sum(right.map((r) => count(l.key, r.key))) }))
    .filter((l) => l.count > 0);
  const to = right
    .map((r) => ({ ...r, count: sum(left.map((l) => count(l.key, r.key))) }))
    .filter((r) => r.count > 0);
  if (from.length === 0) return <NoData>{empty}</NoData>;

  // A phone has room for the names, not for their numbers too.
  const tight = w < 460;
  const label = tight ? 100 : w < 640 ? 148 : 184;
  const [x0, x1] = [label + BAR, w - label - BAR];
  const [fromCounts, toCounts] = [from.map((l) => l.count), to.map((r) => r.count)];
  const unit = h > 0 ? Math.min(worth(fromCounts, h), worth(toCounts, h)) : 0;
  const [a, b] = [stand(fromCounts, unit, h), stand(toCounts, unit, h)];
  // A bar is as tall as its count, in the middle of its slot.
  const head = (side: { top: number; slot: number }[], counts: number[], i: number) =>
    side[i].top + (side[i].slot - counts[i] * unit) / 2;

  const ribbons = from.flatMap((l, i) =>
    to.map((r, j) => {
      const n = count(l.key, r.key);
      const y0 =
        head(a, fromCounts, i) +
        unit * sum(to.slice(0, j).map((other) => count(l.key, other.key)));
      const y1 =
        head(b, toCounts, j) +
        unit * sum(from.slice(0, i).map((other) => count(other.key, r.key)));
      return { l, r, n, y0, y1, thick: Math.max(1.5, n * unit) };
    }),
  );
  const isLit = (l: string, r: string) =>
    over
      ? over.l === l && over.r === r
      : Boolean(
          lit &&
          (lit.left || lit.right) &&
          (!lit.left || lit.left === l) &&
          (!lit.right || lit.right === r),
        );
  const pointing =
    over !== null ||
    from.some((l) => l.key === lit?.left) ||
    to.some((r) => r.key === lit?.right);
  const on = over && ribbons.find((r) => r.l.key === over.l && r.r.key === over.r);
  const middle = (x0 + x1) / 2;

  const end = (e: FlowEnd & { count: number }, side: "left" | "right", i: number) => {
    const at = side === "left" ? a[i] : b[i];
    const dim =
      pointing &&
      !(over
        ? over.l === e.key || over.r === e.key
        : ribbons.some(
            (r) =>
              r.n > 0 &&
              r[side === "left" ? "l" : "r"].key === e.key &&
              isLit(r.l.key, r.r.key),
          ));
    // Cut here and not by the stylesheet: a browser leaves the dots out of text
    // that is set to the right.
    const shown = fitWords(
      e.name,
      label - (tight ? 16 : 22 + LETTER * number(e.count).length),
      Math.max(1, Math.min(3, Math.floor((at.slot + 4) / 14))),
    );
    const words = (
      <span
        className={cn(
          "flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-0.5",
          e.picked && "bg-accent-subtle",
          e.onPick &&
            "group-hover:bg-surface-hover group-focus-visible:ring-2 group-focus-visible:ring-[var(--accent-border)]",
        )}
      >
        <span
          className="min-w-0 leading-[1.15] text-text"
          title={shown === e.name ? undefined : e.name}
        >
          {shown}
        </span>
        <span
          className={cn(
            "tabular shrink-0 font-semibold text-text-muted",
            tight && "sr-only",
          )}
        >
          {number(e.count)}
        </span>
      </span>
    );
    const box = cn(
      "group absolute flex items-center text-2xs transition-opacity",
      side === "left" ? "left-0 justify-end text-right" : "right-0 text-left",
      dim && "opacity-40",
    );
    const style = { top: at.top, height: at.slot, width: label - 4 };
    const point = {
      onPointerEnter: () => onLit({ [side]: e.key }),
      onPointerLeave: () => onLit(null),
      onFocus: () => onLit({ [side]: e.key }),
      onBlur: () => onLit(null),
    };
    return e.onPick ? (
      <button
        key={`${side}-${e.key}`}
        type="button"
        aria-pressed={Boolean(e.picked)}
        onClick={e.onPick}
        className={cn(box, "cursor-pointer outline-none")}
        style={style}
        {...point}
      >
        {words}
      </button>
    ) : (
      <span key={`${side}-${e.key}`} className={box} style={style} {...point}>
        {words}
      </span>
    );
  };

  return (
    <div ref={host} className="relative min-h-80 flex-1">
      {w > 0 && h > 0 && (
        <>
          <svg
            width={w}
            height={h}
            aria-hidden="true"
            className="chart-wipe absolute inset-0"
            onPointerLeave={() => setOver(null)}
          >
            {ribbons.map((r) => {
              if (r.n === 0) return null;
              const pick = onPick(r.l.key, r.r.key);
              const on = isLit(r.l.key, r.r.key);
              return (
                <path
                  key={`${r.l.key}-${r.r.key}`}
                  d={`M${x0} ${r.y0}C${middle} ${r.y0} ${middle} ${r.y1} ${x1} ${r.y1}V${r.y1 + r.thick}C${middle} ${r.y1 + r.thick} ${middle} ${r.y0 + r.thick} ${x0} ${r.y0 + r.thick}Z`}
                  fill="var(--viz-one)"
                  fillOpacity={on ? 0.75 : pointing ? 0.08 : 0.26}
                  // A thread is given a little more to be pointed at.
                  stroke="transparent"
                  strokeWidth="5"
                  className={cn("transition-[fill-opacity]", pick && "cursor-pointer")}
                  onPointerEnter={() => setOver({ l: r.l.key, r: r.r.key })}
                  onPointerLeave={() => setOver(null)}
                  onClick={pick}
                />
              );
            })}
            {[
              ...from.map((l, i) => ({ l, y: head(a, fromCounts, i), x: label })),
              ...to.map((l, i) => ({ l, y: head(b, toCounts, i), x: w - label - BAR })),
            ].map(({ l, y, x }) => (
              <rect
                key={`${x}-${l.key}`}
                x={x}
                y={y}
                width={BAR}
                height={Math.max(2, l.count * unit)}
                rx="3"
                fill="var(--part-1)"
              />
            ))}
          </svg>
          {from.map((l, i) => end(l, "left", i))}
          {to.map((r, i) => end(r, "right", i))}
          {on && (
            <span
              aria-hidden="true"
              className={cn(TIP, "-translate-x-1/2 -translate-y-full")}
              style={{
                left: middle,
                top: Math.max(44, (on.y0 + on.y1) / 2 - 4),
              }}
            >
              <span className="block font-bold text-text">
                {number(on.n)} {on.n === 1 ? one : many}
              </span>
              <span className="block text-text-muted">
                {on.l.name} → {on.r.name}
              </span>
            </span>
          )}
        </>
      )}
      <div className="sr-only">
        <table>
          <caption>{name}</caption>
          <tbody>
            {ribbons
              .filter((r) => r.n > 0)
              .map((r) => (
                <tr key={`${r.l.key}-${r.r.key}`}>
                  <th scope="row">{r.l.name}</th>
                  <td>{r.r.name}</td>
                  <td>{r.n}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
