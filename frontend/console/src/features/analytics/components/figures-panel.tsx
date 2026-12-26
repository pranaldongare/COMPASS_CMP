/**
 * A tab of figures, as a dashboard: the scorecard, the analytics, your work, the
 * platform's health, data quality (2026-12-25; tiles in groups before).
 *
 * The figures are one request; what a chart borrows from another tab, for a role
 * that may read it, is a second. The last answer stays on the page, fainter,
 * while a new period is counted.
 */
"use client";

import * as React from "react";

import { Alert, EmptyState } from "@/components/ui/primitives";
import {
  type Board,
  BoardWait,
  useBoard,
} from "@/features/analytics/components/boards/board";
import {
  BORROWED,
  ConsentBoard,
} from "@/features/analytics/components/boards/consent-board";
import { HealthBoard } from "@/features/analytics/components/boards/health-board";
import { QualityBoard } from "@/features/analytics/components/boards/quality-board";
import { ScorecardBoard } from "@/features/analytics/components/boards/scorecard-board";
import { WorkBoard } from "@/features/analytics/components/boards/work-board";
import {
  type AnalyticsFilters,
  DEFAULT_PERIOD,
  periodParams,
  type useAnalyticsFilters,
} from "@/features/analytics/components/toolbar";
import { useFigures } from "@/features/analytics/queries";
import { cn } from "@/lib/format";
import type { Catalogue, Figures } from "@/types";

const BOARDS: Record<string, React.ComponentType<{ board: Board }>> = {
  management: ScorecardBoard,
  analytics: ConsentBoard,
  mine: WorkBoard,
  health: HealthBoard,
  quality: QualityBoard,
};

/** What a tab's charts read beyond its own figures. */
const ALSO: Record<string, string[]> = {
  management: ["consent.partial"],
  analytics: BORROWED,
};

export function FiguresPanel({
  section,
  catalogue,
  filters,
  set,
}: {
  section: string;
  catalogue: Catalogue;
  filters: AnalyticsFilters;
  set: ReturnType<typeof useAnalyticsFilters>[1];
}) {
  const period = periodParams(filters);
  const office = catalogue.may_choose_office ? filters.office || undefined : undefined;
  const base = { ...(period ?? { period: DEFAULT_PERIOD }), office };
  const asked = { ...base, compare: filters.compare };
  const own = useFigures({ section, ...asked }, period !== null);
  const more = (ALSO[section] ?? []).filter((k) =>
    catalogue.metrics.some((m) => m.key === k && m.section !== section),
  );
  const also = useFigures({ keys: more, ...asked }, period !== null && more.length > 0);

  const data = React.useMemo<Figures | undefined>(
    () =>
      own.data && {
        ...own.data,
        metrics: [...own.data.metrics, ...(also.data?.metrics ?? [])],
      },
    [own.data, also.data],
  );
  const board = useBoard({ section, catalogue, filters, set, base, data });

  if (period === null) return null;
  if (own.isError)
    return (
      <Alert tone="danger" title="Could not count these figures">
        {own.error.userMessage()}
      </Alert>
    );
  if (!board || also.isLoading) return <BoardWait />;
  if (own.data!.metrics.length === 0)
    return <EmptyState title="No figures for your role" />;

  const Shown = BOARDS[section];
  return (
    <div
      aria-busy={own.isFetching || undefined}
      className={cn("space-y-3 transition-opacity", own.isPlaceholderData && "opacity-60")}
    >
      <Shown board={board} />
    </div>
  );
}
