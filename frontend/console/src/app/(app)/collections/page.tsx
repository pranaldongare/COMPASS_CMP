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

import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import * as React from "react";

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
import { Alert, Td, Tr } from "@/components/ui/primitives";
import { useAllCollections } from "@/features/exchange";
import { ProjectFilter } from "@/features/projects/components/project-filter";
import type { CollectionListRow } from "@/types";
import { formatDate } from "@/lib/format";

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

  const withGaps = (query.data?.items ?? []).filter((c) => c.unaccounted > 0);

  return (
    <>
      <PageHeader
        title="Collections"
        description="What was actually collected, per source. The declared count comes from the manifest; the mapped count is what the platform can account for."
      />

      {withGaps.length > 0 && (
        <Alert tone="warning" title="Unaccounted assets on this page" className="mb-4">
          <p>
            {withGaps.length} collection(s) declare more assets than the platform has mapped
            to a subject. Those assets are held without a recorded lawful basis until the
            gap is reconciled.
          </p>
        </Alert>
      )}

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
        columns={["Reference", "Project", "Source", "Collected", "Declared", "Mapped"]}
        widths={{
          Reference: 10.67,
          Project: 16.2,
          Source: 12.93,
          Collected: 7.07,
          Declared: 5.2,
          Mapped: 5.47,
        }}
        keyOf={(c) => c.collection_uuid}
        empty={{
          illustration: <EmptyRecords />,
          title: narrowed ? "No collections match" : "No collections yet",
          description:
            "A collection appears when a manifest is imported, or when an R&D user records a direct collection.",
        }}
        row={(c) => (
          <Tr className={c.unaccounted > 0 ? "bg-warning-subtle/40" : undefined}>
            <Td>
              <Link href={`/collections/${c.collection_uuid}`} className="id-chip">
                {c.source_collection_ref}
              </Link>
              {c.site_label && (
                <p className="mt-0.5 text-xs text-text-subtle">{c.site_label}</p>
              )}
            </Td>
            <Td>
              <Link
                href={`/projects/${c.project_uuid}`}
                className="text-text-muted hover:text-text hover:underline"
              >
                {c.project_name}
              </Link>
            </Td>
            <Td className="text-text-muted">{c.source_name}</Td>
            <Td className="whitespace-nowrap text-text-muted">
              {formatDate(c.collected_on)}
            </Td>
            <Td className="tabular text-text-muted">{c.declared_asset_count}</Td>
            <Td>
              <span className="tabular text-text-muted">{c.mapped_asset_count}</span>
              {c.unaccounted > 0 && (
                <span className="flag is-near ml-2 inline-flex items-center gap-1">
                  <AlertTriangle className="size-3" aria-hidden="true" />
                  {c.unaccounted} unaccounted
                </span>
              )}
            </Td>
          </Tr>
        )}
      />
    </>
  );
}
