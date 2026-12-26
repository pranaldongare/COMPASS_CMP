/**
 * The consent register.
 *
 * Staff see consent status and contact details, and no other personal data.
 * Every status here is derived from `v_current_consent` on read - a stored
 * status column would be a second copy of the truth, and the copy goes stale
 * the moment somebody withdraws.
 */
"use client";

import { FolderKanban } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { humanise } from "@/lib/format";
import {
  CountFact,
  Fact,
  RecordCard,
  StateFact,
  WhenFact,
  When,
} from "@/components/data-display/record-card";
import { PageHeader } from "@/components/layout/app-shell";
import { ConsentRecordsById, DownloadConsentRecords } from "@/features/consent/components";
import {
  FilterBar,
  FilterDate,
  FilterSelect,
  ResourceList,
  SearchBox,
  useCursorStack,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { EmptyConsent } from "@/components/ui/graphics";
import { Button } from "@/components/ui/primitives";
import { StatusBadge, statusLabel } from "@/components/ui/status";
import { useAllConsents } from "@/features/consent";
import { useSites } from "@/features/projects";
import { ProjectFilter } from "@/features/projects/components";
import type { ConsentListRow } from "@/types";

/** Not from /meta/enums: these are derived states, not a database enum. */
const STATUS_OPTIONS = [
  { value: "consented", label: "Full - every purpose" },
  { value: "partial", label: "Partial - some purposes" },
  { value: "declined", label: "Declined - no purpose" },
  { value: "withdrawn", label: "Withdrawn" },
];

function ConsentsPageView() {
  const stack = useCursorStack();
  const [status, setStatus] = useFilterParam("status");
  // By project, its site, and when it was given (2026-10-08).
  const [project, setProject] = useFilterParam("project");
  const [site, setSite] = useFilterParam("site");
  const [from, setFrom] = useFilterParam("from");
  const [to, setTo] = useFilterParam("to");
  // Whose consent it is (2026-11-12): part of the name, or a whole contact.
  const [person, setPerson] = useFilterParam("q");
  const sites = useSites(project || undefined);
  const filtered = Boolean(status || project || site || from || to || person);

  const query = useAllConsents({
    q: person || undefined,
    status: status || undefined,
    project: project || undefined,
    site: site || undefined,
    // Whole days: from the start of the first to the end of the last.
    from: from ? `${from}T00:00:00` : undefined,
    to: to ? `${to}T23:59:59` : undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });

  function set(apply: () => void) {
    apply();
    stack.reset();
  }

  return (
    <>
      <PageHeader
        title="Consents"
        description="The current position for every data subject in scope. Withdrawal supersedes rather than edits, so this always reflects the latest artefact."
        actions={
          <>
            <ConsentRecordsById />
            <DownloadConsentRecords
              filters={{
                project: project || undefined,
                site: site || undefined,
                from: from ? `${from}T00:00:00` : undefined,
                to: to ? `${to}T23:59:59` : undefined,
              }}
            />
          </>
        }
      />

      <FilterBar>
        {/* On Enter, not as it is typed: a name is found by three letters or
            more, and a contact only whole - a fragment of somebody's email
            has no business in a request. */}
        <SearchBox
          label="Data subject"
          value={person}
          instant={false}
          placeholder="Name, or a whole email or mobile"
          onSubmit={(term) => set(() => setPerson(term))}
        />
        <ProjectFilter
          value={project}
          onChange={(v) =>
            set(() => {
              setProject(v);
              setSite("");
            })
          }
        />
        <FilterSelect
          label="Site"
          value={site}
          onChange={(v) => set(() => setSite(v))}
          options={(project ? (sites.data ?? []) : []).map((s) => ({
            value: s.site_uuid,
            label: s.site_label,
          }))}
          allLabel={project ? "All sites" : "Choose a project first"}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={(v) => set(() => setStatus(v))}
          options={STATUS_OPTIONS}
          allLabel="All statuses"
        />
        <FilterDate
          label="Given from"
          value={from}
          max={to || undefined}
          onChange={(v) => set(() => setFrom(v))}
        />
        <FilterDate
          label="Given to"
          value={to}
          min={from || undefined}
          onChange={(v) => set(() => setTo(v))}
        />
        {filtered && (
          <div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                set(() => {
                  setStatus("");
                  setProject("");
                  setSite("");
                  setFrom("");
                  setTo("");
                  setPerson("");
                })
              }
            >
              Clear filters
            </Button>
          </div>
        )}
      </FilterBar>

      <ResourceList<ConsentListRow>
        query={query}
        stack={stack}
        caption="Current consent records across all projects in scope"
        keyOf={(c) => c.consent_uuid}
        empty={{
          illustration: <EmptyConsent />,
          title: filtered ? "No consents match" : "No consent records yet",
          description:
            "Records appear once a data subject completes a consent link for an approved project.",
        }}
        asList
        // The three IDs are what a collection owner quotes to the Data
        // Collection Tool, and what its lists carry (2026-11-12).
        row={(c) => (
          <RecordCard
            person={c.subject_name}
            title={c.subject_name}
            href={`/consents/${c.consent_uuid}`}
            code={`Consent ${c.consent_no}`}
            codeWidth={5.25}
            line={c.subject_email ?? `Person ${c.person_no}`}
            lineWidth={[15, 16]}
            lineLeast={14.9}
            cols={[[16.7, 28.2], 6.4, 6.5, [9.4, 12.5]]}
            details={[
              ["Email", c.subject_email],
              ["Mobile", c.subject_mobile],
              ["Person number", c.person_no],
              ["Status", statusLabel("consent", c.consent_status)],
              [
                "Project",
                <Link key="p" href={`/projects/${c.project_uuid}`}>
                  {c.project_name}
                </Link>,
              ],
              ["Project number", c.project_no],
              ["Collection site", c.site_label],
              ["How it was given", humanise(c.action_type)],
              ["Purposes agreed", c.granted_count],
              ["Purposes refused", c.refused_count],
              ["Notice shown", <When key="s" at={c.served_at} />],
              ["Recorded", <When key="r" at={c.affirmative_action_at} />],
            ]}
            openLabel="Open consent"
          >
            <Fact
              icon={FolderKanban}
              label={`Project ${c.project_no} · ${c.site_label}`}
              both="wide"
            >
              <Link href={`/projects/${c.project_uuid}`}>{c.project_name}</Link>
            </Fact>
            <CountFact
              value={c.granted_count}
              total={c.granted_count + c.refused_count}
              one="purpose"
            />
            <StateFact>
              <StatusBadge kind="consent" value={c.consent_status} />
            </StateFact>
            <WhenFact at={c.affirmative_action_at} label="Recorded" />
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
export default function ConsentsPage() {
  return (
    <React.Suspense fallback={<PageSkeleton />}>
      <ConsentsPageView />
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
