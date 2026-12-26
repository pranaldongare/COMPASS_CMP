/**
 * Everything at once, by size: a tile for each, as large as its share of the
 * whole. A tile too small for its name says it in the note.
 */
"use client";

import type { LucideIcon } from "lucide-react";
import * as React from "react";

import { NoData, number, percent } from "@/components/charts/panel";
import { useSize } from "@/components/charts/size";
import { useTip } from "@/components/charts/tip";
import { cn } from "@/lib/format";

export interface Tile {
  key: string;
  name: string;
  count: number;
  icon?: LucideIcon;
  /** What the note says, where it is not the name: what a tile stands for. */
  note?: string;
  picked?: boolean;
  onPick?: () => void;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Rows of tiles as near to square as they go (Bruls, Huizing and van Wijk). */
function squarify(counts: number[], width: number, height: number): Box[] {
  const total = counts.reduce((n, c) => n + c, 0);
  const areas = counts.map((c) => (c / total) * width * height);
  const boxes: Box[] = [];
  const free = { x: 0, y: 0, w: width, h: height };
  const worst = (row: number[], side: number) => {
    const sum = row.reduce((n, a) => n + a, 0);
    return Math.max(
      ...row.map((a) =>
        Math.max((side * side * a) / sum ** 2, sum ** 2 / (side * side * a)),
      ),
    );
  };
  let i = 0;
  while (i < areas.length) {
    const side = Math.min(free.w, free.h);
    const row = [areas[i]];
    while (
      i + row.length < areas.length &&
      worst([...row, areas[i + row.length]], side) <= worst(row, side)
    )
      row.push(areas[i + row.length]);
    const depth = row.reduce((n, a) => n + a, 0) / side;
    let along = 0;
    for (const a of row) {
      const length = a / depth;
      boxes.push(
        free.w >= free.h
          ? { x: free.x, y: free.y + along, w: depth, h: length }
          : { x: free.x + along, y: free.y, w: length, h: depth },
      );
      along += length;
    }
    if (free.w >= free.h) {
      free.x += depth;
      free.w -= depth;
    } else {
      free.y += depth;
      free.h -= depth;
    }
    i += row.length;
  }
  return boxes;
}

/** A letter and a line of a tile's name, at the largest of the root sizes. */
const LETTER = 8.1;
const LINE = 17;

/** The lines a tile has for its name; none where it does not go in whole. */
function named(name: string, box: Box): number {
  const across = Math.floor((box.w - 22) / LETTER);
  const down = Math.floor((box.h - 40) / LINE);
  let lines = 1;
  let used = 0;
  for (const word of name.split(" ")) {
    if (word.length > across) return 0;
    if (used && used + 1 + word.length > across) {
      lines += 1;
      used = word.length;
    } else used += (used ? 1 : 0) + word.length;
  }
  // A large tile says what it can; a small one leaves its name to the note.
  return lines <= down || down > 4 ? down : 0;
}

export function Treemap({
  tiles,
  empty,
  lit,
  onLit,
}: {
  tiles: Tile[];
  empty: string;
  /** The tile the page is pointing at, here or in another chart. */
  lit?: string | null;
  onLit?: (key: string | null) => void;
}) {
  const { host, on, note } = useTip();
  const size = useSize(host);

  const shown = tiles.filter((t) => t.count > 0);
  const total = shown.reduce((n, t) => n + t.count, 0);
  const boxes =
    size.w && size.h && total
      ? squarify(
          shown.map((t) => t.count),
          size.w,
          size.h,
        )
      : [];
  const picking = shown.some((t) => t.picked);
  const pointing = shown.some((t) => t.key === lit);
  if (total === 0) return <NoData>{empty}</NoData>;
  return (
    <div ref={host} className="relative min-h-84 flex-1 max-sm:min-h-104">
      {boxes.map((b, i) => {
        const t = shown[i];
        const share = t.count / total;
        const deep = share > 0.25;
        const Mark = t.onPick ? "button" : "div";
        const Icon = t.icon;
        const full = named(t.name, b);
        return (
          <Mark
            key={t.key}
            type={t.onPick ? "button" : undefined}
            aria-label={`${t.name}, ${number(t.count)}`}
            aria-pressed={t.onPick ? Boolean(t.picked) : undefined}
            onClick={t.onPick}
            {...on(
              `${number(t.count)} · ${percent(t.count, total)}`,
              t.note ?? t.name,
              (inside) => onLit?.(inside ? t.key : null),
            )}
            className={cn(
              "absolute p-px text-left transition-[left,top,width,height,opacity] duration-300 focus-visible:z-10 focus-visible:outline-none motion-reduce:transition-none",
              t.onPick && "group cursor-pointer",
              (pointing ? t.key !== lit : picking && !t.picked) &&
                "opacity-45 hover:opacity-100 focus-visible:opacity-100",
            )}
            style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
          >
            <span
              className={cn(
                "flex size-full flex-col overflow-hidden rounded-lg group-hover:shadow-[inset_0_0_0_2px_var(--accent)] group-focus-visible:shadow-[inset_0_0_0_2px_var(--accent)]",
                full ? "p-2.5" : "items-center justify-center gap-0.5",
                deep ? "text-[var(--surface)]" : "text-text",
                t.picked && "shadow-[inset_0_0_0_2px_var(--accent)]",
              )}
              style={{
                background: deep
                  ? "var(--tile-deep)"
                  : `color-mix(in oklab, var(--viz-one) ${Math.round(18 + Math.min(1, share / 0.12) * 32)}%, var(--surface))`,
              }}
            >
              {Icon && !full && b.w > 30 && b.h > 40 && (
                <Icon className="size-3.5 opacity-70" aria-hidden="true" />
              )}
              {b.w > 22 && b.h > 18 && (
                <span
                  className={cn(
                    "tabular leading-tight font-bold",
                    deep ? "text-2xl" : full ? "text-sm" : "text-2xs",
                  )}
                >
                  {number(t.count)}
                </span>
              )}
              {full > 0 && (
                <span
                  className="line-clamp-2 text-2xs leading-tight"
                  style={{ WebkitLineClamp: full }}
                >
                  {t.name}
                </span>
              )}
            </span>
          </Mark>
        );
      })}
      {note}
    </div>
  );
}
