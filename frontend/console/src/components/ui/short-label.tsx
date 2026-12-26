/**
 * A button's label in two or three words, so every page's buttons are one size
 * (2026-12-24, the user's order). The whole wording is its name: it is what a
 * screen reader says, and what shows when the pointer rests on it.
 */
export function ShortLabel({ short, children }: { short: string; children: string }) {
  if (short === children) return children;
  return (
    <span title={children}>
      <span aria-hidden="true">{short}</span>
      <span className="sr-only">{children}</span>
    </span>
  );
}
