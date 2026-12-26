/**
 * The record of processing: what is collected and how long it is kept, who
 * processes it, and under them the three registers it is made of - purposes,
 * processors and data sources - as they stand today, whatever the period.
 *
 * A count on top opens its register. A kind of data, a length of time or a kind
 * of processor pressed in a chart is what the register is searched for.
 */
"use client";

import {
  Building2,
  Database,
  Globe2,
  type LucideIcon,
  Target,
  Waypoints,
} from "lucide-react";
import * as React from "react";

import {
  ChartChoice,
  ChartPanel,
  FlowChart,
  type Metric,
  MetricTiles,
  number,
  percent,
  RingChart,
} from "@/components/charts";
import { useLocalStack, usePaged } from "@/components/data-display/pager";
import {
  ChipsFact,
  Fact,
  RecordCard,
  StateFact,
  When,
  WhenFact,
} from "@/components/data-display/record-card";
import {
  FilterSelect,
  SearchBox,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { Alert, Card, EmptyState } from "@/components/ui/primitives";
import { StatusBadge, statusLabel } from "@/components/ui/status";
import {
  BoardWait,
  type Draw,
  Rows,
  slotAt,
} from "@/features/analytics/components/boards/board";
import { MakeReport } from "@/features/analytics/components/make-report";
import {
  type AnalyticsFilters,
  AnalyticsToolbar,
  type useAnalyticsFilters,
} from "@/features/analytics/components/toolbar";
import { officeLabel } from "@/features/analytics/format";
import { useInventory } from "@/features/analytics/queries";
import { formatDuration, humanise } from "@/lib/format";
import { canSee, type NavKey } from "@/lib/permissions";
import { useAuth } from "@/providers";
import type { Catalogue, Inventory } from "@/types";

type Row = Record<string, unknown>;
type Register = keyof Inventory;

const REGISTERS: { key: Register; name: string; icon: LucideIcon; nav: NavKey }[] = [
  { key: "purposes", name: "Purposes", icon: Target, nav: "purposes" },
  { key: "processors", name: "Processors", icon: Building2, nav: "processors" },
  { key: "sources", name: "Data sources", icon: Database, nav: "sources" },
];

const text = (v: unknown) => (v === null || v === undefined || v === "" ? null : String(v));
const words = (v: unknown) => humanise(text(v) ?? "");
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
const yes = (v: unknown) => (v ? "Yes" : "No");

const COUNTRY = new Intl.DisplayNames(["en"], { type: "region", fallback: "code" });
/** "IN" is India; a code nobody has a name for stays as it is. */
function country(v: unknown): string {
  const code = text(v);
  if (!code) return "Not recorded";
  try {
    return COUNTRY.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}
const basis = (v: unknown) => (v === "consent_s6" ? "Consent s.6" : words(v));
const runBy = (r: Row) => (r.is_in_house ? "Our own team" : "Another organisation");

/** Everything a row says, for the search. */
function said(r: Row): string {
  return [
    ...[
      "name",
      "purpose_code",
      "legal_name",
      "contract_ref",
      "source_code",
      "processor",
    ].map((k) => text(r[k])),
    ...["type", "status", "retention_basis", "source_role", "exchange_mode"].map((k) =>
      words(r[k]),
    ),
    ...list(r.data_categories).map(humanise),
    r.lawful_basis ? basis(r.lawful_basis) : null,
    r.retention_period ? formatDuration(String(r.retention_period)) : null,
    "location_country" in r
      ? `${country(r.location_country)} ${text(r.location_country)}`
      : null,
    "is_in_house" in r ? runBy(r) : null,
    r.office ? officeLabel(String(r.office)) : null,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** How many rows have each value, the most first. */
function tally(rows: Row[], of: (r: Row) => string) {
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(of(r), (counts.get(of(r)) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ key: name, name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const PROCESSED: { value: string; name: string; of: (r: Row) => string }[] = [
  { value: "type", name: "Kind", of: (r) => words(r.type) },
  { value: "country", name: "Country", of: (r) => country(r.location_country) },
  { value: "run", name: "Run by", of: runBy },
];

export function InventoryPanel({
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
  const office = catalogue.may_choose_office ? filters.office || undefined : undefined;
  const query = useInventory(office);
  // The register, the words and the status, in the address.
  const [q, setQ] = useFilterParam("inv_q");
  const [status, setStatus] = useFilterParam("inv_status");
  const [asked, setAsked] = useFilterParam("inv", "purposes");
  const open = REGISTERS.find((r) => r.key === asked) ?? REGISTERS[0];

  const statuses = React.useMemo(() => {
    const all = new Set<string>();
    for (const { key } of REGISTERS)
      for (const row of query.data?.[key] ?? [])
        if (row.status) all.add(String(row.status));
    return [...all].sort();
  }, [query.data]);
  /** Searches a register for what a chart was pressed on; again takes it off. */
  const ask = (register: Register, name: string) => ({
    picked: open.key === register && q === name,
    onPick: () => {
      setAsked(register);
      setQ(open.key === register && q === name ? "" : name);
    },
  });

  return (
    <>
      <AnalyticsToolbar
        catalogue={catalogue}
        filters={filters}
        set={set}
        showCompare={false}
        showPeriod={false}
        more={[
          <SearchBox
            key="search"
            label="Search"
            value={q}
            placeholder="A name, a kind of data, a country"
            onSubmit={setQ}
          />,
          <FilterSelect
            key="status"
            label="Status"
            value={status}
            onChange={setStatus}
            options={statuses.map((v) => ({ value: v, label: humanise(v) }))}
            allLabel="Any status"
          />,
        ]}
        action={
          <MakeReport
            catalogue={catalogue}
            kind="data_inventory"
            params={{ office: (office as "rnd" | "hr" | undefined) ?? null }}
            label="Make the record a report"
            onMade={onMade}
          />
        }
      />
      {query.isError ? (
        <Alert tone="danger" title="Could not read the record of processing">
          {query.error.userMessage()}
        </Alert>
      ) : !query.data ? (
        <BoardWait />
      ) : (
        <div className="space-y-3">
          <MetricTiles
            metrics={REGISTERS.map(({ key, name, icon }): Metric<string> => {
              const rows = query.data[key];
              const active = rows.filter((r) => r.status === "active").length;
              return {
                key,
                name,
                count: rows.length,
                hint: `${number(active)} active`,
                icon,
                trend: [],
              };
            })}
            value={open.key}
            onChange={setAsked}
          />
          <Charts inventory={query.data} ask={ask} />
          <Records
            key={`${open.key}|${q}|${status}`}
            register={open}
            rows={query.data[open.key].filter(
              (r) =>
                (!status || r.status === status) &&
                q
                  .toLowerCase()
                  .split(/\s+/)
                  .every((w) => said(r).includes(w)),
            )}
          />
        </div>
      )}
    </>
  );
}

function Charts({
  inventory,
  ask,
}: {
  inventory: Inventory;
  ask: (register: Register, name: string) => { picked: boolean; onPick: () => void };
}) {
  const [on, setOn] = React.useState<{ left?: string; right?: string } | null>(null);
  const [split, setSplit] = React.useState(PROCESSED[0].value);
  const [lit, setLit] = React.useState<string | null>(null);

  const { purposes, processors } = inventory;
  const kept = (r: Row) => formatDuration(text(r.retention_period));
  const days = (name: string) =>
    Number.parseInt(
      String(purposes.find((r) => kept(r) === name)?.retention_period ?? "0"),
      10,
    );
  const kinds = tally(
    purposes.flatMap((r) => list(r.data_categories).map((c) => ({ c }))),
    (r) => humanise(String(r.c)),
  );
  const lengths = tally(purposes, kept).sort((a, b) => days(a.name) - days(b.name));
  const uses = (kind: string, length: string) =>
    purposes.filter(
      (r) =>
        kept(r) === length && list(r.data_categories).some((c) => humanise(c) === kind),
    ).length;
  const longest = lengths[lengths.length - 1];

  const flow: Draw | null =
    kinds.length < 2
      ? null
      : (at) => (
          <ChartPanel
            key="flow"
            icon={Waypoints}
            title="What is collected, and how long it is kept"
            answer={{
              value: longest.name,
              words: `at the longest, for ${longest.count} of ${purposes.length} purposes`,
            }}
            {...at}
          >
            <div className="flex min-h-104 flex-1 flex-col">
              <FlowChart
                left={kinds.slice(0, 12).map((k) => ({ ...k, ...ask("purposes", k.name) }))}
                right={lengths.map((l) => ({ ...l, ...ask("purposes", l.name) }))}
                count={uses}
                name="Kinds of data by how long they are kept"
                one="use"
                many="uses"
                lit={on}
                onLit={setOn}
                onPick={() => undefined}
                empty="No purposes."
              />
            </div>
          </ChartPanel>
        );

  const by = PROCESSED.find((p) => p.value === split) ?? PROCESSED[0];
  const parted = tally(processors, by.of);
  const who: Draw | null =
    processors.length === 0
      ? null
      : (at) => (
          <ChartPanel
            key="who"
            icon={Globe2}
            title="Who processes it"
            answer={{
              value: percent(parted[0].count, processors.length),
              words: parted[0].name,
            }}
            aside={
              <ChartChoice
                label="Processors by"
                value={split}
                onChange={setSplit}
                options={PROCESSED.map(({ value, name }) => ({ value, name }))}
              />
            }
            {...at}
          >
            <RingChart
              rows={parted.map((p, i) => ({
                ...p,
                slot: slotAt(i),
                ...ask("processors", p.name),
              }))}
              centre="processors"
              empty="No processors."
              lit={lit}
              onLit={setLit}
            />
          </ChartPanel>
        );
  return <Rows rows={[[flow, who]]} />;
}

function Records({
  register,
  rows,
}: {
  register: (typeof REGISTERS)[number];
  rows: Row[];
}) {
  const { me } = useAuth();
  const { shown, foot } = usePaged(rows, useLocalStack());
  const opens = canSee(me, register.nav);
  const link = (uuid: unknown) =>
    opens && uuid ? `/${register.key}/${String(uuid)}` : undefined;
  if (rows.length === 0)
    return (
      <Card className="rounded-2xl">
        <EmptyState title={`No ${register.name.toLowerCase()} match`} />
      </Card>
    );
  const Entry = CARDS[register.key];
  return (
    <>
      <h2 className="flex items-center gap-2 px-1 pt-2 text-sm font-semibold text-accent-text">
        <register.icon className="size-4" aria-hidden="true" />
        {register.name}
      </h2>
      <div className="record-list" aria-label={register.name}>
        {shown.map((r, i) => (
          <Entry
            key={String(r.purpose_uuid ?? r.processor_uuid ?? r.source_uuid ?? i)}
            row={r}
            href={link(r.purpose_uuid ?? r.processor_uuid ?? r.source_uuid)}
          />
        ))}
      </div>
      {foot}
    </>
  );
}

interface EntryProps {
  row: Row;
  href?: string;
}

const CARDS: Record<Register, React.ComponentType<EntryProps>> = {
  purposes: function Purpose({ row: r, href }) {
    const kept = formatDuration(text(r.retention_period));
    return (
      <RecordCard
        icon={Target}
        title={String(r.name)}
        href={href}
        openLabel="Open purpose"
        code={text(r.purpose_code)}
        codeWidth={9.9}
        cols={[[14.5, 20], [8, 11], 6]}
        details={[
          ["Data used", list(r.data_categories).map(humanise).join(", ")],
          ["Lawful basis", basis(r.lawful_basis)],
          ["Kept for", `${kept}, ${words(r.retention_basis).toLowerCase()}`],
          [
            "Consent stays valid",
            r.consent_validity_period
              ? formatDuration(String(r.consent_validity_period))
              : "Until withdrawn",
          ],
          ["May leave India", yes(r.cross_border_permitted)],
          ["May cover children", yes(r.permitted_for_minors)],
          ["Office", officeLabel(text(r.office))],
        ]}
      >
        <ChipsFact items={list(r.data_categories).map(humanise)} />
        <Fact lead="Kept" label="How long it is kept">
          {kept}
        </Fact>
        <StateFact>
          <StatusBadge kind="purpose" value={String(r.status)} />
        </StateFact>
      </RecordCard>
    );
  },
  processors: function Processor({ row: r, href }) {
    return (
      <RecordCard
        icon={Building2}
        title={String(r.legal_name)}
        href={href}
        openLabel="Open processor"
        nameWidth={16}
        line={words(r.type)}
        lineWidth={5}
        cols={[[9, 12], [10, 14], 6, [11, 13]]}
        details={[
          ["Kind", words(r.type)],
          ["Run by", runBy(r)],
          ["Country", country(r.location_country)],
          ["Contract", text(r.contract_ref)],
          [
            "Security confirmed",
            <When key="s" at={text(r.security_confirmed_at)} dateOnly />,
          ],
          ["Status", statusLabel("record", String(r.status))],
        ]}
      >
        <Fact icon={Globe2} label="Country">
          {country(r.location_country)}
        </Fact>
        <Fact label="Run by">{runBy(r)}</Fact>
        <StateFact>
          <StatusBadge kind="record" value={String(r.status)} />
        </StateFact>
        <WhenFact at={text(r.security_confirmed_at)} label="Confirmed" dateOnly />
      </RecordCard>
    );
  },
  sources: function Source({ row: r, href }) {
    return (
      <RecordCard
        icon={Database}
        title={String(r.name)}
        href={href}
        openLabel="Open source"
        code={text(r.source_code)}
        codeWidth={9}
        cols={[[16, 22], [8, 10], 6]}
        details={[
          ["Processor", text(r.processor)],
          ["Role", words(r.source_role)],
          ["Exchange", words(r.exchange_mode)],
          ["Status", statusLabel("record", String(r.status))],
        ]}
      >
        <Fact icon={Building2} label="Processor">
          {text(r.processor) ?? <span className="rec-none">Nobody yet</span>}
        </Fact>
        <Fact label="How data comes">{words(r.exchange_mode)}</Fact>
        <StateFact>
          <StatusBadge kind="record" value={String(r.status)} />
        </StateFact>
      </RecordCard>
    );
  },
};
