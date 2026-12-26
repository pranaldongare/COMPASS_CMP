/**
 * Collections, with their reconciliation gap.
 *
 * `unaccounted` is declared minus mapped, and it is the whole point of this
 * screen. The failure mode that matters is not a rejected import - that is loud
 * and gets fixed. It is 500 assets declared and 480 mapped, with 20 sitting in
 * an unlawful state that nobody has looked at.
 *
 * A non-zero gap is therefore rendered as a warning in the row itself, rather
 * than requiring somebody to open each collection to discover it.
 */
"use client";

import { AlertTriangle, Database, Layers } from "lucide-react";
import * as React from "react";

import {
  counted,
  Fact,
  RecordCard,
  WhenFact,
  When,
} from "@/components/data-display/record-card";
import { PageHeader } from "@/components/layout/app-shell";
import {
  FilterBar,
  FilterDate,
  FilterToggle,
  ResourceList,
  SearchBox,
  useCursorStack,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { EmptyRecords } from "@/components/ui/graphics";
import { useAllCollections } from "@/features/exchange";
import { ProjectFilter } from "@/features/projects/components/project-filter";
import type { CollectionListRow } from "@/types";

export default function CollectionsPage() {
  // The filters are in the address, read with useSearchParams: Next wants a
  // boundary for that.
  return (
    <React.Suspense fallback={null}>
      <CollectionsPageView />
    </React.Suspense>
  );
}

function CollectionsPageView() {
  const stack = useCursorStack();
  // Narrowing (2026-11-30), in the address: words, a project, only those with
  // a gap, and the days collected.
  const [q, setQ] = useFilterParam("q");
  const [project, setProject] = useFilterParam("project");
  const [gap, setGap] = useFilterParam("gap");
  const [from, setFrom] = useFilterParam("from");
  const [to, setTo] = useFilterParam("to");
  const narrowed = Boolean(q || project || gap || from || to);
  const query = useAllCollections({
    q: q || undefined,
    project: project || undefined,
    gap: gap ? true : undefined,
    from: from || undefined,
    to: to || undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });
  const set = (apply: () => void) => {
    apply();
    stack.reset();
  };

  return (
    <>
      <PageHeader
        title="Collections"
        description="What was actually collected, per source. The declared count comes from the manifest; the mapped count is what the platform can account for."
      />

      <FilterBar>
        <SearchBox
          label="Search"
          value={q}
          instant={false}
          placeholder="Reference, project, source or site"
          onSubmit={(term) => set(() => setQ(term))}
        />
        <ProjectFilter value={project} onChange={(v) => set(() => setProject(v))} />
        <FilterToggle
          label="Assets unaccounted for"
          checked={Boolean(gap)}
          onChange={(on) => set(() => setGap(on ? "1" : ""))}
        />
        <FilterDate
          label="Collected from"
          value={from}
          max={to || undefined}
          onChange={(v) => set(() => setFrom(v))}
        />
        <FilterDate
          label="Collected to"
          value={to}
          min={from || undefined}
          onChange={(v) => set(() => setTo(v))}
        />
      </FilterBar>

      <ResourceList<CollectionListRow>
        query={query}
        stack={stack}
        caption="Collections across all projects in scope"
        keyOf={(c) => c.collection_uuid}
        empty={{
          illustration: <EmptyRecords />,
          title: narrowed ? "No collections match" : "No collections yet",
          description:
            "A collection appears when a manifest is imported, or when an R&D user records a direct collection.",
        }}
        asList
        row={(c) => (
          <RecordCard
            icon={Layers}
            title={c.project_name}
            href={`/collections/${c.collection_uuid}`}
            flags={
              c.unaccounted > 0 && (
                <span className="flag is-near">
                  <AlertTriangle aria-hidden="true" /> {c.unaccounted} unaccounted
                </span>
              )
            }
            code={c.source_collection_ref}
            codeWidth={10.2}
            nameWidth={14.25}
            cols={[[15.4, 28], 9.5, 9.5]}
            details={[
              ["Project", c.project_name],
              ["Site", c.site_label],
              ["Source", `${c.source_name} (${c.source_code})`],
              ["Collected on", <When key="c" at={c.collected_on} dateOnly />],
              ["Assets declared", c.declared_asset_count],
              ["Assets mapped", c.mapped_asset_count],
              ["Assets unaccounted for", c.unaccounted],
              ["Recorded", <When key="r" at={c.created_at} />],
              ["Agent reference", c.agent_ref],
            ]}
            openLabel="Open collection"
          >
            <Fact
              icon={Database}
              label={c.site_label ? `at ${c.site_label}` : "Source"}
              both={c.site_label ? "wide" : false}
            >
              {c.source_name}
            </Fact>
            <Fact label={c.declared_asset_count > 0 ? "Assets declared" : "None declared"}>
              {c.declared_asset_count > 0
                ? `${c.mapped_asset_count} of ${counted(c.declared_asset_count, "asset")} mapped`
                : `${counted(c.mapped_asset_count, "asset")} mapped`}
            </Fact>
            <WhenFact at={c.collected_on} label="Collected" dateOnly />
          </RecordCard>
        )}
      />
    </>
  );
}
