/**
 * The audit trail.
 *
 * Read-only for everyone, including the DPO reading it. There is no edit control
 * on this page because there is no edit endpoint behind it: the route is not
 * registered, the grant is revoked from the application role, and a database
 * trigger refuses the statement. The Privacy Office is audited by this table, and
 * a DPO who can edit her own audit trail makes it worthless as evidence.
 *
 * What the page is for is asking questions of the trail: what happened to this
 * consent record, what did this person do, what has been done about this data
 * principal, what happened in the rights area last week. The filters live in
 * the URL, so an answer can be bookmarked and handed to somebody else; the
 * summary cards describe the rows the filters select before the rows do; and
 * the same filters produce the CSV, so the file is the page.
 *
 * Two tabs over one question (2026-12-25): the dashboard draws what the filters
 * select, the entries list it. The filters stand above both, so a count and the
 * rows behind it are always the same answer; pressing a mark on a chart filters
 * the page in place.
 *
 * "Verify chain" walks the hash chain server-side. Each row carries a digest over
 * its own content and its predecessor's, so editing row N invalidates N and
 * everything after it - the answer is not "something changed" but "the trail is
 * sound up to exactly here".
 */
"use client";

import { CheckCircle2, Cog, Download, ShieldAlert, ShieldCheck } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import {
  Fact,
  PersonFact,
  RecordCard,
  WhenFact,
  When,
} from "@/components/data-display/record-card";
import { ActiveFilters } from "@/components/data-display/active-filters";
import {
  AuditDetailDialog,
  distinctSentence,
  EntityRef,
} from "@/components/data-display/audit-detail";
import { ResourceList, useCursorStack } from "@/components/data-display/resource-list";
import { PageHeader } from "@/components/layout/app-shell";
import { EmptyRecords } from "@/components/ui/graphics";
import { Alert, Button, Skeleton } from "@/components/ui/primitives";
import { statusLabel } from "@/components/ui/status";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tabs";
import {
  downloadAudit,
  useAudit,
  useAuditVerify,
  useAuditVocabulary,
} from "@/features/audit";
import {
  AuditFilters,
  type AuditFilterState,
  describeFilters,
  EMPTY_FILTERS,
  FILTER_KEYS,
  toApiParams,
} from "@/features/audit/components/audit-filters";
import { AuditDashboard } from "@/features/audit/components/audit-summary";
import { kindIcon } from "@/features/audit/icons";
import { useAuditPicture } from "@/features/audit/picture";
import { eventWords, spelled } from "@/features/audit/words";
import { saveBlob } from "@/lib/format";
import { useToast } from "@/providers";
import type { AuditEntry, AuditVocabulary } from "@/types";

/** One entry, opened by the whole of its card. A listing that shows `notice#42`
 *  and offers no way to find out which notice is a log, not a trail. */
function EntryCard({
  entry: e,
  known,
  onOpen,
}: {
  entry: AuditEntry;
  /** The event as the trail's own vocabulary names it. */
  known: AuditVocabulary["event_types"][number] | undefined;
  onOpen: () => void;
}) {
  return (
    <RecordCard
      icon={kindIcon(e.event_type)}
      title={known?.label ? spelled(known.label) : eventWords(e.event_type)}
      onOpen={onOpen}
      // Only where it says something the title does not. For an event with
      // no mapped sentence the fallback *is* the title, and printing it
      // twice reads as a rendering bug.
      line={distinctSentence(e) ?? known?.group_label}
      lineWidth={[15.5, 26]}
      cols={[
        [10, 18],
        [17, 24],
        [9, 11],
      ]}
      details={[
        ["What happened", distinctSentence(e), "wide"],
        ["Area", known?.group_label],
        ["Done by", e.actor_name ?? "The platform"],
        ["Their role", e.actor_role && statusLabel("role", e.actor_role)],
        ["When", <When key="w" at={e.occurred_at} />],
        ["Record", <EntityRef key="e" entry={e} />],
        ["About", e.subject_name ?? "Nobody"],
        ["Reason", e.reason],
      ]}
      openLabel="Open entry"
    >
      {/* Actor and subject are frequently different people: when a DCO
          runs an export the actor is the DCO and the subject is nobody. */}
      {e.actor_name ? (
        <PersonFact
          name={e.actor_name}
          label={e.actor_role ? statusLabel("role", e.actor_role) : "By"}
          both={e.actor_role ? "wide" : false}
        />
      ) : (
        <Fact icon={Cog} label="Done by the platform">
          System
        </Fact>
      )}
      <Fact
        label={
          !e.subject_name
            ? "About nobody"
            : e.subject_name === e.actor_name
              ? "Their own record"
              : `About ${e.subject_name}`
        }
        both="wide"
      >
        <EntityRef entry={e} />
      </Fact>
      <WhenFact at={e.occurred_at} />
    </RecordCard>
  );
}

type AuditTab = "dashboard" | "entries";

function AuditPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const stack = useCursorStack();
  const toast = useToast();

  // The URL is the state. Read once at mount; written on every change, with
  // `replace` so the back button leaves the page rather than undoing a filter.
  const [filters, setFilters] = React.useState<AuditFilterState>(() => {
    const initial = { ...EMPTY_FILTERS };
    for (const key of FILTER_KEYS) initial[key] = params.get(key) ?? "";
    return initial;
  });
  // A link that asks about something - "Audit trail" on a record - wants its
  // rows; the page opened by itself starts with the picture of the whole.
  const [tab, setTab] = React.useState<AuditTab>(() => {
    const asked = params.get("tab");
    if (asked === "dashboard" || asked === "entries") return asked;
    return FILTER_KEYS.some((key) => params.get(key)) ? "entries" : "dashboard";
  });
  const [open, setOpen] = React.useState<AuditEntry | null>(null);
  const [verifying, setVerifying] = React.useState(false);
  const [downloading, setDownloading] = React.useState(false);

  function address(asked: AuditFilterState, shown: AuditTab) {
    const qs = new URLSearchParams();
    for (const key of FILTER_KEYS) if (asked[key]) qs.set(key, asked[key]);
    // Said only where it is not what the page would open on anyway.
    if (shown !== (qs.size > 0 ? "entries" : "dashboard")) qs.set("tab", shown);
    const search = qs.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  }

  function update(next: Partial<AuditFilterState>) {
    const merged = { ...filters, ...next };
    setFilters(merged);
    stack.reset();
    address(merged, tab);
  }

  function show(next: string) {
    const shown: AuditTab = next === "entries" ? "entries" : "dashboard";
    setTab(shown);
    address(filters, shown);
  }

  function clear(keys: (keyof AuditFilterState)[]) {
    const next: Partial<AuditFilterState> = {};
    for (const key of keys) next[key] = "";
    update(next);
  }

  const apiParams = React.useMemo(() => toApiParams(filters), [filters]);
  const vocabulary = useAuditVocabulary();
  const query = useAudit({ ...apiParams, cursor: stack.cursor, limit: stack.limit });
  const picture = useAuditPicture(filters, tab === "dashboard");
  const verification = useAuditVerify(verifying);
  const chips = describeFilters(filters, vocabulary.data, clear);

  async function exportCsv() {
    setDownloading(true);
    try {
      const file = await downloadAudit(apiParams);
      saveBlob(file.blob, file.filename);
      toast.success(
        "Audit trail exported",
        `${file.filename} - the download is itself recorded in the trail.`,
      );
    } catch {
      toast.error("Could not export", "Nothing was downloaded.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Security & audit"
        title="Audit trail"
        description="Append-only and hash-chained. Nothing here can be edited or deleted by anyone, including the Privacy Office. Ask it a question: about a person, a record, an area, a period."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" loading={downloading} onClick={exportCsv}>
              <Download className="size-4" aria-hidden="true" />
              Export CSV
            </Button>
            <Button
              variant="secondary"
              loading={verification.isFetching}
              onClick={() => setVerifying(true)}
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              Verify chain
            </Button>
          </div>
        }
      />

      {verification.data && (
        <Alert
          tone={verification.data.intact ? "success" : "danger"}
          title={verification.data.intact ? "Chain intact" : "Chain broken"}
          className="mb-4"
        >
          <p className="flex items-start gap-2">
            {verification.data.intact ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            )}
            <span>{verification.data.message}</span>
          </p>
        </Alert>
      )}

      <Tabs value={tab} onValueChange={show} label="Audit trail" layout="underline">
        <TabList className="tabs-line">
          <Tab value="dashboard">Dashboard</Tab>
          <Tab value="entries">Entries</Tab>
        </TabList>

        <AuditFilters value={filters} vocabulary={vocabulary.data} onChange={update} />

        <ActiveFilters filters={chips} onClearAll={() => update({ ...EMPTY_FILTERS })} />

        <TabPanel value="dashboard">
          <AuditDashboard
            picture={picture.data}
            vocabulary={vocabulary.data}
            error={picture.error?.userMessage()}
            settling={picture.isPlaceholderData}
            onFilter={update}
          />
        </TabPanel>

        <TabPanel value="entries">
          <ResourceList<AuditEntry>
            query={query}
            stack={stack}
            caption="Audit entries, most recent first"
            keyOf={(e) => e.log_uuid}
            empty={{
              illustration: <EmptyRecords />,
              title: chips.length ? "Nothing matches these filters" : "No audit entries",
              description: chips.length
                ? "Widen the question: remove a filter, or extend the dates."
                : "Every write to the platform records one entry here.",
            }}
            asList
            row={(e) => (
              <EntryCard
                entry={e}
                known={vocabulary.data?.event_types.find((x) => x.value === e.event_type)}
                onOpen={() => setOpen(e)}
              />
            )}
          />
        </TabPanel>
      </Tabs>

      <AuditDetailDialog entry={open} onClose={() => setOpen(null)} />
    </>
  );
}

/**
 * `useSearchParams` reads the query string, which forces client rendering, so
 * the page sits under a Suspense boundary or Next refuses to prerender it.
 */
export default function AuditPageBoundary() {
  return (
    <React.Suspense fallback={<Skeleton className="h-64" />}>
      <AuditPage />
    </React.Suspense>
  );
}
