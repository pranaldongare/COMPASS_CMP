/**
 * HR activities (ADR 0033): an HR PoC's, of the categories assigned to them,
 * or every one of the Legal office's for the Legal PoC. An HR PoC starts a
 * new one here; it is live as soon as it is created.
 */
"use client";

import { CalendarPlus, FileStack, Sparkles } from "lucide-react";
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
import { StatusBadge, statusLabel } from "@/components/ui/status";
import { useHrCategories } from "@/features/hr-categories";
import { useHrActivities } from "@/features/hr-activities";
import { ActivityWizard } from "@/features/hr-activities/components/activity-wizard";
import { useAuth } from "@/providers";
import { RichText } from "@/components/data-display/rich-text";

export default function HrActivitiesPage() {
  const { me } = useAuth();
  const isPoc = me?.role === "hr_user";
  const [creating, setCreating] = React.useState(false);
  const [status, setStatus] = React.useState("approved");
  const [category, setCategory] = React.useState("");
  const [q, setQ] = React.useState("");
  const stack = useLocalStack(`${status}|${category}|${q}`);
  const categories = useHrCategories();
  const activities = useHrActivities({
    status: status || undefined,
    category: category || undefined,
    q: q || undefined,
  });
  const rows = activities.data ?? [];

  const newButton = isPoc ? (
    <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
      <Sparkles className="size-4" />
      New activity
    </Button>
  ) : null;

  return (
    <>
      <PageHeader
        title="HR activities"
        description={
          isPoc
            ? "The activities you run. Each is live from the moment you create it, on a template version Legal approved."
            : "Every activity of the Legal office, each made from an approved template version."
        }
        actions={newButton}
      />

      <div className="space-y-4">
        <FilterBar>
          <SearchBox label="Search" placeholder="Activity name" value={q} onSubmit={setQ} />
          <FilterSelect
            label="Category"
            value={category}
            onChange={setCategory}
            options={(categories.data ?? []).map((c) => ({
              value: c.category_uuid,
              label: `${c.category_code} · ${c.name}`,
            }))}
            allLabel="Every category"
          />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "approved", label: "Running" },
              { value: "closed", label: "Closed" },
            ]}
            allLabel="Any status"
          />
        </FilterBar>

        {activities.isLoading ? (
          <RecordWait />
        ) : activities.error ? (
          <Alert tone="danger" title="Could not load the activities">
            {activities.error.userMessage()}
          </Alert>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Sparkles />}
            title={
              q || category || status !== "approved"
                ? "No activities match"
                : "No activities yet"
            }
            description="An activity is one run of a category: a wellness week, a CSR drive, a background check."
            action={newButton}
          />
        ) : (
          <RecordList
            items={rows}
            stack={stack}
            label="HR activities"
            keyOf={(a) => a.activity_uuid}
            row={(a) => (
              <RecordCard
                icon={Sparkles}
                title={a.name}
                href={`/hr-activities/${a.activity_uuid}`}
                code={a.category_code}
                nameWidth={16}
                codeWidth={7}
                cols={[[11, 17], 6.5, 8.75, [9, 11.5]]}
                details={[
                  [
                    "What it is",
                    a.description && <RichText text={a.description} />,
                    "wide",
                  ],
                  ["Category", a.category_name],
                  ["Template", `${a.template_title} (${a.template_code})`],
                  ["Template version", a.template_version],
                  [
                    "Notice",
                    a.notice_code && `${a.notice_code}, version ${a.notice_version}`,
                  ],
                  ["Consents recorded", a.consent_count],
                  ["Link", a.link_status && statusLabel("link", a.link_status)],
                  ["Created by", a.created_by_name],
                  ["Created", <When key="c" at={a.created_at} />],
                ]}
                openLabel="Open activity"
              >
                <Fact
                  icon={FileStack}
                  label={`Template · version ${a.template_version}`}
                  both="wide"
                >
                  {a.template_code}
                </Fact>
                <Fact label="Recorded">{counted(a.consent_count, "consent")}</Fact>
                <StateFact>
                  <StatusBadge kind="project" value={a.status} />
                </StateFact>
                <WhenFact at={a.created_at} label="Created" />
              </RecordCard>
            )}
          />
        )}
      </div>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent icon={CalendarPlus} title="New HR activity" size="lg">
          {creating && <ActivityWizard onDone={() => setCreating(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
