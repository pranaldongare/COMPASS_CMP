/**
 * Project list.
 *
 * Cursor-paginated, because the API is. Offset pagination silently skips or
 * repeats rows when the underlying set changes between pages, which it will
 * during a collection campaign - so "page 2" is not a concept here. The cursor
 * stack lives in the URL (`useCursorStack`, like every other list), so Back,
 * reload and a shared link all land on the same page.
 */
"use client";

import { FolderKanban, FolderPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";

import {
  PersonFact,
  RecordCard,
  StateFact,
  WhenFact,
  When,
} from "@/components/data-display/record-card";
import { PageHeader } from "@/components/layout/app-shell";
import { useHere, withFrom } from "@/lib/navigation/return-to";
import { ActiveFilters } from "@/components/data-display/active-filters";
import {
  FilterBar,
  FilterDate,
  FilterSelect,
  ResourceList,
  SearchBox,
  useCursorStack,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { EmptyProjects } from "@/components/ui/graphics";
import { Button } from "@/components/ui/primitives";
import { ProjectForm } from "@/features/projects/components";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { StatusBadge, statusLabel as labelOf } from "@/components/ui/status";
import { useEnums } from "@/features/meta";
import { useProjects } from "@/features/projects";
import type { Project } from "@/types";
import { useAuth } from "@/providers";
import { RichText } from "@/components/data-display/rich-text";

function ProjectsPageView() {
  const { me } = useAuth();
  // Recorded on each project link, so the project's "All projects" comes back
  // to this list as filtered, not to every project (UX review).
  const here = useHere();
  const [status, setStatus] = useFilterParam("status");
  // Seeded from the URL for the same reason `status` is: a filtered list should
  // be a link somebody can send. It also means arriving here from a search
  // elsewhere - or pressing Back - lands on the results rather than on
  // everything.
  const [query, setQuery] = useFilterParam("q");
  // When it was registered (2026-11-30).
  const [from, setFrom] = useFilterParam("from");
  const [to, setTo] = useFilterParam("to");

  // The cursor stack, in the URL. Every filter setter above resets it, since a
  // cursor describes a position in one particular result set.
  const stack = useCursorStack();
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);

  const { data: enums } = useEnums();

  // The chip shows the label a person chose from the dropdown, not the enum
  // value: "Pending approval", not "pending_approval".
  const statusLabel =
    enums?.project_status?.find((item) => item.value === status)?.label ?? status;
  const projects = useProjects({
    status: status || undefined,
    q: query || undefined,
    from: from ? `${from}T00:00:00+05:30` : undefined,
    to: to ? `${to}T23:59:59.999+05:30` : undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });

  // Any filter change invalidates the whole stack; `useFilterParam` clears the
  // page in the same URL write, so no request goes out for the stale cursor.
  const changeStatus = (next: string) => setStatus(next);

  const canCreate = me?.role === "rnd_user";

  return (
    <>
      <PageHeader
        title="Projects"
        description="Manage projects and track their progress from setup to approval."
        actions={
          canCreate ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <FolderPlus className="size-4" />
              New project
            </Button>
          ) : null
        }
      />

      <FilterBar>
        <SearchBox
          value={query}
          placeholder="Project name"
          onSubmit={(term) => setQuery(term)}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={changeStatus}
          allLabel="All statuses"
          options={enums?.project_status ?? []}
        />
        <FilterDate
          label="Registered from"
          value={from}
          max={to || undefined}
          onChange={(v) => setFrom(v)}
        />
        <FilterDate
          label="Registered to"
          value={to}
          min={from || undefined}
          onChange={(v) => setTo(v)}
        />
      </FilterBar>

      {/* Each filter names itself and removes only itself. The bare "Clear"
          this replaced said nothing about what it would clear, and a filtered
          list that looks unfiltered is how somebody concludes a project is
          missing. */}
      <ActiveFilters
        filters={[
          {
            label: "Status",
            value: statusLabel,
            onClear: () => changeStatus(""),
          },
          {
            label: "Search",
            value: query,
            onClear: () => setQuery(""),
          },
        ]}
        onClearAll={() => {
          setStatus("");
          setQuery("");
        }}
      />

      <ResourceList<Project>
        query={projects}
        stack={stack}
        caption="Projects visible to you, most recently created first"
        keyOf={(project) => project.project_uuid}
        empty={{
          illustration: <EmptyProjects />,
          title: status || query ? "No projects match those filters" : "No projects yet",
          description:
            status || query
              ? "Try widening the filters."
              : canCreate
                ? "Register one to begin. You will need a name, a description, and at least one processor to collect through."
                : "Projects you are assigned to will appear here.",
        }}
        asList
        row={(project) => (
          <RecordCard
            icon={FolderKanban}
            title={project.project_name}
            href={withFrom(`/projects/${project.project_uuid}`, here)}
            code={project.project_no ? `ID ${project.project_no}` : null}
            codeWidth={3.5}
            line={project.internal_project_name}
            lineWidth={[6.5, 8]}
            cols={[10, 10, 8.75, [9, 11.5]]}
            details={[
              [
                "What it is",
                project.description && <RichText text={project.description} />,
                "wide",
              ],
              ["Internal name", project.internal_project_name],
              ["Requesting team", project.requesting_team],
              ["Collection owner", project.dco_name],
              ["Created by", project.created_by_name],
              ["Project ID", project.project_no],
              ["Status", labelOf("project", project.project_status)],
              ["Created", <When key="c" at={project.created_at} />],
              ["Last changed", <When key="u" at={project.updated_at} />],
            ]}
            openLabel="Open project"
          >
            <PersonFact
              name={project.dco_name}
              label="Collection owner"
              none="No owner yet"
            />
            <PersonFact
              name={project.created_by_name}
              label="Created it"
              lead="By"
              none="Unknown"
            />
            <StateFact>
              <StatusBadge kind="project" value={project.project_status} />
            </StateFact>
            <WhenFact at={project.updated_at} label="Updated" />
          </RecordCard>
        )}
      />

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent icon={FolderKanban} title="Register a project" size="lg">
          <ProjectForm
            onDone={(created) => {
              setCreating(false);
              // Straight to it. The toast says to attach a notice and an
              // approval, and both of those live on the project's own page.
              if (created) router.push(`/projects/${created.project_uuid}`);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * `useFilterParam` reads the query string, which forces client rendering, so
 * Next requires a suspense boundary around it. Without one the whole route bails
 * out of prerendering.
 */
export default function ProjectsPage() {
  return (
    <React.Suspense fallback={<PageSkeleton />}>
      <ProjectsPageView />
    </React.Suspense>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="shimmer h-8 w-64 rounded-lg" />
      <div className="shimmer h-14 rounded-xl" />
      <div className="shimmer h-72 rounded-xl" />
    </div>
  );
}
