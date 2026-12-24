/**
 * The DPO's notice templates, on the Notices screen (0044), and the Legal
 * office's, on their own page (0052).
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

import {
  counted,
  Fact,
  RecordCard,
  RecordList,
  RecordWait,
  StateFact,
  WhenFact,
} from "@/components/data-display/record-card";
import {
  FilterBar,
  FilterSelect,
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

/** Starts a template from wherever the DPO is: the Notices header, either
 *  tab; the empty Templates list; the dashboard. Opens the new template. */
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
  const categories = useHrCategories({}, { enabled: byCategory && !fixed });
  const templates = useNoticeTemplates({
    status: status || undefined,
    q: q || undefined,
    category: category || undefined,
  });
  const rows = templates.data ?? [];

  return (
    <div className="space-y-4">
      {fixed ? null : byCategory ? (
        <Alert tone="info">
          <p className="text-sm">
            Write a notice here for one of your categories, before the activities that will
            use it. A template is never shown to anybody until an activity uses it.
          </p>
        </Alert>
      ) : (
        <Alert tone="info">
          <p className="text-sm">
            Write a notice here before the project exists. Give its ID to the study&apos;s
            R&amp;D User: on their project they choose{" "}
            <strong>Use a notice template</strong> and enter it, and the project gets its
            own draft notice to approve and publish. A template is never shown to anybody
            until a project uses it.
          </p>
        </Alert>
      )}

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
          label="Notice templates"
          keyOf={(t) => t.template_uuid}
          row={(t) => (
            <RecordCard
              icon={FileStack}
              title={t.title}
              href={`/notices/templates/${t.template_uuid}`}
              code={t.template_code}
              line={byCategory && !fixed && t.category_code}
              cols={byCategory ? [12, 8, 9.5] : [12, 8, 8, 9.5]}
            >
              <Fact icon={Languages} label={counted(t.language_count, "language")}>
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
