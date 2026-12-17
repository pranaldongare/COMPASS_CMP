/**
 * Narrow a list to one project (2026-10-09): every project in scope, by name.
 * One control, used by every register that spans projects - approvals,
 * consents, consent links, collection sites.
 */
"use client";

import { FilterSelect } from "@/components/data-display/resource-list";
import { useAllProjects } from "@/features/projects/queries";

export function ProjectFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  // Every project in scope, not the newest 200.
  const projects = useAllProjects();
  return (
    <FilterSelect
      label="Project"
      value={value}
      onChange={onChange}
      options={(projects.data ?? []).map((p) => ({ value: p.project_uuid, label: p.project_name }))}
      allLabel="All projects"
    />
  );
}
