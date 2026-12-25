/**
 * The DPO's notice templates (0044) and the Legal office's (0052), on their own
 * page: /notices/templates.
 *
 * As many as the office wants, written before any project exists. Each has
 * an ID - `TPL-0007` - to give the study's R&D User, who attaches it to their
 * project; that makes the project's own draft notice from it. The Legal
 * office's each belong to a category of HR activity, and the list says which.
 */
"use client";

import { FilePlus2, FileStack, Languages } from "lucide-react";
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
import {
  FilterBar,
  FilterSelect,
  RecordList,
  SearchBox,
} from "@/components/data-display/resource-list";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Alert, Badge, Button, EmptyState } from "@/components/ui/primitives";
import { ShortLabel } from "@/components/ui/short-label";
import { TemplateForm } from "@/features/notice-templates/components/template-form";
import { useNoticeTemplates } from "@/features/notice-templates/queries";
import { useHrCategories } from "@/features/hr-categories";
import { useAuth } from "@/providers";

export function TemplateStatusBadge({ status }: { status: "active" | "retired" }) {
  return status === "active" ? (
    <Badge tone="success" dot>
      Active
    </Badge>
  ) : (
    <Badge tone="neutral" dot>
      Retired
    </Badge>
  );
}

/** Starts a template from wherever the DPO is: the Notices header; the
 *  templates' own page; the dashboard. Opens the new template. */
export function NewTemplateButton({
  variant = "primary",
  size = "sm",
  category,
}: {
  variant?: "primary" | "secondary";
  size?: "sm" | "md";
  /** A Legal office template started from its category's page. */
  category?: string;
}) {
  const { me } = useAuth();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>
        <FilePlus2 className="size-4" />
        <ShortLabel short="New template">New notice template</ShortLabel>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title="New notice template"
          description={
            me?.office === "hr"
              ? "A notice for one of your categories, written before the activities that will use it."
              : "A notice written before any project exists. A project uses it by its ID, which makes that project's own draft notice from it."
          }
          size="lg"
        >
          <TemplateForm
            category={category}
            onDone={(saved) => {
              setOpen(false);
              if (saved) router.push(`/notices/templates/${saved.template_uuid}`);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

export function TemplatesPanel({ category: fixed }: { category?: string } = {}) {
  const { me } = useAuth();
  /** The Legal office's templates each belong to a category (0052). */
  const byCategory = me?.office === "hr";
  const [status, setStatus] = React.useState("active");
  const [q, setQ] = React.useState("");
  const [chosen, setChosen] = React.useState("");
  const category = fixed ?? chosen;
  const stack = useLocalStack(`${status}|${category}|${q}`);
  const categories = useHrCategories({}, { enabled: byCategory && !fixed });
  const templates = useNoticeTemplates({
    status: status || undefined,
    q: q || undefined,
    category: category || undefined,
  });
  const rows = templates.data ?? [];

  return (
    <div className="space-y-4">
      <FilterBar>
        <SearchBox label="Search" placeholder="ID or name" value={q} onSubmit={setQ} />
        {byCategory && !fixed && (
          <FilterSelect
            label="Category"
            value={chosen}
            onChange={setChosen}
            options={(categories.data ?? []).map((c) => ({
              value: c.category_uuid,
              label: `${c.category_code} · ${c.name}`,
            }))}
            allLabel="Every category"
          />
        )}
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

      {templates.isLoading ? (
        <RecordWait />
      ) : templates.error ? (
        <Alert tone="danger" title="Could not load the templates">
          {templates.error.userMessage()}
        </Alert>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<FileStack />}
          title={q || status !== "active" ? "No templates match" : "No templates yet"}
          description="A template is a notice written ahead of the projects that will use it."
          action={<NewTemplateButton category={fixed} />}
        />
      ) : (
        <RecordList
          items={rows}
          stack={stack}
          label="Notice templates"
          keyOf={(t) => t.template_uuid}
          row={(t) => (
            <RecordCard
              icon={FileStack}
              title={t.title}
              href={`/notices/templates/${t.template_uuid}`}
              code={t.template_code}
              line={byCategory && !fixed && t.category_code}
              lineWidth={byCategory && !fixed ? 7 : 0}
              codeWidth={8.5}
              cols={byCategory ? [13.5, 7.5, [9, 11.5]] : [13.5, [6, 8.5], 7.5, [9, 11.5]]}
              details={[
                ["Note", t.note, "wide"],
                ["Template ID", t.template_code],
                ["Purposes", t.purpose_count],
                ["Languages", t.language_count],
                ["Used by", counted(t.used_count, "project")],
                ["Category", t.category_name],
                ["Created by", t.created_by_name],
                ["Created", <When key="c" at={t.created_at} />],
                ["Last changed", <When key="u" at={t.updated_at} />],
              ]}
              openLabel="Open template"
            >
              <Fact icon={Languages} label={counted(t.language_count, "language")} both>
                {counted(t.purpose_count, "purpose")}
              </Fact>
              {!byCategory && (
                <Fact label="Used by">{counted(t.used_count, "project")}</Fact>
              )}
              <StateFact>
                <TemplateStatusBadge status={t.status} />
              </StateFact>
              <WhenFact at={t.updated_at} label="Updated" />
            </RecordCard>
          )}
        />
      )}
    </div>
  );
}
