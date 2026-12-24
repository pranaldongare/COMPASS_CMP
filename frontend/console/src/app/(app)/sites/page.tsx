/**
 * Collection sites.
 *
 * A site is not an internal detail: it becomes a *recipient* named in the
 * published notice, generated from this list at publication. So this page is
 * also the answer to "where does our data actually go", and adding a site to a
 * project whose notice is already published is a material change requiring a new
 * notice version.
 */
"use client";

import Link from "next/link";
import * as React from "react";

import { Stacked } from "@/components/data-display/cell-parts";
import { PageHeader } from "@/components/layout/app-shell";
import {
  FilterBar,
  FilterSelect,
  ResourceList,
  useCursorStack,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { EmptyRecords } from "@/components/ui/graphics";
import { Alert, Td, Tr } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import { useEnums } from "@/features/meta";
import { useAllSites } from "@/features/projects";
import { ProjectFilter } from "@/features/projects/components";
import type { SiteListRow } from "@/types";
import { formatDate } from "@/lib/format";

export default function SitesPage() {
  const stack = useCursorStack();
  const [status, setStatus] = useFilterParam("status");
  const [project, setProject] = useFilterParam("project");

  const { data: enums } = useEnums();
  const query = useAllSites({
    status: status || undefined,
    project: project || undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });

  return (
    <>
      <PageHeader
        title="Collection sites"
        description="Where collection happens, and who operates it. Active sites become the recipient list printed in the notice."
      />

      <Alert tone="info" className="mb-4">
        Adding a site to a project whose notice is already published is a material change:
        it adds a recipient the published text does not name, so it requires a new notice
        version before collection starts there.
      </Alert>

      <FilterBar>
        <ProjectFilter
          value={project}
          onChange={(v) => {
            setProject(v);
            stack.reset();
          }}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            stack.reset();
          }}
          options={enums?.record_status ?? []}
          allLabel="All statuses"
        />
      </FilterBar>

      <ResourceList<SiteListRow>
        query={query}
        stack={stack}
        caption="Collection sites across all projects in scope"
        columns={[
          "Site",
          "Project",
          "Project status",
          "Operated by",
          "Active links",
          "Status",
          "Created",
        ]}
        widths={{
          Site: 13.27,
          Project: 15.73,
          "Project status": 9.67,
          "Operated by": 17.07,
          "Active links": 5.67,
          Status: 5.73,
          Created: 7.2,
        }}
        keyOf={(s) => s.site_uuid}
        empty={{
          illustration: <EmptyRecords />,
          title: status ? "No sites match" : "No sites yet",
          description:
            "Sites are added from a project. They become the recipient list its notice states at publication; a notice with none says so plainly.",
        }}
        row={(s) => (
          <Tr>
            <Td>
              <Stacked under={s.location}>
                <span className="font-medium text-text">{s.site_label}</span>
              </Stacked>
            </Td>
            <Td>
              {/* A site's project opens on its sites, where this row's controls are. */}
              <Link
                href={`/projects/${s.project_uuid}#sites`}
                className="text-text-muted hover:text-text hover:underline"
              >
                {s.project_name}
              </Link>
            </Td>
            <Td>
              <StatusBadge kind="project" value={s.project_status} />
            </Td>
            <Td className="text-text-muted">
              {s.processor_name ?? (
                <span className="text-xs text-text-subtle">operated internally</span>
              )}
            </Td>
            <Td className="tabular text-text-muted">{s.active_links}</Td>
            <Td>
              <StatusBadge kind="record" value={s.status} />
            </Td>
            <Td className="whitespace-nowrap text-text-muted">
              {formatDate(s.created_at)}
            </Td>
          </Tr>
        )}
      />
    </>
  );
}
