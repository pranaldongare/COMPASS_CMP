/**
 * What has happened that concerns her, in the look of her other lists: search and
 * filters over a card to each event. The line says what happened, to what, by whom and
 * when; pressed, it opens in place; its name goes to her own page about it.
 */
"use client";

import { Shapes } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import {
  AuditDetailDialog,
  distinctSentence,
  entityLabel,
  EntityRef,
  eventSentence,
} from "@/components/data-display/audit-detail";
import { FilterBar } from "@/components/data-display/filter-bar";
import {
  FilterDate,
  FilterSelect,
  SearchBox,
  withinDays,
} from "@/components/data-display/filters";
import { LoadFailed } from "@/components/data-display/load-failed";
import {
  Fact,
  RecordCard,
  RecordWait,
  When,
  WhenFact,
} from "@/components/data-display/record-card";
import { RecordList } from "@/components/data-display/record-list";
import { useReturnFocus } from "@/components/data-display/return-focus";
import { useFilters } from "@/components/data-display/url-state";
import { EmptyQueue } from "@/components/ui/graphics";
import { Button, Card, EmptyState } from "@/components/ui/primitives";
import { useNotifications } from "@/features/notifications";
import {
  subjectOf,
  SUBJECTS,
  updateHref,
  updateIcon,
  updateName,
} from "@/features/notifications/kind";
import {
  OUTCOME_COPY,
  REQUEST_TYPE_COPY,
  requestStatusLabel,
  STATUS_COPY,
} from "@/features/rights/components/copy";
import type { AuditEntry, RightsRequestOutcome, RightsRequestStatus } from "@/types";

const FILTERS = ["q", "about", "from", "to"] as const;

export function UpdateList() {
  const updates = useNotifications();
  const { values, set, clear, any } = useFilters(FILTERS);
  const [record, setRecord] = React.useState<AuditEntry | null>(null);

  if (updates.isLoading) return <RecordWait rows={8} />;
  if (updates.error && !updates.data) {
    return (
      <LoadFailed
        what="your updates"
        error={updates.error}
        retry={() => updates.refetch()}
      />
    );
  }

  const word = values.q.trim().toLowerCase();
  const shown = (updates.data?.items ?? []).filter(
    (e) =>
      wordsOf(e).includes(word) &&
      (!values.about || subjectOf(e.event_type)?.value === values.about) &&
      withinDays(e.occurred_at, values.from, values.to),
  );

  return (
    <>
      <FilterBar>
        <SearchBox
          label="Search your updates"
          placeholder="Project, reference or person"
          value={values.q}
          onSubmit={(term) => set("q", term)}
        />
        <FilterSelect
          icon={Shapes}
          label="About"
          value={values.about}
          onChange={(v) => set("about", v)}
          options={SUBJECTS}
          allLabel="All"
        />
        <FilterDate
          label="From"
          value={values.from}
          max={values.to || undefined}
          onChange={(v) => set("from", v)}
        />
        <FilterDate
          label="To"
          value={values.to}
          min={values.from || undefined}
          onChange={(v) => set("to", v)}
        />
        {any && (
          <div>
            <Button variant="ghost" size="sm" onClick={clear}>
              Clear filters
            </Button>
          </div>
        )}
      </FilterBar>

      {shown.length === 0 ? (
        <Card>
          <EmptyState
            illustration={<EmptyQueue />}
            title={any ? "No updates match" : "Nothing to report"}
            description={
              any
                ? "Try another word, or clear the filters."
                : "Events that concern you will appear here as they happen."
            }
          />
        </Card>
      ) : (
        <RecordList
          items={shown}
          label="Your updates"
          keyOf={(e) => e.log_uuid}
          row={(e) => <UpdateCard entry={e} onRecord={() => setRecord(e)} />}
        />
      )}

      {record && <FullRecord entry={record} onClose={() => setRecord(null)} />}
    </>
  );
}

function UpdateCard({ entry: e, onRecord }: { entry: AuditEntry; onRecord: () => void }) {
  const { what, reference } = matterOf(e);
  const stage = stageOf(e);
  const href = updateHref(e);
  return (
    <RecordCard
      icon={updateIcon(e.event_type)}
      title={updateName(e.event_type)}
      nameWidth={11.5}
      href={href ?? undefined}
      openLabel={`Open ${e.entity_noun?.toLowerCase() ?? "record"}`}
      code={what}
      codeWidth={14}
      flags={stage && <span className="flag">{stage}</span>}
      line={reference}
      lineWidth={[20, 27]}
      cols={[
        [10, 15],
        [7.5, 13],
      ]}
      details={[
        ["What happened", distinctSentence(e), "wide"],
        [
          e.entity_noun ?? "Record",
          !e.entity_label ? (
            <EntityRef key="r" entry={e} />
          ) : href ? (
            <Link key="r" href={href}>
              {what}
            </Link>
          ) : (
            what
          ),
        ],
        ["Reference", reference],
        ["Done by", doneBy(e) ?? "The system, no signed-in user"],
        ["When", <When key="w" at={e.occurred_at} />],
        ...(stage ? [["Status after this", stage] as const] : []),
      ]}
      note={
        <Button variant="secondary" size="sm" onClick={onRecord}>
          Full record
        </Button>
      }
    >
      <Fact label="Done by" lead="By">
        {doneBy(e) ?? "the system"}
      </Fact>
      <WhenFact at={e.occurred_at} label="On" />
    </RecordCard>
  );
}

/** All that was recorded, as the trail holds it. */
function FullRecord({ entry, onClose }: { entry: AuditEntry; onClose: () => void }) {
  useReturnFocus();
  return (
    <AuditDetailDialog
      entry={{ ...entry, entity_href: updateHref(entry) }}
      onClose={onClose}
    />
  );
}

/** Every entry here is about her, so one she made herself is by her. */
function doneBy(e: AuditEntry): string | null {
  return e.actor_uuid && e.actor_uuid === e.subject_uuid ? "You" : e.actor_name;
}

/**
 * What it happened to, and its reference. The trail's label is made for the office:
 * "RR-2026-000050 — erasure — Ayesha Deshpande", "NTC-DEVANAGARI-2026 v1 — Devanagari
 * Handwriting Samples". Her own name says nothing to her here, and a code is not the
 * first thing to read.
 */
function matterOf(e: AuditEntry): { what: string; reference?: string } {
  if (!e.entity_label) return { what: "No longer kept" };
  const recorded = e.detail?.reference;
  const parts = entityLabel(e)
    .split(" — ")
    .map((part) => part.replace(` for ${e.subject_name}`, "").trim());
  const reference =
    typeof recorded === "string" ? recorded : parts.find((p) => /^NTC-/.test(p));
  const what = parts
    .map((part) => (reference ? part.replace(reference, "").trim() : part))
    .filter((part) => part && part !== e.subject_name)
    .map((part) =>
      part in REQUEST_TYPE_COPY
        ? REQUEST_TYPE_COPY[part as keyof typeof REQUEST_TYPE_COPY].label
        : part,
    )
    .join(", ");
  return { what: what || e.subject_name || e.entity_noun || "Record", reference };
}

/** Where it left a request: the stage it moved to, or its answer. */
function stageOf(e: AuditEntry): string | null {
  if (!e.event_type.startsWith("rights.")) return null;
  const { to, outcome } = e.detail ?? {};
  if (typeof to === "string" && to in STATUS_COPY) {
    return requestStatusLabel(to as RightsRequestStatus, "self");
  }
  if (typeof outcome === "string" && outcome in OUTCOME_COPY) {
    return OUTCOME_COPY[outcome as RightsRequestOutcome].label;
  }
  return null;
}

/** What she may look for it by. */
function wordsOf(e: AuditEntry): string {
  const { what, reference } = matterOf(e);
  return [
    updateName(e.event_type),
    eventSentence(e),
    subjectOf(e.event_type)?.label,
    what,
    reference,
    stageOf(e),
    doneBy(e),
    e.actor_name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}
