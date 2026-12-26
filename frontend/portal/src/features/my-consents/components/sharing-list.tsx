/**
 * Who her data went to (s.11(1)(b)): a card to each file of it that left, in the
 * look of her consents. Where the file was not for one collection site, the record
 * names nobody who received it, and the card says so.
 */
"use client";

import { Building2, FolderKanban, Share2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { FilterBar } from "@/components/data-display/filter-bar";
import {
  FilterDate,
  FilterSelect,
  SearchBox,
  withinDays,
} from "@/components/data-display/filters";
import {
  Fact,
  RecordCard,
  RecordWait,
  When,
  WhenFact,
} from "@/components/data-display/record-card";
import { RecordList } from "@/components/data-display/record-list";
import { useFilters } from "@/components/data-display/url-state";
import { EmptyRecords } from "@/components/ui/graphics";
import { Button, Card, EmptyState } from "@/components/ui/primitives";
import { LoadFailed } from "@/components/data-display/load-failed";
import { useMyConsents, useMyDisclosures } from "@/features/my-consents/queries";
import { humanise, initials } from "@/lib/format";
import type { Disclosure } from "@/types";

const FILTERS = ["q", "project", "from", "to"] as const;

/** What the file was, in her words; the staff's names for them are the tool's. */
const KIND: Record<string, string> = {
  project_export: "Project records",
  dct_consented_list: "List for data collection",
  consented_list: "List of consents",
  collection_pack: "Collection pack",
};
const kindOf = (d: Disclosure) => KIND[d.export_type] ?? humanise(d.export_type);
const recipientOf = (d: Disclosure) => d.processor_name ?? d.site_label;

export function SharingList() {
  const disclosures = useMyDisclosures();
  // The consent each was shared under, for the way to it.
  const consents = useMyConsents();
  const { values, set, clear, any } = useFilters(FILTERS);

  if (disclosures.isLoading) return <RecordWait rows={4} />;
  if (disclosures.error && !disclosures.data) {
    return (
      <LoadFailed
        what="where your data was shared"
        error={disclosures.error}
        retry={() => disclosures.refetch()}
      />
    );
  }

  const all = disclosures.data ?? [];
  const word = values.q.trim().toLowerCase();
  const shown = all.filter(
    (d) =>
      `${d.project_name} ${recipientOf(d) ?? ""} ${kindOf(d)}`
        .toLowerCase()
        .includes(word) &&
      (!values.project || d.project_uuid === values.project) &&
      withinDays(d.exported_at, values.from, values.to),
  );
  const projects = [...new Map(all.map((d) => [d.project_uuid, d.project_name]))].map(
    ([value, label]) => ({ value, label }),
  );

  return (
    <>
      <FilterBar>
        <SearchBox
          label="Search data sharing"
          placeholder="Project or organisation"
          value={values.q}
          onSubmit={(term) => set("q", term)}
        />
        <FilterSelect
          icon={FolderKanban}
          label="Project"
          value={values.project}
          onChange={(v) => set("project", v)}
          options={projects}
          allLabel="All projects"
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
            illustration={<EmptyRecords />}
            title={any && all.length > 0 ? "No records match" : "No sharing recorded"}
            description={
              any && all.length > 0
                ? "Try another word, or clear the filters."
                : "None of your data has been sent to another organisation."
            }
          />
        </Card>
      ) : (
        <RecordList
          items={shown}
          label="Data sharing"
          keyOf={(d) => d.export_uuid}
          row={(d) => {
            const recipient = recipientOf(d) ?? (
              <span className="rec-none">Recipient not recorded</span>
            );
            const consent = consents.data?.find((c) => c.project_uuid === d.project_uuid);
            return (
              <RecordCard
                icon={Share2}
                mark={initials(d.project_name)}
                title={d.project_name}
                nameWidth={18}
                cols={[[18, 26], 14, [10.25, 14]]}
                details={[
                  ["Project", d.project_name],
                  ["Received by", recipient],
                  ["What was shared", kindOf(d)],
                  ["Shared", <When key="at" at={d.exported_at} />],
                  ["Collection site", d.site_label ?? "Whole project"],
                  [
                    "Your consent",
                    consent && (
                      <Link key="c" href={`/my-consents?consent=${consent.consent_uuid}`}>
                        {consent.notice_code}
                      </Link>
                    ),
                  ],
                ]}
              >
                <Fact icon={Building2} label="Received by">
                  {recipient}
                </Fact>
                <Fact label="What was shared">{kindOf(d)}</Fact>
                <WhenFact at={d.exported_at} label="Shared" />
              </RecordCard>
            );
          }}
        />
      )}
    </>
  );
}
