/**
 * The ready-made audit reports: one question of the trail, for a period. The
 * shape of the answer first - when, what and by whom - then its entries a page at
 * a time, newest first. An officer reads their own office's.
 *
 * The charts are always of the whole report; an event or a role pressed in one
 * narrows the entries under them, and stays lit.
 */
"use client";

import { ChartColumn, ChartSpline, Cog, ScrollText, UsersRound } from "lucide-react";
import * as React from "react";

import {
  ChartPanel,
  ColumnChart,
  number,
  percent,
  RingChart,
  StackedArea,
} from "@/components/charts";
import { Pager, useLocalStack } from "@/components/data-display/pager";
import {
  Fact,
  PersonFact,
  RecordCard,
  RecordWait,
  When,
  WhenFact,
} from "@/components/data-display/record-card";
import {
  FilterSelect,
  SearchBox,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { Alert, Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { type Draw, Rows, slotAt } from "@/features/analytics/components/boards/board";
import { MakeReport } from "@/features/analytics/components/make-report";
import {
  type AnalyticsFilters,
  AnalyticsToolbar,
  DEFAULT_PERIOD,
  periodParams,
  type useAnalyticsFilters,
} from "@/features/analytics/components/toolbar";
import { roleTitle } from "@/features/analytics/format";
import { moments, stretch } from "@/features/analytics/measures";
import { useAuditReport } from "@/features/analytics/queries";
import { useAuditVocabulary } from "@/features/audit";
import { kindIcon } from "@/features/audit/icons";
import { eventWords, spelled } from "@/features/audit/words";
import { humanise } from "@/lib/format";
import type {
  AuditReport,
  AuditReportRow,
  AuditReportSummary,
  Catalogue,
  Figures,
} from "@/types";

const EVENTS = 6;

/** The report's days, as the lines of a figure are. */
function byDay(report: AuditReport, shape: AuditReportSummary): Figures {
  return {
    period: report.period,
    previous: null,
    office: null,
    dim: null,
    grain: "day",
    threshold: 1,
    metrics: [
      {
        series: (shape.by_day ?? []).map((d) => ({
          bucket: d.day,
          value: d.count,
          suppressed: false,
        })),
      } as Figures["metrics"][number],
    ],
  };
}

export function AuditPanel({
  catalogue,
  filters,
  set,
  onMade,
}: {
  catalogue: Catalogue;
  filters: AnalyticsFilters;
  set: ReturnType<typeof useAnalyticsFilters>[1];
  onMade: () => void;
}) {
  const reports = catalogue.audit_reports;
  // The report and what narrows it, in the address: a link opens the same entries.
  const [keyParam, setKey] = useFilterParam("report", reports[0]?.key ?? "");
  const key = reports.some((r) => r.key === keyParam) ? keyParam : (reports[0]?.key ?? "");
  const [event, setEvent] = useFilterParam("audit_event");
  const [role, setRole] = useFilterParam("audit_role");
  const [q, setQ] = useFilterParam("audit_q");
  const [lit, setLit] = React.useState<string | null>(null);
  const period = periodParams(filters);
  const asked = period ?? { period: DEFAULT_PERIOD };
  // Cursor paging: the cursors of the pages before this one, kept for one
  // question - choosing another starts again at the newest.
  const stack = useLocalStack(`${key}|${JSON.stringify(period)}|${event}|${role}|${q}`);

  const whole = useAuditReport(
    key,
    { ...asked, q: q || undefined, limit: 1 },
    period !== null,
  );
  const query = useAuditReport(
    key,
    {
      ...asked,
      cursor: stack.cursor,
      limit: stack.limit,
      event: event || undefined,
      role: role || undefined,
      q: q || undefined,
    },
    period !== null,
  );
  const vocabulary = useAuditVocabulary();
  const known = (type: string) =>
    vocabulary.data?.event_types.find((x) => x.value === type);
  const eventName = (type: string) => {
    const label = known(type)?.label;
    return label ? spelled(label) : eventWords(type);
  };

  if (reports.length === 0) return null;
  const info = reports.find((r) => r.key === key) ?? reports[0];
  const shape = (whole.data?.summary ?? {}) as AuditReportSummary;
  const total = shape.total ?? 0;
  const days = whole.data && byDay(whole.data, shape);
  const over = days ? moments(days) : [];
  const count = new Map((shape.by_day ?? []).map((d) => [d.day, d.count]));
  const values = over.map((m) => count.get(m.key) ?? 0);
  const peak = Math.max(0, ...values);
  const busiest = shape.by_event?.[0];
  const leader = shape.by_actor_role?.[0];

  const when: Draw = (at) => (
    <ChartPanel
      key="when"
      icon={ChartSpline}
      title="Entries over time"
      answer={{
        value: number(peak),
        words: `at the peak, ${over[values.indexOf(peak)]?.short}`,
      }}
      {...at}
    >
      <StackedArea
        moments={over}
        name="Entries by day"
        empty="Too few days to draw."
        layers={[{ key: "entries", name: "Entries", slot: 3, values }]}
        onRange={(from, to) => {
          const { start, end } = stretch(from, to, days!);
          set.setPeriod("custom");
          set.setStart(start);
          set.setEnd(end);
        }}
      />
    </ChartPanel>
  );
  const what: Draw | null = !busiest
    ? null
    : (at) => (
        <ChartPanel
          key="what"
          icon={ChartColumn}
          title="What happened"
          answer={{ value: percent(busiest.count, total), words: eventName(busiest.key) }}
          {...at}
        >
          <ColumnChart
            columns={(shape.by_event ?? [])
              .filter((r, i) => i < EVENTS || r.key === event)
              .map((r) => ({
                ...r,
                name: eventName(r.key),
                of: known(r.key)?.group_label,
                picked: event === r.key,
                onPick: () => setEvent(event === r.key ? "" : r.key),
              }))}
            total={total}
            empty="No entries."
          />
        </ChartPanel>
      );
  const who: Draw | null = !leader
    ? null
    : (at) => (
        <ChartPanel
          key="who"
          icon={UsersRound}
          title="Who did it"
          answer={{
            value: percent(leader.count, total),
            words: `by ${roleTitle(leader.key)}`,
          }}
          {...at}
        >
          <RingChart
            rows={(shape.by_actor_role ?? []).map((r, i) => ({
              ...r,
              name: roleTitle(r.key),
              slot: slotAt(i),
              picked: role === r.key,
              onPick: () => setRole(role === r.key ? "" : r.key),
            }))}
            centre="entries"
            empty="No entries."
            lit={lit}
            onLit={setLit}
          />
        </ChartPanel>
      );

  return (
    <>
      <AnalyticsToolbar
        catalogue={catalogue}
        filters={filters}
        set={set}
        showCompare={false}
        showOffice={false}
        more={[
          <FilterSelect
            key="report"
            label="Report"
            value={key}
            onChange={(v) => {
              if (!v) return;
              setKey(v);
              setEvent("");
            }}
            options={reports.map((r) => ({ value: r.key, label: r.title }))}
            allLabel={null}
          />,
          <SearchBox
            key="search"
            label="Search"
            value={q}
            instant={false}
            placeholder="A reference, a name, a reason"
            onSubmit={setQ}
          />,
          (event || role) && (
            <span key="all">
              <Button
                variant="ghost"
                onClick={() => {
                  setEvent("");
                  setRole("");
                }}
              >
                Every entry
              </Button>
            </span>
          ),
        ]}
        action={
          period && (
            <MakeReport
              catalogue={catalogue}
              kind="audit"
              params={{ ...period, audit: info.key }}
              onMade={onMade}
            />
          )
        }
      />
      <p className="sr-only">{info.description}</p>
      {period === null ? null : query.isError || whole.isError ? (
        <Alert tone="danger" title="Could not read this audit report">
          {(query.error ?? whole.error)!.userMessage()}
        </Alert>
      ) : !query.data || !whole.data ? (
        <div className="space-y-3">
          <Skeleton className="h-80 rounded-2xl" />
          <RecordWait />
        </div>
      ) : total === 0 ? (
        <Card className="rounded-2xl">
          <EmptyState
            icon={<ScrollText />}
            title={`Nothing in ${whole.data.period.label}`}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          <Rows rows={[[when, what, who]]} />
          <div className="record-list" aria-label={info.title}>
            {query.data.items.map((row) => (
              <EntryCard
                key={row.log_uuid}
                row={row}
                title={eventName(row.event_type)}
                area={known(row.event_type)?.group_label}
              />
            ))}
          </div>
          <Pager
            stack={stack}
            shown={query.data.items.length}
            total={query.data.total}
            hasNext={Boolean(query.data.next_cursor)}
            onNext={() => stack.next(query.data!.next_cursor)}
          />
        </div>
      )}
    </>
  );
}

/** One entry of the report; it opens the record it is about. */
function EntryCard({
  row: r,
  title,
  area,
}: {
  row: AuditReportRow;
  title: string;
  area: string | undefined;
}) {
  const about =
    r.entity_label ??
    r.subject_name ??
    r.entity_noun ??
    (r.entity_type ? humanise(r.entity_type) : null);
  return (
    <RecordCard
      icon={kindIcon(r.event_type)}
      title={title}
      href={r.entity_href ?? undefined}
      openLabel="Open the record"
      line={area}
      lineWidth={[10, 16]}
      cols={[
        [12, 18],
        [17, 24],
        [9, 11],
      ]}
      details={[
        ["Area", area],
        ["Done by", r.actor_name ?? "The platform"],
        ["Their role", r.actor_role && roleTitle(r.actor_role)],
        ["When", <When key="w" at={r.occurred_at} />],
        ["Record", r.entity_label ?? r.entity_noun],
        ["About", r.subject_name ?? "Nobody"],
      ]}
    >
      {r.actor_name ? (
        <PersonFact name={r.actor_name} label={roleTitle(r.actor_role)} />
      ) : (
        <Fact icon={Cog} label="Done by the platform">
          System
        </Fact>
      )}
      <Fact label="The record">{about ?? <span className="rec-none">No record</span>}</Fact>
      <WhenFact at={r.occurred_at} />
    </RecordCard>
  );
}
