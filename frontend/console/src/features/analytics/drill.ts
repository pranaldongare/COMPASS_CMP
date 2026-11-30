/**
 * A chart's clicks (2026-11-30): its title opens the figure; a part of it
 * opens the register narrowed to that part, for the period counted - or,
 * where no register can show the part, the figure broken down that way. A
 * register the reader's role has no page for is never offered.
 */
"use client";

import * as React from "react";

import { drillTarget, figureHref, type DrillPeriod } from "@/features/analytics/links";
import type { AnalyticsFilters } from "@/features/analytics/components/toolbar";
import { canSee } from "@/lib/permissions";
import { useAuth } from "@/providers";
import type { Figures } from "@/types";

export interface Drill {
  /** The figure's own page, broken down by `dim` when given. */
  figure: (key: string, dim?: string) => string;
  /** The register for the figure, or one part of it; else the figure's page. */
  part: (key: string, dim?: string, part?: string | null) => string;
  /** The register only, or null. */
  register: (key: string, dim?: string, part?: string | null) => string | null;
}

export function useDrill(
  data: Figures | undefined,
  filters: AnalyticsFilters,
  section: string,
): Drill {
  const { me } = useAuth();
  return React.useMemo(() => {
    const period: DrillPeriod | null = data
      ? { start_date: data.period.start_date, end_date: data.period.end_date }
      : null;
    const kindOf = (key: string) => data?.metrics.find((m) => m.key === key)?.kind;
    const figure = (key: string, dim?: string) => figureHref(key, filters, section, dim);
    const register = (key: string, dim?: string, part?: string | null) => {
      const t = drillTarget(key, { kind: kindOf(key), period, dim, part });
      return t && canSee(me, t.nav) ? t.href : null;
    };
    return {
      figure,
      register,
      part: (key, dim, part) => register(key, dim, part) ?? figure(key, dim),
    };
  }, [data, filters, section, me]);
}
