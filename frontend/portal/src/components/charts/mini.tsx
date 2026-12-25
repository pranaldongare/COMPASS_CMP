/** A number drawn small, beside itself. Its words say the same, so neither is read out. */

/** A share of a whole. */
export function MiniRing({ part, whole }: { part: number; whole: number }) {
  const R = 15;
  const ROUND = 2 * Math.PI * R;
  const share = whole > 0 ? Math.min(1, part / whole) : 0;
  return (
    <svg viewBox="0 0 38 38" className="size-10 -rotate-90">
      <circle cx="19" cy="19" r={R} fill="none" stroke="var(--viz-track)" strokeWidth="6" />
      {share > 0 && (
        <circle
          cx="19"
          cy="19"
          r={R}
          fill="none"
          stroke="var(--viz-one)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${share * ROUND} ${ROUND}`}
        />
      )}
    </svg>
  );
}

/** The last months, the newest at the right. */
export function MiniColumns({ values }: { values: number[] }) {
  const most = Math.max(1, ...values);
  return (
    <span className="flex h-10 items-end gap-1">
      {values.map((n, i) => (
        <span
          key={i}
          className="w-1.5 rounded-full"
          style={{
            height: `${Math.max(10, (n / most) * 100)}%`,
            background: n > 0 ? "var(--viz-one)" : "var(--viz-track)",
          }}
        />
      ))}
    </span>
  );
}
