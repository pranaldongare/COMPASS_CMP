/**
 * How far a project has come (2026-12-25): draft, pending approval, approved, with
 * the day it reached each and who moved it, read from its own history.
 *
 * Closed is not a step ahead of anybody - not every project is meant to end there -
 * so it is drawn only on a project that has.
 */
import { Check, CircleDashed, FileCheck, Lock, PencilLine } from "lucide-react";
import * as React from "react";

import { statusLabel } from "@/components/ui/status";
import { cn, formatDate } from "@/lib/format";
import type { ProjectStatus, StatusHistoryEntry } from "@/types";

const STEPS: ProjectStatus[] = ["in_draft", "pending_approval", "approved"];
const ICON = {
  in_draft: PencilLine,
  under_process: PencilLine,
  pending_approval: CircleDashed,
  approved: FileCheck,
  closed: Lock,
} as const;

/** `under_process` is what a draft was called before; old history still says it. */
const plain = (status: ProjectStatus) => (status === "under_process" ? "in_draft" : status);

export function ProjectPath({
  status,
  history = [],
}: {
  status: ProjectStatus;
  history?: StatusHistoryEntry[];
}) {
  const steps: ProjectStatus[] = status === "closed" ? [...STEPS, "closed"] : STEPS;
  const at = steps.indexOf(plain(status));
  return (
    <ol className="path">
      {steps.map((step, i) => {
        const done = i < at;
        const here = i === at;
        // Reached more than once when it was sent back: the last time counts.
        const reached =
          i <= at
            ? history
                .filter((entry) => plain(entry.to_status) === step)
                .reduce<StatusHistoryEntry | undefined>(
                  (last, entry) =>
                    !last || entry.occurred_at > last.occurred_at ? entry : last,
                  undefined,
                )
            : undefined;
        return (
          <li
            key={step}
            className={cn("path-step", done && "is-done", here && "is-here")}
            aria-current={here ? "step" : undefined}
          >
            <span aria-hidden="true" className="path-mark">
              {React.createElement(done ? Check : ICON[step])}
            </span>
            <span className="path-words">
              <span className="path-name">{statusLabel("project", step)}</span>
              <span className="path-when">
                {reached
                  ? `${formatDate(reached.occurred_at)} · ${reached.actor_name}`
                  : i > at
                    ? "Not yet"
                    : " "}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
