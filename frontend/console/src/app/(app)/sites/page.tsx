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

import { FolderKanban, MapPin } from "lucide-react";
import * as React from "react";

import {
  counted,
  Fact,
  RecordCard,
  StateFact,
  When,
} from "@/components/data-display/record-card";
import { PageHeader } from "@/components/layout/app-shell";
import {
  FilterBar,
  FilterSelect,
  ResourceList,
  useCursorStack,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { EmptyRecords } from "@/components/ui/graphics";
import { StatusBadge, statusLabel } from "@/components/ui/status";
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
        keyOf={(s) => s.site_uuid}
        empty={{
          illustration: <EmptyRecords />,
          title: status ? "No sites match" : "No sites yet",
          description:
            "Sites are added from a project. They become the recipient list its notice states at publication; a notice with none says so plainly.",
        }}
        asList
        row={(s) => (
          // A site's project opens on its sites, where this one's controls are.
          <RecordCard
            icon={MapPin}
            title={s.site_label}
            href={`/projects/${s.project_uuid}#sites`}
            line={s.location}
            lineWidth={[12.2, 14]}
            lineLeast={12.1}
            nameWidth={13.4}
            cols={[[16.2, 23.4], [16.7, 17.5], [5, 12.6], 5.6]}
            details={[
              ["Location", s.location],
              ["Operated by", s.processor_name ?? "Our own team"],
              ["Status", statusLabel("record", s.status)],
              ["Active links", s.active_links],
              ["Project", s.project_name],
              ["Project status", statusLabel("project", s.project_status)],
              ["Added", <When key="a" at={s.created_at} />],
            ]}
            openLabel="Open project"
          >
            <Fact
              icon={FolderKanban}
              label={`Project · ${statusLabel("project", s.project_status)}`}
              both="wide"
            >
              {s.project_name}
            </Fact>
            <Fact label="Operated by" lead="By">
              {s.processor_name ?? <span className="rec-none">Our own team</span>}
            </Fact>
            <Fact label={`Added ${formatDate(s.created_at)}`} both="wide">
              {counted(s.active_links, "active link")}
            </Fact>
            <StateFact>
              <StatusBadge kind="record" value={s.status} />
            </StateFact>
          </RecordCard>
        )}
      />
    </>
  );
}
