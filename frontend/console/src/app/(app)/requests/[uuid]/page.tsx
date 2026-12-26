/**
 * One rights request.
 *
 * Where it stands comes first: the summary card's four facts - when it is
 * due, the holders, the tickets out, what is left to decide - and beside the
 * request, the current step, who has it and the next move (UX review
 * 2026-10-05). Since 2026-10-10 (the detail look the user settled on) the
 * work sits under tabs in the order the path asks the questions: the
 * overview (the next step, the request, the clock and path), identity and
 * classification, the holders and the erasure scope, the response, and what
 * was recorded. The full clock and path, the flow diagram's three columns,
 * is folded until asked for. Nothing on this page decides what may happen
 * next; every card renders the server's answer and shows its sentence when
 * it refuses.
 */
"use client";

import {
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  CircleDot,
  Clock,
  Download,
  FileText,
  Filter,
  History,
  Inbox,
  LayoutGrid,
  ListChecks,
  Mail,
  MailCheck,
  MapPin,
  Reply,
  Scale,
  UserCheck,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import { offeredMoves } from "@/features/rights/components/request-summary";
import { FactOf, Facts, Nothing, Section } from "@/components/layout/record-body";
import { ActivityFeed } from "@/components/data-display/activity-feed";
import { AuditTrailLink } from "@/components/data-display/audit-link";
import { ErrorFor } from "@/components/errors";
import { PageHeader } from "@/components/layout/app-shell";
import { RecordHeader, type RecordFact } from "@/components/layout/record-header";
import { CollapsibleCard } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/primitives";
import { softBreak } from "@/components/ui/soft-break";
import { Tab, TabList, TabPanel, Tabs, useHashTab } from "@/components/ui/tabs";
import { RequestDataVaultCard } from "@/features/datavault/components/request-datavault-card";
import { ClockColumn } from "@/features/rights/components/clock-column";
import { ConsentScope } from "@/features/rights/components/consent-scope";
import {
  REQUEST_TYPE_COPY,
  RequestStatusBadge,
  STATUS_COPY,
} from "@/features/rights/components/copy";
import { HoldersCard } from "@/features/rights/components/holders-card";
import { NextBar, nextStep } from "@/features/rights/components/next-bar";
import { OfficeCard } from "@/features/rights/components/office-card";
import {
  LinkedFrom,
  LinkedRequestCard,
} from "@/features/rights/components/linked-request-card";
import { Path, stepsFor } from "@/features/rights/components/path";
import { PublicReportsCard } from "@/features/rights/components/public-reports-card";
import { RequestDocuments } from "@/features/rights/components/request-documents";

import { RespondCard } from "@/features/rights/components/respond-card";
import { ScopeCard } from "@/features/rights/components/scope-card";
import {
  ClassificationCard,
  RequestTransitions,
  VerificationCard,
} from "@/features/rights/components/staff-actions";
import { requestEvidenceUrl } from "@/features/rights/api";
import { useRequest, useRequestTrail } from "@/features/rights/queries";
import { formatDate, formatDateTime, humanise } from "@/lib/format";
import type { RightsRequestDetail } from "@/types";

/**
 * The request's tabs (2026-10-10). The fragment names the tab, so a tab can
 * be linked to and survives a reload. `#holders` and `#response` were cards'
 * anchors before the tabs and are tabs' names now; `#actions` - where the
 * next move points - `#scope` and `#public-reports` open the tab that holds
 * them. A grievance has no holders, so no holders tab.
 */
const TABS = ["overview", "identity", "holders", "response", "history"] as const;
const GRIEVANCE_TABS = ["overview", "identity", "response", "history"] as const;
type RequestTab = (typeof TABS)[number];
const SECTIONS: Record<string, RequestTab> = {
  actions: "overview",
  scope: "holders",
  "public-reports": "holders",
};

const VERIFICATION_COPY: Record<RightsRequestDetail["verification_status"], string> = {
  pending: "Not yet verified",
  verified: "Verified",
  failed: "Failed",
};

export default function RequestDetailPage() {
  const params = useParams<{ uuid: string }>();
  const uuid = params?.uuid;
  const request = useRequest(uuid);
  const grievance = request.data?.request_type === "grievance";
  const [tab, setTab, hash] = useHashTab<RequestTab>(
    grievance ? GRIEVANCE_TABS : TABS,
    "overview",
    SECTIONS,
  );
  // The trail is read when its tab is opened, as the Show button did before.
  const trail = useRequestTrail(tab === "history" ? uuid : undefined);
  const loaded = Boolean(request.data);
  // A fragment naming a card, not a tab: the tab is open by now, so bring the
  // card itself into view - the browser's own jump ran before it existed.
  React.useEffect(() => {
    if (!loaded || !Object.hasOwn(SECTIONS, hash)) return;
    document.getElementById(hash)?.scrollIntoView?.({ block: "start" });
  }, [hash, loaded]);

  if (request.isLoading) return <Skeleton className="h-96" />;
  if (request.error && (!request.data || !request.error.isTransient)) {
    return (
      <ErrorFor
        error={request.error}
        what="request"
        back={{ href: "/requests", label: "Rights requests" }}
      />
    );
  }
  const r = request.data;
  if (!r) return null;

  const closed = r.status === "closed";
  const withHolders = r.request_type !== "grievance";
  const erasure = r.request_type === "erasure";
  const moves = offeredMoves(r);
  // The bar above the tabs makes one move itself; when that is the only one, it
  // is not offered a second time under them.
  const inBar = nextStep(r)?.move;
  const hasMoves = closed || moves.some((t) => t.to !== inBar);
  // Only when there is something to show: the response once given, a
  // grievance's decision once it is open, or the server offering to respond.
  const responds =
    closed ||
    (r.request_type === "grievance"
      ? r.status !== "received"
      : r.transitions.some((t) => t.via === "respond"));
  const typeCopy = REQUEST_TYPE_COPY[r.request_type];
  const requester = r.subject_name ?? r.submitted_name;
  const days = Math.abs(r.clock.days_remaining);
  const dayWord = days === 1 ? "day" : "days";

  // The four facts (2026-10-10): the deadline, then where the work stands.
  // A grievance asks no holders, so its middle two say what it is about and
  // who decides it; only an erasure has items to decide.
  const facts: RecordFact[] = [
    { label: "Due", value: formatDate(r.clock.due_at), icon: CalendarClock },
    ...(withHolders
      ? ([
          {
            label: "Holders",
            value: r.holder_count
              ? `${r.holders_confirmed} of ${r.holder_count} confirmed`
              : "None named yet",
            icon: Users,
            href: "#holders",
          },
          {
            label: "Tickets",
            value: `${r.tickets_outstanding} outstanding`,
            icon: Inbox,
            href: "#holders",
          },
        ] satisfies RecordFact[])
      : ([
          {
            label: "About",
            value: r.linked_reference ?? "—",
            icon: FileText,
            href: r.linked_request?.in_scope
              ? `/requests/${r.linked_request.request_uuid}`
              : undefined,
          },
          {
            label: "With",
            value: r.about_dpo
              ? (r.reviewer_name ?? "Nobody yet")
              : "Data Protection Officer",
            icon: UserCheck,
          },
        ] satisfies RecordFact[])),
    erasure
      ? {
          label: "Items to decide",
          value: !r.item_count
            ? "None found yet"
            : r.items_undecided
              ? `${r.items_undecided} of ${r.item_count} undecided`
              : `All ${r.item_count} decided`,
          icon: ListChecks,
          href: "#scope",
        }
      : {
          label: "Identity",
          value: VERIFICATION_COPY[r.verification_status],
          icon: UserCheck,
          href: "#identity",
        },
    { label: "From", value: requester || "Not given", icon: UserRound },
    { label: "Received", value: formatDate(r.received_at), icon: CalendarDays },
  ];

  return (
    <>
      {/* The trail, then the request's summary card (2026-10-10, the detail
          look the user settled on): what it is and its state, over the four
          figures that say where the work stands. */}
      <PageHeader
        heading={false}
        breadcrumb={
          <Link href="/requests" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Rights requests
          </Link>
        }
        title={r.reference}
      />
      <RecordHeader
        icon={Scale}
        title={r.reference}
        meta={
          <>
            <span className="text-2xs font-semibold text-accent-text">Rights request</span>
            <span className="state">
              <RequestStatusBadge status={r.status} outcome={r.outcome} />
            </span>
            <span>
              {[typeCopy.label, typeCopy.section, humanise(r.channel)]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </>
        }
        actions={
          <AuditTrailLink
            entityType="rights_request"
            uuid={r.request_uuid}
            label={r.reference}
          />
        }
        lead={
          closed
            ? {
                label: r.closed_at ? `on ${formatDate(r.closed_at)}` : "This request",
                value: "Closed",
              }
            : { label: `${dayWord} ${r.clock.overdue ? "late" : "left"}`, value: days }
        }
        facts={facts}
      />
      {/* The move open now, on every tab (2026-10-30): after identity and
          classification nothing said the claim, the start and the holders
          came next. */}
      <NextBar request={r} tab={tab} onGo={setTab} />

      <Tabs value={tab} onValueChange={setTab} label="Request sections" layout="underline">
        <TabList className="tabs-line">
          <Tab value="overview" icon={LayoutGrid}>
            Overview
          </Tab>
          <Tab value="identity" icon={UserCheck}>
            Identity &amp; classification
          </Tab>
          {withHolders && (
            <Tab value="holders" icon={Users} count={r.holder_count}>
              Holders
            </Tab>
          )}
          <Tab value="response" icon={Reply}>
            Response
          </Tab>
          <Tab value="history" icon={History}>
            History
          </Tab>
        </TabList>

        <TabPanel value="overview" className="rb-body">
          {/* `#actions`: where the next move points. First on the overview, so
              marking a request In progress is the next thing on the page
              (2026-10-07). */}
          {hasMoves && (
            <div id="actions" className="scroll-mt-20">
              <RequestTransitions request={r} />
            </div>
          )}
          <div className="rb-side">
            <div className="rb-body">
              <Section icon={Scale} title="The request">
                <p className="rb-quote is-first whitespace-pre-wrap">{r.request_text}</p>
                <Facts>
                  <FactOf icon={UserRound} label="Who">
                    {r.subject_uuid ? (
                      <>
                        <Link
                          href={`/users?person=${r.subject_uuid}`}
                          className="text-accent-text hover:underline"
                        >
                          {r.subject_name}
                        </Link>
                        <span className="block text-xs text-text-subtle">
                          {softBreak(r.subject_email)}
                          {r.subject_mobile && ` · ${r.subject_mobile}`}
                        </span>
                      </>
                    ) : (
                      <>
                        <span>{r.submitted_name ?? "No name given"}</span>
                        <span className="block text-xs text-warning-text">
                          No account matches this contact
                        </span>
                      </>
                    )}
                  </FactOf>
                  <FactOf icon={Mail} label="Contact given">
                    {softBreak(r.submitted_contact)}
                  </FactOf>
                  {r.consent_uuid && (
                    <FactOf icon={Filter} label="Confined to" wide>
                      <ConsentScope
                        scope={{
                          consent_uuid: r.consent_uuid,
                          project: r.consent_project,
                          notice_code: r.consent_notice_code,
                          notice_version: r.consent_notice_version,
                          at: r.consent_at,
                          withdrawn: r.consent_withdrawn,
                          purposes: r.consent_purposes,
                        }}
                      />
                      <span className="mt-1 block text-xs text-text-subtle">
                        The requester asked about this consent only. Holders, scope, tickets
                        and the response are confined to the data under it.
                      </span>
                    </FactOf>
                  )}
                  <FactOf icon={CalendarDays} label="Received">
                    {formatDateTime(r.received_at)}
                  </FactOf>
                  <FactOf icon={MailCheck} label="Acknowledged">
                    {r.acknowledged_at ? formatDateTime(r.acknowledged_at) : "Not yet"}
                  </FactOf>
                  {r.linked_reference && (
                    <FactOf icon={FileText} label="About">
                      {r.linked_reference}
                      <span className="rb-line block">
                        {r.request_type === "grievance"
                          ? "The request under dispute"
                          : "The request it is linked to"}
                      </span>
                    </FactOf>
                  )}
                  <LinkedFrom request={r} />
                  {r.channel === "nominee" && (
                    <FactOf icon={UserPlus} label="Nominee" wide>
                      {r.nominee_name} ({r.nominee_contact}) ·{" "}
                      {r.trigger_event === "death"
                        ? "reports the principal has died"
                        : "reports the principal cannot act"}
                      {r.trigger_evidenced_at && (
                        <span className="block text-xs text-text-subtle">
                          Evidenced {formatDateTime(r.trigger_evidenced_at)}
                          {r.trigger_event === "death"
                            ? " · the principal's account is closed and cannot sign in"
                            : " · the principal keeps their account and can follow this request"}
                        </span>
                      )}
                      {r.trigger_evidence_hash && (
                        <a
                          className="ml-2 inline-flex items-center gap-1 text-accent-text underline underline-offset-2"
                          href={requestEvidenceUrl(r.request_uuid)}
                        >
                          <Download className="size-3.5" aria-hidden="true" /> evidence
                        </a>
                      )}
                    </FactOf>
                  )}
                </Facts>
                <RequestDocuments request={r} />
              </Section>
              <LinkedRequestCard request={r} />
              {/* The clock and the path are the map of the request. Folded
                  to start with: the facts above carry the timing and the
                  card beside it the step, and the full map is there for
                  whoever wants to read it. Remembered per browser once
                  somebody opens it. */}
              <CollapsibleCard
                title="Clock and path"
                icon={Clock}
                defaultOpen={false}
                storageKey="request.overview"
              >
                <div className="grid gap-6 p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
                  <div className="min-w-0">
                    <h3 className="mb-3 text-sm font-semibold">Clock</h3>
                    <ClockColumn clock={r.clock} closed={closed} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="mb-3 text-sm font-semibold">
                      The path, and where it can end early
                    </h3>
                    <Path request={r} />
                  </div>
                </div>
              </CollapsibleCard>
            </div>
            <div className="rb-body">
              <WhereItStands request={r} />
              <OfficeCard request={r} />
            </div>
          </div>
        </TabPanel>

        <TabPanel value="identity" className="rb-body">
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
            <VerificationCard request={r} />
            <ClassificationCard request={r} />
          </div>
        </TabPanel>

        {withHolders && (
          <TabPanel value="holders" className="rb-body">
            <HoldersCard request={r} />
            {/* What DataVault holds of the person (0070): asked by the office,
                or by the platform when a DCO Admin is among the holders. */}
            <RequestDataVaultCard
              requestUuid={r.request_uuid}
              platformAsks={r.holders.some(
                (h) => h.derived_from === "project_owner" && h.is_activity === false,
              )}
              holdersReadAt={r.holders_derived_at ?? null}
            />
            {erasure && (
              <div id="scope" className="scroll-mt-20">
                <ScopeCard request={r} />
              </div>
            )}
            {/* Not a scope item: a dismissed report is no collected asset. */}
            {r.public_reports && (
              <div id="public-reports" className="scroll-mt-20">
                <PublicReportsCard request={r} />
              </div>
            )}
          </TabPanel>
        )}

        <TabPanel value="response" className="rb-body">
          {responds ? (
            <RespondCard request={r} />
          ) : (
            <Nothing icon={Reply}>
              <strong className="block text-text">Nothing to respond with yet</strong>
              {r.request_type === "grievance"
                ? "The decision opens once the grievance is taken up."
                : "The response opens at the request's last step."}
            </Nothing>
          )}
        </TabPanel>

        <TabPanel value="history" className="rb-body">
          <Section icon={History} title="What was recorded">
            <ActivityFeed
              entries={trail.data}
              isLoading={trail.isLoading}
              order="oldest"
              emptyTitle="Nothing recorded yet"
            />
          </Section>
        </TabPanel>
      </Tabs>
    </>
  );
}

/**
 * Where the request is on its path and who has it: what the facts in the head
 * and the next move above the tabs do not already say (2026-10-10).
 */
function WhereItStands({ request: r }: { request: RightsRequestDetail }) {
  const closed = r.status === "closed";
  const current = stepsFor(r).find((s) => s.state === "current");
  const checkpoint = r.clock.checkpoints.find((c) => c.key === r.clock.next_checkpoint);

  return (
    <Section icon={MapPin} title="Where it stands">
      <Facts columns={1}>
        <FactOf icon={CircleDot} label="Current step">
          {closed ? "Closed" : (current?.title ?? STATUS_COPY[r.status].label)}
          {!closed && current?.detail && (
            <span className="rb-line block">{current.detail}</span>
          )}
        </FactOf>

        {!closed && !r.clock.overdue && checkpoint && (
          <FactOf icon={CalendarClock} label="Next checkpoint">
            {checkpoint.label}
            <span className="rb-line block">by {formatDateTime(checkpoint.at)}</span>
          </FactOf>
        )}

        {/* A complaint about the DPO is not theirs to answer; an administrator
            names somebody else, and until then nobody has it - which is worth
            saying rather than implying the DPO. A grievance says it in the head. */}
        <FactOf icon={UserCheck} label="Answered by">
          {r.about_dpo ? (r.reviewer_name ?? "Nobody yet") : "Data Protection Officer"}
          {r.about_dpo && (
            <span className="rb-line block">
              {r.reviewer_name
                ? "Reviewing a complaint about the DPO"
                : "An administrator names a reviewer"}
            </span>
          )}
        </FactOf>
      </Facts>
    </Section>
  );
}
