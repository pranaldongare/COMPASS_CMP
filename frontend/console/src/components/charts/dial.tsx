/** A share of a whole: a half dial with the share written under it. */
"use client";

import { cn } from "@/lib/format";

/** The track, and over it the parts from the left, each its share of the half. */
export function Dial({
  parts,
  value,
  className,
}: {
  /** Shares from nought to one. */
  parts: { key: string; share: number; color: string }[];
  /** Written in the middle. */
  value: string;
  className?: string;
}) {
  const R = 80;
  const HALF = Math.PI * R;
  const arc = `M20 100A${R} ${R} 0 0 1 180 100`;
  const drawn = parts.filter((p) => p.share > 0);
  // One part has round ends; parts in a row meet square, with a gap between.
  const alone = drawn.length === 1;
  const starts = drawn.map((_, i) =>
    drawn.slice(0, i).reduce((n, p) => n + p.share * HALF, 0),
  );
  return (
    <div className={cn("relative w-full max-w-60", className)}>
      <svg viewBox="0 0 200 110" className="block w-full" aria-hidden="true">
        <path
          d={arc}
          fill="none"
          stroke="var(--viz-track)"
          strokeWidth="17"
          strokeLinecap="round"
        />
        {drawn.map((p, i) => (
          <path
            key={p.key}
            d={arc}
            fill="none"
            stroke={p.color}
            strokeWidth="17"
            strokeLinecap={alone ? "round" : "butt"}
            strokeDasharray={`${Math.max(1, p.share * HALF - (alone ? 0 : 2.5))} ${HALF * 2}`}
            strokeDashoffset={-starts[i]}
          />
        ))}
      </svg>
      <p className="absolute inset-x-0 bottom-0 text-center text-[1.875rem] leading-none font-bold text-text">
        {value}
      </p>
    </div>
  );
}
