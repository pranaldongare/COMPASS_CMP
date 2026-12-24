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

import { FolderPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";

import { PersonName, When } from "@/components/data-display/cell-parts";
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
import { Button, Td, Tr } from "@/components/ui/primitives";
import { ProjectForm } from "@/features/projects/components";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status";
import { useEnums } from "@/features/meta";
import { useProjects } from "@/features/projects";
import type { Project } from "@/types";
import { useAuth } from "@/providers";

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
        columns={[
          "Project ID",
          "Project",
          "Internal name",
          "Status",
          "Data Collection Owner",
          "Created by",
          "Updated",
        ]}
        keyOf={(project) => project.project_uuid}
        widths={{
          "Project ID": 5.2,
          Project: 16.47,
          "Internal name": 8.27,
          Status: 10,
          "Data Collection Owner": 9.8,
          "Created by": 8.87,
          Updated: 9.8,
        }}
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
        row={(project) => (
          <Tr>
            <Td className="tabular whitespace-nowrap text-text-muted">
              {project.project_no ? (
                <span className="id-chip">{project.project_no}</span>
              ) : (
                "—"
              )}
            </Td>
            <Td>
              <Link
                href={withFrom(`/projects/${project.project_uuid}`, here)}
                className="font-medium text-text hover:text-accent-text hover:underline"
              >
                {project.project_name}
              </Link>
            </Td>
            <Td className="text-text-muted">{project.internal_project_name || "—"}</Td>
            <Td>
              <StatusBadge kind="project" value={project.project_status} />
            </Td>
            <Td className="text-text-muted">
              <PersonName name={project.dco_name} />
            </Td>
            <Td className="text-text-muted">
              <PersonName name={project.created_by_name} />
            </Td>
            <Td className="whitespace-nowrap text-text-muted">
              <When at={project.updated_at} />
            </Td>
          </Tr>
        )}
      />

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent
          title="Register a project"
          description="Add the project details and select the teams involved. You can set up collection sites next."
        >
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
