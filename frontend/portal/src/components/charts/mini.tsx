/**
 * A number's own history, drawn small beside it: a soft line up to today. It starts
 * from nought, so a flat line is a number that has not moved. The number's words say
 * the same, so it is not read out.
 */
import * as React from "react";

const W = 120;
const H = 44;
/** Room for the dot at the end, and for the line's own width. */
const PAD = 5;

export function MiniTrend({ values }: { values: number[] }) {
  const id = React.useId().replace(/:/g, "");
  const most = Math.max(1, ...values);
  const x = (i: number) => PAD + (i * (W - 2 * PAD)) / Math.max(1, values.length - 1);
  const y = (n: number) => H - PAD - (n / most) * (H - 2 * PAD);
  const half = (x(1) - x(0)) / 2;
  // Level at every month, so the line never says more or less than was there.
  const line = values
    .map((n, i) =>
      i === 0
        ? `M${x(0)} ${y(n)}`
        : `C${x(i - 1) + half} ${y(values[i - 1])} ${x(i) - half} ${y(n)} ${x(i)} ${y(n)}`,
    )
    .join("");
  const last = values.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--viz-one)" stopOpacity="0.32" />
          <stop offset="1" stopColor="var(--viz-one)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${x(last)} ${H}L${x(0)} ${H}Z`} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke="var(--viz-one)"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <circle
        cx={x(last)}
        cy={y(values[last])}
        r="3.5"
        fill="var(--viz-one)"
        stroke="var(--surface)"
        strokeWidth="2"
      />
    </svg>
  );
}
