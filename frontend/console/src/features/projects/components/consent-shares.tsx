/**
 * How a project's consents stand (2026-12-25): a ring, and beside it every state by
 * name with its count and share. Each line opens the list narrowed to what it
 * counted. A state keeps its colour whatever the others count.
 *
 * With nobody yet it is the same card with an empty ring, so the page keeps its shape.
 */
import * as React from "react";

import { percent } from "@/components/charts/panel";
import type { ProjectSummary } from "@/types";

type State = Exclude<keyof ProjectSummary["consents"], "total">;

const STATES: { key: State; name: string; color: string }[] = [
  { key: "consented", name: "Consented", color: "var(--part-1)" },
  { key: "partial", name: "Partial", color: "var(--part-2)" },
  { key: "withdrawn", name: "Withdrawn", color: "var(--part-3)" },
  { key: "declined", name: "Declined", color: "var(--part-4)" },
];

const RADIUS = 52;
const ROUND = 2 * Math.PI * RADIUS;
/** Between two parts, so neighbours are told apart by more than their colour. */
const GAP = 3;

export function ConsentShares({
  consents,
  onPick,
}: {
  consents: ProjectSummary["consents"];
  /** For whoever reads consents: the list below, narrowed to this. */
  onPick?: (state: State) => void;
}) {
  const { total } = consents;
  const parts = STATES.filter((s) => consents[s.key] > 0);
  const length = (state: State) => (consents[state] / Math.max(1, total)) * ROUND;
  return (
    <div className="shares">
      <div className="shares-ring">
        <svg viewBox="0 0 124 124" aria-hidden="true">
          <circle cx="62" cy="62" r={RADIUS} stroke="var(--viz-track)" />
          {parts.map((s, i) => (
            <circle
              key={s.key}
              cx="62"
              cy="62"
              r={RADIUS}
              stroke={s.color}
              strokeDasharray={`${Math.max(1, length(s.key) - (parts.length > 1 ? GAP : 0))} ${ROUND}`}
              strokeDashoffset={-parts.slice(0, i).reduce((n, p) => n + length(p.key), 0)}
            />
          ))}
        </svg>
        <p>
          <span className="tabular">{total}</span>
          {total === 1 ? "person" : "people"}
        </p>
      </div>
      <ul>
        {STATES.map((s) => {
          const line = (
            <>
              <span
                aria-hidden="true"
                className="shares-dot"
                style={{ background: s.color }}
              />
              <span className="shares-name">{s.name}</span>{" "}
              <span className="shares-count tabular">{consents[s.key]}</span>
              <span aria-hidden="true" className="shares-part tabular">
                {total > 0 ? percent(consents[s.key], total) : "—"}
              </span>
            </>
          );
          return (
            <li key={s.key}>
              {onPick ? (
                <a href="#consents" onClick={() => onPick(s.key)}>
                  {line}
                </a>
              ) : (
                <div>{line}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
