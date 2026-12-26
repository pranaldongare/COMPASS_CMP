/**
 * Notices, across every project in scope.
 *
 * The column that matters is "unapproved languages". Approval is per language,
 * not once per notice - a DPO who reads English and approves eight renditions
 * has approved one - and an unapproved rendition is the single most common
 * reason a notice cannot be published.
 *
 * One list (2026-12-25): the templates, which are written before any project
 * exists, are a page of their own, and the DPO's button here opens it.
 */
"use client";

import { AlertTriangle, FileStack, FileText, Languages } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import {
  counted,
  Fact,
  RecordCard,
  StateFact,
  WhenFact,
  When,
} from "@/components/data-display/record-card";
import { PageHeader } from "@/components/layout/app-shell";
import { useHere, withFrom } from "@/lib/navigation/return-to";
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
import { Button } from "@/components/ui/primitives";
import { NewTemplateButton } from "@/features/notice-templates/components/templates-panel";
import { useAllNotices } from "@/features/notices";
import { useAuth } from "@/providers";
import type { NoticeListRow } from "@/types";

function NoticesPageView() {
  const isDpo = useAuth().me?.role === "dpo";
  const router = useRouter();
  // The address the templates had when they were a tab here.
  const asked = useSearchParams().get("tab");
  const moved = isDpo && asked === "templates";
  React.useEffect(() => {
    if (moved) router.replace("/notices/templates");
  }, [moved, router]);

  const stack = useCursorStack();
  const here = useHere();
  const [status, setStatus] = useFilterParam("status");
  const [languages, setLanguages] = useFilterParam("languages");

  const { data: enums } = useEnums();
  const query = useAllNotices({
    status: status || undefined,
    languages: languages || undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });

  return (
    <>
      <PageHeader
        title="Notices"
        description="The text a data subject actually reads. Publication freezes it and its hash; a correction after that is a new version, never an edit."
        actions={
          isDpo && (
            <>
              <Button asChild variant="secondary" size="sm">
                <Link href="/notices/templates">
                  <FileStack className="size-4" />
                  Templates
                </Link>
              </Button>
              <NewTemplateButton />
            </>
          )
        }
      />
      <FilterBar>
        <FilterSelect
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            stack.reset();
          }}
          options={enums?.notice_status ?? []}
          allLabel="All statuses"
        />
        <FilterSelect
          label="Text"
          value={languages}
          onChange={(v) => {
            setLanguages(v);
            stack.reset();
          }}
          options={[{ value: "unapproved", label: "Awaiting approval" }]}
          allLabel="Any"
        />
      </FilterBar>

      <ResourceList<NoticeListRow>
        query={query}
        stack={stack}
        caption="Notices across all projects in scope"
        keyOf={(n) => n.notice_uuid}
        empty={{
          illustration: <EmptyRecords />,
          title: status ? "No notices match" : "No notices yet",
          description:
            "A notice is created against a project, then published by the DPO once every Rule 3 element is present.",
        }}
        asList
        row={(n) => (
          <RecordCard
            icon={FileText}
            title={n.project_name}
            href={withFrom(`/notices/${n.notice_uuid}`, here)}
            flags={
              n.unapproved_languages > 0 && (
                <span className="flag is-near">
                  <AlertTriangle aria-hidden="true" /> {n.unapproved_languages} unapproved
                </span>
              )
            }
            code={n.notice_code}
            codeWidth={14.9}
            line={`Version ${n.version}`}
            lineWidth={[7, 11.5]}
            cols={[11.5, 6.5, [9.4, 12]]}
            details={[
              ["Notice code", n.notice_code],
              ["Version", n.version],
              ["Purposes", n.purpose_count],
              [
                "Languages",
                n.unapproved_languages > 0
                  ? `${n.language_count}, ${n.unapproved_languages} not approved`
                  : n.language_count,
              ],
              ["Status", statusLabel("notice", n.status)],
              ["Created", <When key="c" at={n.created_at} />],
              ["Last changed", <When key="u" at={n.updated_at} />],
              ["Published", <When key="p" at={n.published_at} />],
            ]}
            openLabel="Open notice"
          >
            <Fact icon={Languages} label={counted(n.language_count, "language")} both>
              {counted(n.purpose_count, "purpose")}
            </Fact>
            <StateFact>
              <StatusBadge kind="notice" value={n.status} />
            </StateFact>
            <WhenFact at={n.published_at} label="Published" />
          </RecordCard>
        )}
      />
    </>
  );
}

/**
 * `useFilterParam` reads the query string, which forces client rendering, so
 * Next requires a suspense boundary around it. Without one the whole route bails
 * out of prerendering.
 */
export default function NoticesPage() {
  return (
    <React.Suspense fallback={<PageSkeleton />}>
      <NoticesPageView />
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
