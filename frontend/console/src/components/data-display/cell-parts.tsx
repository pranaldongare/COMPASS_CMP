/**
 * How a list shows a value (2026-12-24): a person's circle, a moment, a bar for
 * a count out of a total. The circle and the bar sit beside words that already
 * say the same, so both are decoration to a screen reader.
 */
import { Avatar } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/format";

/** Nothing to show: a quiet dash, so an empty cell does not read as a value. */
export function Nothing() {
  return <span className="cell-aside">—</span>;
}

/** A moment: the day is what is read, and the time stands back beside it. */
export function When({ at }: { at: string | null | undefined }) {
  if (!at) return <Nothing />;
  const [day, time] = formatDateTime(at).split(", ");
  return (
    <span className="when">
      <span>{day}</span>
      {time && (
        <>
          <span className="sr-only">, </span>
          <span className="cell-aside">{time}</span>
        </>
      )}
    </span>
  );
}

/** Somebody on the platform, in a column of their own. */
export function PersonName({ name }: { name: string | null | undefined }) {
  if (!name) return <Nothing />;
  return (
    <span className="person">
      <Avatar name={name} size="sm" />
      {name}
    </span>
  );
}

/** Two facts about one thing: what it is, and under it what tells it apart. */
export function Stacked({
  children,
  under,
}: {
  children: React.ReactNode;
  under?: string | null;
}) {
  return (
    <span className="cell-stack">
      <span>{children}</span>
      {under && <span className="cell-aside">{under}</span>}
    </span>
  );
}

/**
 * How much of a total. `progress` turns green when all of it is there; `usage`
 * turns amber, then red, as a limit comes near.
 */
export function Meter({
  value,
  total,
  kind = "progress",
}: {
  value: number;
  total: number;
  kind?: "progress" | "usage";
}) {
  const share = total > 0 ? Math.min(1, value / total) : 0;
  const level =
    kind === "progress"
      ? share >= 1
        ? "good"
        : "some"
      : share >= 1
        ? "bad"
        : share >= 0.8
          ? "near"
          : "some";
  return (
    <span className={`meter is-${level}`} aria-hidden="true">
      {/* One use of five hundred still shows. */}
      {share > 0 && <span style={{ width: `max(${share * 100}%, 3px)` }} />}
    </span>
  );
}
