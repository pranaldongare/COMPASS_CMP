/**
 * HR categories (0052, ADR 0033): the kinds of HR activity the Legal office
 * governs - wellness, CSR, background verification.
 *
 * The Legal PoC writes them and names the processors on each; an HR PoC sees
 * the ones assigned to them; the administrator sees all, to assign HR PoCs on
 * their account pages.
 */
"use client";

import { Tags, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";

import { useLocalStack } from "@/components/data-display/pager";
import {
  counted,
  Fact,
  RecordCard,
  RecordWait,
  StateFact,
  WhenFact,
  When,
} from "@/components/data-display/record-card";
import { PageHeader } from "@/components/layout/app-shell";
import {
  FilterBar,
  FilterSelect,
  RecordList,
  SearchBox,
} from "@/components/data-display/resource-list";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Alert, Button, EmptyState } from "@/components/ui/primitives";
import {
  CategoryForm,
  CategoryStatusBadge,
} from "@/features/hr-categories/components/category-form";
import { useHrCategories } from "@/features/hr-categories";
import { useAuth } from "@/providers";

export default function HrCategoriesPage() {
  const { me } = useAuth();
  const router = useRouter();
  const canWrite = me?.writes.includes("hr_category") ?? false;
  const [creating, setCreating] = React.useState(false);
  const [status, setStatus] = React.useState("active");
  const [q, setQ] = React.useState("");
  const stack = useLocalStack(`${status}|${q}`);
  const categories = useHrCategories({ status: status || undefined, q: q || undefined });
  const rows = categories.data ?? [];

  const newButton = canWrite ? (
    <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
      <Tags className="size-4" />
      New category
    </Button>
  ) : null;

  return (
    <>
      <PageHeader
        title="HR categories"
        description={
          me?.role === "hr_user"
            ? "The kinds of HR activity you are assigned to run."
            : "The kinds of HR activity the Legal office governs. Each holds its templates and names the processors that hold its data."
        }
        actions={newButton}
      />

      <div className="space-y-4">
        <FilterBar>
          <SearchBox label="Search" placeholder="Code or name" value={q} onSubmit={setQ} />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "active", label: "Active" },
              { value: "retired", label: "Retired" },
            ]}
            allLabel="Any status"
          />
        </FilterBar>

        {categories.isLoading ? (
          <RecordWait />
        ) : categories.error ? (
          <Alert tone="danger" title="Could not load the categories">
            {categories.error.userMessage()}
          </Alert>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Tags />}
            title={q || status !== "active" ? "No categories match" : "No categories yet"}
            description={
              me?.role === "hr_user"
                ? "You are not assigned to a category yet. The administrator assigns them."
                : "A category is a kind of HR activity: wellness, CSR, background verification."
            }
            action={newButton}
          />
        ) : (
          <RecordList
            items={rows}
            stack={stack}
            label="HR categories"
            keyOf={(c) => c.category_uuid}
            row={(c) => (
              <RecordCard
                icon={Tags}
                title={c.name}
                href={`/hr-categories/${c.category_uuid}`}
                code={c.category_code}
                codeWidth={7}
                cols={[14, 6.5, 6.5, [9, 11.5]]}
                details={[
                  ["What it covers", c.description, "wide"],
                  ["Code", c.category_code],
                  ["HR PoCs", c.poc_count],
                  ["Processors", c.processor_count],
                  ["Templates for new activities", c.template_count],
                  ["Created", <When key="c" at={c.created_at} />],
                  ["Last changed", <When key="u" at={c.updated_at} />],
                ]}
                openLabel="Open category"
              >
                <Fact
                  icon={UsersRound}
                  label={counted(c.processor_count, "processor")}
                  both
                >
                  {counted(c.poc_count, "HR PoC")}
                </Fact>
                <Fact label="For new activities">
                  {counted(c.template_count, "template")}
                </Fact>
                <StateFact>
                  <CategoryStatusBadge status={c.status} />
                </StateFact>
                <WhenFact at={c.updated_at} label="Updated" />
              </RecordCard>
            )}
          />
        )}
      </div>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent
          title="New HR category"
          description="A kind of HR activity. Its code is how templates, activities and the audit trail name it, and it does not change."
        >
          <CategoryForm
            onDone={(saved) => {
              setCreating(false);
              if (saved) router.push(`/hr-categories/${saved.category_uuid}`);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
