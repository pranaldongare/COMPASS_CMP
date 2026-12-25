/**
 * Training (2026-11-24): the signed-in person's course, module by module.
 *
 * Only once signed in - the route is not public, and the server grants the
 * section to every staff role. Which modules a person sees is their role's;
 * where they are in each is kept in their browser (`useTrainingProgress`).
 *
 * A shelf of small cards (2026-12-25, the user's reference): how far the course
 * is at the left, the order and the view at the right, and a card for each.
 */
"use client";

import { LayoutGrid, List, ListChecks, type LucideIcon } from "lucide-react";
import * as React from "react";

import { counted } from "@/components/data-display/record-card";
import { FilterSelect } from "@/components/data-display/resource-list";
import { PageHeader } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/ui/primitives";
import { statusLabel } from "@/components/ui/status";
import { ModuleCards, ModuleList } from "@/features/training/components/module-cards";
import { modulesFor, type TrainingModule } from "@/features/training/content";
import {
  type ModuleState,
  type Progress,
  stateOf,
  useTrainingProgress,
} from "@/features/training/progress";
import { type Order, useOrder, useView, type View } from "@/features/training/view";
import { cn } from "@/lib/format";
import { useAuth } from "@/providers";

const ORDER_NAMES: { value: Order; label: string }[] = [
  { value: "course", label: "Course order" },
  { value: "todo", label: "To do first" },
  { value: "short", label: "Shortest first" },
];

const VIEW_NAMES: { value: View; name: string; icon: LucideIcon }[] = [
  { value: "cards", name: "Cards", icon: LayoutGrid },
  { value: "list", name: "List", icon: List },
];

const TODO: Record<ModuleState, number> = {
  "in-progress": 0,
  "not-started": 1,
  complete: 2,
};

/** The course's own order is kept among equals. */
function ordered(modules: TrainingModule[], order: Order, progress: Progress) {
  if (order === "course") return modules;
  const rank = (m: TrainingModule) =>
    order === "short" ? m.minutes : TODO[stateOf(m, progress[m.id])];
  return [...modules].sort((a, b) => rank(a) - rank(b));
}

export default function TrainingPage() {
  const { me } = useAuth();
  const modules = modulesFor(me?.role);
  const { progress } = useTrainingProgress(me?.uuid);
  const [view, setView] = useView();
  const [order, setOrder] = useOrder();

  const left = modules.filter((m) => stateOf(m, progress[m.id]) !== "complete");
  const entries = ordered(modules, order, progress).map((mod) => ({
    mod,
    progress: progress[mod.id],
    next: mod === left[0],
  }));
  const Shelf = view === "cards" ? ModuleCards : ModuleList;

  return (
    <>
      <PageHeader title="Training" description="Short courses for your role." />

      {modules.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="size-6" aria-hidden="true" />}
          title="No training for this role yet"
          description="The Help manual covers everything your role can do."
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <CourseProgress
              total={modules.length}
              done={modules.length - left.length}
              minutes={left.reduce((sum, m) => sum + m.minutes, 0)}
            />
            <div className="flex items-center gap-2.5 max-sm:w-full max-sm:justify-between">
              <FilterSelect
                label="Sort by"
                value={order}
                onChange={(next) => setOrder(next as Order)}
                options={ORDER_NAMES}
                allLabel={null}
              />
              <ViewMode value={view} onChange={setView} />
            </div>
          </div>
          <Shelf entries={entries} role={statusLabel("role", me?.role)} />
        </>
      )}
    </>
  );
}

function CourseProgress({
  total,
  done,
  minutes,
}: {
  total: number;
  done: number;
  minutes: number;
}) {
  const words = `${done} of ${counted(total, "module")} complete`;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
      <p className="text-sm font-semibold text-text">{words}</p>
      <div
        className="h-1.5 w-36 overflow-hidden rounded-full bg-bg-inset max-sm:w-20"
        role="progressbar"
        aria-label="Course progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={words}
      >
        <div
          className="h-full rounded-full bg-accent transition-[width]"
          style={{ width: `${Math.round((done / total) * 100)}%` }}
        />
      </div>
      {minutes > 0 && <p className="text-xs text-text-muted">{minutes} min left</p>}
    </div>
  );
}

function ViewMode({ value, onChange }: { value: View; onChange: (view: View) => void }) {
  return (
    <div
      role="group"
      aria-label="View mode"
      className="inline-flex h-9 items-center gap-0.5 rounded-full border border-border bg-surface p-1 shadow-[var(--shadow-xs)]"
    >
      {VIEW_NAMES.map(({ value: option, name, icon: Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          aria-label={name}
          title={name}
          onClick={() => onChange(option)}
          className={cn(
            "grid size-7 cursor-pointer place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none",
            option === value
              ? "bg-accent-subtle text-accent-text"
              : "text-text-muted hover:text-text",
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
