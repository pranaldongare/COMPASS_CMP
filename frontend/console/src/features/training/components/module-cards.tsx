/**
 * A course as small cards, or as the console's folding list. Both say the same of
 * a module: what it is about, who takes it, how long it is, where the person is
 * in it, and what a press does. The one to take next carries the filled button.
 */
"use client";

import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import {
  counted,
  Fact,
  RecordCard,
  StateFact,
} from "@/components/data-display/record-card";
import { Badge } from "@/components/ui/primitives";
import { ALL_STAFF, type TrainingModule } from "@/features/training/content";
import { iconOf } from "@/features/training/icons";
import {
  type ModuleProgress,
  type ModuleState,
  shareOf,
  stateOf,
} from "@/features/training/progress";
import { cn, formatDate } from "@/lib/format";

const STATE: Record<
  ModuleState,
  { label: string; tone: "neutral" | "accent" | "success"; press: string }
> = {
  "not-started": { label: "Not started", tone: "neutral", press: "Start" },
  "in-progress": { label: "In progress", tone: "accent", press: "Continue" },
  complete: { label: "Complete", tone: "success", press: "Review" },
};

interface Entry {
  mod: TrainingModule;
  progress: ModuleProgress | undefined;
  /** The first one not finished, in the course's own order. */
  next: boolean;
}

interface Props {
  entries: Entry[];
  /** The reader's own role, in words: who a module that is not everybody's is for. */
  role: string;
}

const audience = (mod: TrainingModule, role: string) =>
  mod.roles.length === ALL_STAFF.length ? "Everyone" : role;

/** Where the person is in it: how much there is, how much is left, or since when. */
function standing(mod: TrainingModule, progress: ModuleProgress | undefined): string {
  const total = mod.steps.length;
  if (progress?.completedAt) return `Done ${formatDate(progress.completedAt)}`;
  const done = progress?.done.length ?? 0;
  if (done === 0) return counted(total, "step");
  return done < total ? `${done} of ${total} steps` : "Questions left";
}

export function ModuleCards({ entries, role }: Props) {
  return (
    <ol
      aria-label="Modules"
      className="grid [grid-template-columns:repeat(auto-fill,minmax(12.5rem,1fr))] gap-4 max-sm:grid-cols-2 max-sm:gap-3"
    >
      {entries.map((entry, i) => (
        <li key={entry.mod.id}>
          <ModuleCard {...entry} role={role} place={i} />
        </li>
      ))}
    </ol>
  );
}

function ModuleCard({
  mod,
  progress,
  next,
  role,
  place,
}: Entry & { role: string; place: number }) {
  const state = stateOf(mod, progress);
  const { press } = STATE[state];
  return (
    <Link
      href={`/training/${mod.id}`}
      aria-label={`${press}: ${mod.title}`}
      title={mod.summary}
      style={{ "--place": place } as React.CSSProperties}
      className="chart-in group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-xs)] transition-[border-color,box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:border-accent-border hover:shadow-[var(--shadow-card)] focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none motion-reduce:hover:translate-y-0"
    >
      <span
        aria-hidden="true"
        className="picture-band relative grid h-24 shrink-0 place-items-center"
      >
        {React.createElement(iconOf(mod.id), {
          className:
            "size-11 transition-transform duration-200 group-hover:scale-110 motion-reduce:group-hover:scale-100",
          strokeWidth: 1.75,
        })}
        {state === "complete" && (
          <span className="absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full bg-surface text-accent-text">
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        )}
        {state === "in-progress" && (
          <span className="absolute inset-x-0 bottom-0 h-1 bg-surface/70">
            <span
              className="block h-full rounded-r-full bg-[var(--btn)]"
              style={{ width: `${Math.round(shareOf(mod, progress) * 100)}%` }}
            />
          </span>
        )}
      </span>
      <span className="flex flex-1 flex-col px-3.5 pt-3 pb-3.5">
        <span className="flex items-center justify-between gap-2 text-xs text-text-muted">
          <span className="truncate">{audience(mod, role)}</span>
          <span className="tabular shrink-0">{mod.minutes} min</span>
        </span>
        <h3 className="mt-1.5 line-clamp-2 min-h-[2.6em] text-sm leading-[1.3] font-semibold max-sm:line-clamp-3">
          {mod.title}
        </h3>
        <span className="mt-auto flex flex-wrap items-center gap-x-2 pt-3">
          <span className="text-xs text-text-muted">{standing(mod, progress)}</span>
          <span
            className={cn(
              "ml-auto inline-flex h-7 items-center gap-1 text-xs font-semibold",
              next
                ? "rounded-full bg-accent px-3 text-accent-contrast"
                : "text-accent-text",
            )}
          >
            {press}
            <ArrowRight
              className="size-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </span>
      </span>
    </Link>
  );
}

export function ModuleList({ entries, role }: Props) {
  return (
    <ol aria-label="Modules" className="record-list">
      {entries.map(({ mod, progress }) => {
        const { label, tone, press } = STATE[stateOf(mod, progress)];
        return (
          <li key={mod.id}>
            <RecordCard
              icon={iconOf(mod.id)}
              title={mod.title}
              nameWidth={19}
              href={`/training/${mod.id}`}
              openLabel={press}
              cols={[9, 5, 10, 7]}
              details={[
                ["For", audience(mod, role)],
                ["Time", `${mod.minutes} minutes`],
                ["Progress", standing(mod, progress)],
                ["About", mod.summary, "wide"],
                ["Steps", mod.steps.map((s) => s.title).join(", "), "wide"],
              ]}
            >
              <Fact label="For">{audience(mod, role)}</Fact>
              <Fact label="Time">{mod.minutes} min</Fact>
              <Fact label="Progress">{standing(mod, progress)}</Fact>
              <StateFact>
                <Badge tone={tone}>{label}</Badge>
              </StateFact>
            </RecordCard>
          </li>
        );
      })}
    </ol>
  );
}
