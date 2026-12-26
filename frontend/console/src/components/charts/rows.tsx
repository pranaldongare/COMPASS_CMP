/**
 * How a page of charts is laid: rows of twelve columns. A chart that has nothing
 * to draw is left out, and those that stay share its room.
 */
"use client";

export interface At {
  className: string;
  order: number;
}
export type Draw = (at: At) => React.ReactElement;

/** Two in a row are wide beside narrow, three share it, one has it all. */
const SPANS: Record<number, string[]> = {
  1: ["lg:col-span-12"],
  2: ["lg:col-span-7", "lg:col-span-5"],
  3: [
    "lg:col-span-6 xl:col-span-4",
    "lg:col-span-6 xl:col-span-4",
    "lg:col-span-12 xl:col-span-4",
  ],
};

export function ChartRows({ rows }: { rows: (Draw | null)[][] }) {
  const placed: React.ReactElement[] = [];
  for (const row of rows) {
    const charts = row.filter((draw) => draw !== null);
    charts.forEach((draw, i) =>
      placed.push(draw({ className: SPANS[charts.length][i], order: 4 + placed.length })),
    );
  }
  return <div className="grid gap-3 lg:grid-cols-12">{placed}</div>;
}
