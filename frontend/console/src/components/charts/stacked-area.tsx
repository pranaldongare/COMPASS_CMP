/**
 * How many over time, and of what, stacked from one baseline so the top edge is
 * the whole: as areas, or as columns. The pointer, or the arrow keys, read one
 * moment in full. A press opens it, and a drag - or the arrow keys with Shift -
 * opens a stretch of them. A name in the key asks for that part alone.
 */
"use client";

import * as React from "react";

import { NoData, number, TIP } from "@/components/charts/panel";
import { type Slot, slotColor } from "@/components/charts/ring-chart";
import { cn } from "@/lib/format";

export interface Moment {
  key: string;
  /** In the note: "23 Dec 2026", "10 pm to 11 pm". */
  name: string;
  /** On the axis: "23 Dec", "10 pm". */
  short: string;
  /** Named on the axis. Left to the chart where no moment says. */
  tick?: boolean;
}

export interface Layer {
  key: string;
  name: string;
  slot: Slot;
  /** One for each moment. */
  values: number[];
  /** Over the whole time, where that is not the sum: a person counted on two
   *  days is one person. */
  count?: number;
  onPick?: () => void;
}

/** Round gridlines from nought to past the top, four at most. */
function gridlines(max: number): number[] {
  const raw = Math.max(1, max) / 3;
  const size = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * size).find((s) => s >= raw) ?? raw);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** A curve through every point that never goes past one (monotone cubic), so a
 *  moment with none is not drawn as less than none. */
function curve(points: [number, number][]): string {
  const n = points.length;
  const slope = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const tangent = points.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    const [a, b] = [slope[i - 1], slope[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  let path = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < n; i += 1) {
    const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
    const third = (x1 - x0) / 3;
    path += `C${x0 + third} ${y0 + tangent[i - 1] * third} ${x1 - third} ${y1 - tangent[i] * third} ${x1} ${y1}`;
  }
  return path;
}

export function StackedArea({
  moments,
  layers,
  shape = "area",
  name,
  empty,
  lit,
  onLit,
  onPick,
  onRange,
}: {
  moments: Moment[];
  /** From the baseline up. */
  layers: Layer[];
  shape?: "area" | "columns";
  /** What the chart is of, for a screen reader: "Entries by day". */
  name: string;
  empty: string;
  /** The part the page is pointing at, here or in another chart. */
  lit?: string | null;
  onLit?: (key: string | null) => void;
  /** Opens a moment; offered on one that has any. */
  onPick?: (key: string) => void;
  /** Opens every moment from one to another. */
  onRange?: (from: string, to: string) => void;
}) {
  const [at, setAt] = React.useState<number | null>(null);
  /** Where a stretch was begun, and whether it has gone anywhere yet. */
  const [begun, setBegun] = React.useState<{ i: number; x: number; far: boolean } | null>(
    null,
  );
  const last = moments.length - 1;
  const totals = moments.map((_, i) => layers.reduce((n, l) => n + l.values[i], 0));
  const most = Math.max(0, ...totals);
  if (last < 1 || most === 0) return <NoData>{empty}</NoData>;

  const columns = shape === "columns";
  const lines = gridlines(most);
  const top = lines[lines.length - 1];
  // A column stands in the middle of its share of the width; a point of a line
  // is on it, from edge to edge.
  const x = (i: number) =>
    columns ? ((i + 0.5) / moments.length) * 100 : (i / last) * 100;
  const y = (n: number) => 100 - (n / top) * 100;
  // Drawn from the whole down, each over the one before it, so two edges that
  // meet between moments never leave a gap.
  const edges = layers
    .map((layer, k) => ({
      layer,
      path: curve(
        moments.map((_, i) => [
          x(i),
          y(layers.slice(0, k + 1).reduce((n, l) => n + l.values[i], 0)),
        ]),
      ),
    }))
    .reverse();
  const peak = totals.indexOf(most);
  const every = Math.ceil(moments.length / 7);
  // Counted back from the last, which is always named.
  const ticks = moments.some((m) => m.tick)
    ? moments.flatMap((m, i) => (m.tick ? [i] : []))
    : moments.flatMap((_, i) => ((last - i) % every === 0 ? [i] : []));
  const read = at ?? last;
  const stretch =
    begun?.far && at !== null ? [Math.min(begun.i, at), Math.max(begun.i, at)] : null;
  const faint = (key: string) =>
    lit && layers.some((l) => l.key === lit) && lit !== key ? 0.18 : 1;

  const under = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const along = (e.clientX - box.left) / box.width;
    const i = columns ? Math.floor(along * moments.length) : Math.round(along * last);
    return Math.max(0, Math.min(last, i));
  };
  const open = () => {
    if (stretch && onRange) onRange(moments[stretch[0]].key, moments[stretch[1]].key);
    else if (onPick && at !== null && totals[at] > 0) onPick(moments[at].key);
    else return;
    // What it opens has moments of its own.
    setAt(null);
  };
  // Half a step past a point of a line, the whole of a column.
  const half = columns ? 50 / moments.length : 0;
  const edge = (n: number) => Math.max(0, Math.min(100, n));

  return (
    <div className="flex min-h-72 flex-1 flex-col">
      {layers.length > 1 && (
        <ul className="-ml-2 flex flex-wrap gap-1" onPointerLeave={() => onLit?.(null)}>
          {layers.map((l) => {
            const row = (
              <>
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full"
                  style={{ background: slotColor(l.slot) }}
                />
                {l.name}
                <span className="tabular font-semibold text-text">
                  {number(l.count ?? l.values.reduce((n, v) => n + v, 0))}
                </span>
              </>
            );
            const box =
              "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs text-text-muted";
            return (
              <li key={l.key} onPointerEnter={() => onLit?.(l.key)}>
                {l.onPick ? (
                  <button
                    type="button"
                    onClick={l.onPick}
                    onFocus={() => onLit?.(l.key)}
                    onBlur={() => onLit?.(null)}
                    className={cn(
                      box,
                      "cursor-pointer hover:bg-surface-hover hover:text-text focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none",
                    )}
                  >
                    {row}
                  </button>
                ) : (
                  <span className={box}>{row}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-1 pt-6">
        <div className="relative w-9 shrink-0" aria-hidden="true">
          {lines.map((n) => (
            <span
              key={n}
              className="tabular absolute right-2.5 translate-y-1/2 text-2xs text-text-subtle"
              style={{ bottom: `${100 - y(n)}%` }}
            >
              {number(n)}
            </span>
          ))}
        </div>
        <div
          // Moved along with the arrow keys, a moment at a time, and read out.
          role="slider"
          tabIndex={0}
          aria-label={name}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={read}
          aria-valuetext={
            stretch
              ? `${moments[stretch[0]].name} to ${moments[stretch[1]].name}`
              : `${moments[read].name}: ${number(totals[read])}`
          }
          className={cn(
            "relative mr-3 min-w-0 flex-1 touch-pan-y rounded-sm outline-none select-none focus-visible:ring-2 focus-visible:ring-[var(--accent-border)]",
            onRange
              ? "cursor-crosshair"
              : onPick && at !== null && totals[at] > 0 && "cursor-pointer",
          )}
          onPointerMove={(e) => {
            setAt(under(e));
            if (begun && !begun.far && Math.abs(e.clientX - begun.x) > 8)
              setBegun({ ...begun, far: true });
          }}
          onPointerDown={(e) => {
            const i = under(e);
            setAt(i);
            if (!onRange || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setBegun({ i, x: e.clientX, far: false });
          }}
          onPointerUp={() => {
            open();
            setBegun(null);
          }}
          onPointerCancel={() => setBegun(null)}
          onPointerLeave={() => {
            if (!begun) setAt(null);
          }}
          onBlur={() => {
            setAt(null);
            setBegun(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setAt(null);
              setBegun(null);
            }
            if (e.key === "Enter") {
              open();
              setBegun(null);
            }
            const to = {
              ArrowLeft: read - 1,
              ArrowDown: read - 1,
              ArrowRight: read + 1,
              ArrowUp: read + 1,
              Home: 0,
              End: last,
            }[e.key];
            if (to === undefined) return;
            e.preventDefault();
            setAt(Math.max(0, Math.min(last, to)));
            if (!e.shiftKey) setBegun(null);
            else if (onRange && !begun) setBegun({ i: read, x: 0, far: true });
          }}
        >
          {lines.map((n) => (
            <span
              key={n}
              aria-hidden="true"
              className="absolute inset-x-0 h-px"
              style={{
                top: `${y(n)}%`,
                background: n === 0 ? "var(--border-strong)" : "var(--viz-grid)",
              }}
            />
          ))}
          {columns ? (
            moments.map((m, i) => (
              <span
                key={m.key}
                aria-hidden="true"
                className="chart-rise absolute bottom-0 flex -translate-x-1/2 flex-col-reverse gap-0.5"
                style={{
                  left: `${x(i)}%`,
                  width: `min(2.25rem, ${64 / moments.length}%)`,
                  height: `${100 - y(totals[i])}%`,
                }}
              >
                {layers
                  .filter((l) => l.values[i] > 0)
                  .map((l) => (
                    <span
                      key={l.key}
                      className="min-h-0.5 transition-opacity last:rounded-t-md"
                      style={{
                        flexGrow: l.values[i],
                        flexBasis: 0,
                        background: slotColor(l.slot),
                        opacity: faint(l.key),
                      }}
                    />
                  ))}
              </span>
            ))
          ) : (
            <svg
              // Drawn again, from the left, when it becomes another chart.
              key={`${name}-${moments.length}`}
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="chart-wipe absolute inset-0 size-full overflow-visible"
            >
              {edges.map(({ layer, path }, i) => (
                <g
                  key={layer.key}
                  className="transition-opacity"
                  opacity={faint(layer.key)}
                >
                  <path d={`${path}L100 100L0 100Z`} fill={slotColor(layer.slot)} />
                  {/* The whole's own line; under it, the card between two parts. */}
                  <path
                    d={path}
                    fill="none"
                    stroke={i === 0 ? "var(--viz-one)" : "var(--surface)"}
                    strokeWidth={i === 0 ? 2 : 1.5}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              ))}
            </svg>
          )}
          {stretch && (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 rounded-sm border-x-2 border-[var(--accent)] bg-[color-mix(in_oklab,var(--accent)_14%,transparent)]"
              style={{
                left: `${edge(x(stretch[0]) - half)}%`,
                right: `${100 - edge(x(stretch[1]) + half)}%`,
              }}
            />
          )}
          {at !== null && !stretch && (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-px bg-[var(--viz-neutral)]"
              style={{ left: `${x(at)}%` }}
            />
          )}
          {!columns && (
            <span
              aria-hidden="true"
              className="absolute size-2.5 -translate-1/2 rounded-full bg-[var(--viz-one)] ring-2 ring-[var(--surface)]"
              style={{ left: `${x(at ?? peak)}%`, top: `${y(totals[at ?? peak])}%` }}
            />
          )}
          {at === null ? (
            <span
              aria-hidden="true"
              className={cn(
                "tabular absolute rounded bg-surface px-1 text-xs font-bold text-text",
                columns ? "-translate-y-5" : "-translate-y-7",
                columns || (peak > 0 && peak < last)
                  ? "-translate-x-1/2"
                  : peak === last && "-translate-x-full",
              )}
              style={{ left: `${x(peak)}%`, top: `${y(most)}%` }}
            >
              {number(most)}
            </span>
          ) : (
            <span
              aria-hidden="true"
              className={cn(TIP, "top-0 min-w-40")}
              style={
                x(at) > 50
                  ? { right: `calc(${100 - x(at) + half}% + 0.75rem)` }
                  : { left: `calc(${x(at) + half}% + 0.75rem)` }
              }
            >
              <span className="flex justify-between gap-6 font-bold text-text">
                {stretch
                  ? `${moments[stretch[0]].short} – ${moments[stretch[1]].short}`
                  : moments[at].name}
                {/* What is counted once each day does not add up over days. */}
                {!(stretch && layers.some((l) => l.count !== undefined)) && (
                  <span className="tabular">
                    {number(
                      stretch
                        ? totals
                            .slice(stretch[0], stretch[1] + 1)
                            .reduce((n, v) => n + v, 0)
                        : totals[at],
                    )}
                  </span>
                )}
              </span>
              {!stretch &&
                layers.length > 1 &&
                [...layers].reverse().map((l) => (
                  <span
                    key={l.key}
                    className="mt-1 flex items-center gap-1.5 text-text-muted"
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ background: slotColor(l.slot) }}
                    />
                    <span className="flex-1">{l.name}</span>
                    <span className="tabular pl-4 text-text">{number(l.values[at])}</span>
                  </span>
                ))}
            </span>
          )}
        </div>
      </div>
      <div className="@container relative mr-3 ml-9 h-5" aria-hidden="true">
        {ticks.map((i, k) => (
          <span
            key={moments[i].key}
            className={cn(
              "absolute top-2 text-2xs whitespace-nowrap text-text-subtle",
              // A narrow card has room for every other one.
              (ticks.length - 1 - k) % 2 === 1 && "@max-[31rem]:hidden",
              columns || (i > 0 && i < last)
                ? "-translate-x-1/2"
                : i === last && "-translate-x-full",
            )}
            style={{ left: `${x(i)}%` }}
          >
            {moments[i].short}
          </span>
        ))}
      </div>
      {/* In a box of its own: a table is as wide as its words, hidden or not. */}
      <div className="sr-only">
        <table>
          <caption>{name}</caption>
          <thead>
            <tr>
              <th scope="col">When</th>
              {layers.map((l) => (
                <th key={l.key} scope="col">
                  {l.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {moments.map((m, i) => (
              <tr key={m.key}>
                <th scope="row">{m.name}</th>
                {layers.map((l) => (
                  <td key={l.key}>{l.values[i]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
