/**
 * One incident or breach, as one workspace - the project page's shape.
 *
 * Above the tabs, the next move (2026-11-13). Under them, the work in the order
 * it runs: the duties and their clocks first, because they are what runs out,
 * with what still stands in the way of closing it, whose it is and what it was
 * logged with (2026-12-25: these pushed the tabs a screen down); then validation, the reports (0059), the
 * people affected and what they are told, the tickets, the assessment, the
 * files kept with it (2026-10-06), and its history. A tab whose duties are
 * late says so from whichever tab is open.
 *
 * The fragment names the tab, so a tab can be linked to and survives a
 * reload; the anchors of the cards inside a tab open it too, which keeps
 * `#tickets` - the bell's link for a holder's answer - landing on the card.
 * It is quoted by its incident reference until a yes records it as a breach
 * (S3-06). Nothing on this page decides what is due or whether the breach may
 * close; every card renders the server's answer. Who reported it is here too
 * when it came through the public link (0058). A failed background read keeps
 * what is on the screen: an open form is not thrown away for it.
 */
"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Bug,
  CalendarClock,
  FileText,
  Hash,
  History as HistoryIcon,
  Inbox,
  ListChecks,
  Lock,
  MailCheck,
  MapPin,
  Paperclip,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import {
  FactOf,
  Facts,
  Moment,
  Quote,
  Row,
  Rows,
  Section,
  Timeline,
} from "@/components/layout/record-body";
import { ErrorFor } from "@/components/errors";
import { RecordHeader } from "@/components/layout/record-header";
import { AuditTrailLink } from "@/components/data-display/audit-link";
import { PageHeader } from "@/components/layout/app-shell";
import { Skeleton } from "@/components/ui/primitives";
import { softBreak } from "@/components/ui/soft-break";
import { Tab, TabList, TabPanel, Tabs, useHashTab } from "@/components/ui/tabs";
import { listBreachTickets } from "@/features/breach/api";
import { AffectedCard } from "@/features/breach/components/affected-card";
import {
  CYBER_ATTACK,
  LOGGED_FIELDS,
  REPORTED_CYBER_ATTACK,
} from "@/features/breach/components/logged-details";
import { AttachmentsCard } from "@/features/breach/components/attachments";
import {
  AssessmentCard,
  BreachTransitions,
  DeterminationCard,
  DutiesCard,
} from "@/features/breach/components/cards";
import {
  BreachStatusBadge,
  OutcomeBadge,
  locationText,
} from "@/features/breach/components/copy";
import { BreachNextBar } from "@/features/breach/components/next-bar";
import { NoticesCard } from "@/features/breach/components/notices-card";
import { NotifyBoardButton, ReportsCard } from "@/features/breach/components/reports-card";
import { TicketsCard } from "@/features/breach/components/tickets-card";
import {
  AcknowledgeReporter,
  BreachOfficeCard,
} from "@/features/breach/components/office-card";
import { useBreach } from "@/features/breach/queries";
import { formatDate, formatDateTime } from "@/lib/format";
import { keys } from "@/lib/query";
import { useAuth } from "@/providers";
import type { Breach, BreachTicket } from "@/types";

const TABS = [
  "duties",
  "validation",
  "reports",
  "people",
  "tickets",
  "assessment",
  "attachments",
  "activity",
] as const;
type BreachTab = (typeof TABS)[number];
/** Card anchors inside a tab, written before the tabs or naming one card. */
const SECTIONS: Record<string, BreachTab> = {
  affected: "people",
  notices: "people",
  history: "activity",
};

export default function BreachPage() {
  const params = useParams<{ uuid: string }>();
  const breach = useBreach(params?.uuid);
  const [tab, setTab, hash] = useHashTab(TABS, "duties", SECTIONS);
  const loaded = Boolean(breach.data);
  // A fragment naming a card, not a tab: the tab is open by now, so bring the
  // card itself into view - the browser's own jump ran before it existed.
  React.useEffect(() => {
    if (!loaded || !Object.hasOwn(SECTIONS, hash)) return;
    document.getElementById(hash)?.scrollIntoView?.({ block: "start" });
  }, [hash, loaded]);
  // The same query the Tickets card runs, for the tab's count.
  const tickets = useQuery({
    queryKey: keys.breach.tickets(params?.uuid ?? ""),
    queryFn: () => listBreachTickets(params?.uuid ?? ""),
    enabled: Boolean(params?.uuid),
  });

  if (breach.isLoading) return <Skeleton className="h-96" />;
  // Gone while it was open here: reassigned to the other office (0073). What
  // is cached is not shown as if it could still be worked on.
  if (breach.error && (!breach.data || breach.error.isNotFound)) {
    return (
      <ErrorFor
        error={breach.error}
        what="incident"
        back={{ href: "/breaches", label: "Incidents and breaches" }}
      />
    );
  }
  const b = breach.data;
  if (!b) return null;

  const outstanding = b.obligations.filter((d) => d.state === "outstanding");
  const late = outstanding.filter((d) => d.clock.overdue || d.clock.past_target).length;
  // A report completes every duty but telling the people.
  const reportsDue = outstanding.filter((d) => d.duty !== "principals").length;
  const openTickets = (tickets.data ?? []).filter(
    (t) => t.state === "issued" || t.state === "returned",
  );
  const ticketsLate = openTickets.filter((t) => t.overdue).length;

  return (
    <>
      {/* The trail, then the breach's summary card (2026-10-10, the detail
          look the user settled on): what it is, its state and documents, over
          the four figures that say where the work stands. */}
      <PageHeader
        heading={false}
        breadcrumb={
          <Link href="/breaches" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Incidents and breaches
          </Link>
        }
        title={b.reference}
      />
      <RecordHeader
        icon={ShieldAlert}
        title={b.reference}
        meta={
          <>
            <span className="text-2xs font-semibold text-accent-text">
              {b.breach_reference ? "Personal data breach" : "Incident, being validated"}
            </span>
            <OutcomeBadge outcome={b.determination} />
            <BreachStatusBadge status={b.status} />
            <span className="basis-full">{b.title}</span>
          </>
        }
        actions={
          <>
            <NotifyBoardButton breach={b} />
            <AuditTrailLink entityType="breach" uuid={b.breach_uuid} label={b.reference} />
          </>
        }
        lead={{
          label: late ? `Duties outstanding, ${late} late` : "Duties outstanding",
          value: outstanding.length,
          href: "#duties",
        }}
        facts={[
          { label: "Detected", value: formatDate(b.detected_at), icon: CalendarClock },
          {
            label: "Validations",
            value: b.determinations.length,
            icon: ShieldCheck,
            href: "#validation",
          },
          {
            label: "Open tickets",
            value: tickets.data ? openTickets.length : "—",
            icon: Inbox,
            href: "#tickets",
          },
          {
            label: "Attachments",
            value: b.attachments.length,
            icon: Paperclip,
            href: "#attachments",
          },
        ]}
      />

      {/* The next move, whichever tab is open (2026-11-13), as on a rights
          request: the page said what stood in the way of closing and each
          duty's clock, and left the reader to pick which to take up first. */}
      <BreachNextBar breach={b} tickets={tickets.data} tab={tab} onGo={setTab} />

      <Tabs value={tab} onValueChange={setTab} label="Breach sections" layout="underline">
        <TabList className="tabs-line">
          <Tab
            value="duties"
            icon={ListChecks}
            count={outstanding.length}
            alert={late ? `${late} late` : undefined}
          >
            Duties
          </Tab>
          <Tab value="validation" icon={ShieldCheck} count={b.determinations.length}>
            Validation
          </Tab>
          <Tab value="reports" icon={FileText} count={reportsDue}>
            Reports
          </Tab>
          <Tab value="people" icon={Users}>
            People &amp; notices
          </Tab>
          <Tab
            value="tickets"
            icon={Inbox}
            count={tickets.data ? openTickets.length : undefined}
            alert={ticketsLate ? `${ticketsLate} past their resolve-by date` : undefined}
          >
            Tickets
          </Tab>
          <Tab value="assessment" icon={Scale} count={b.assessment_revisions}>
            Assessment
          </Tab>
          <Tab value="attachments" icon={Paperclip} count={b.attachments.length}>
            Attachments
          </Tab>
          <Tab value="activity" icon={HistoryIcon} count={b.status_history.length}>
            Activity
          </Tab>
        </TabList>

        <TabPanel value="duties" className="rb-body">
          <DutiesCard breach={b} />
          {/* What still stands in the way of closing it, whose it is, and what
              it was logged with. */}
          <div className="rb-two">
            <BreachTransitions breach={b} />
            <BreachOfficeCard breach={b} />
          </div>
          <Logged breach={b} />
          <Reported breach={b} />
        </TabPanel>
        <TabPanel value="validation" className="rb-body">
          <DeterminationCard breach={b} />
        </TabPanel>
        <TabPanel value="reports" className="rb-body">
          <ReportsCard breach={b} />
        </TabPanel>
        <TabPanel value="people" className="rb-body">
          <div id="affected" className="scroll-mt-20">
            <AffectedCard breach={b} />
          </div>
          <div id="notices" className="scroll-mt-20">
            <NoticesCard breach={b} />
          </div>
        </TabPanel>
        <TabPanel value="tickets" className="rb-body">
          <TicketsCard breach={b} />
        </TabPanel>
        <TabPanel value="assessment" className="rb-body">
          <AssessmentCard breach={b} />
        </TabPanel>
        <TabPanel value="attachments" className="rb-body">
          <AttachmentsCard breach={b} />
        </TabPanel>
        <TabPanel value="activity" className="rb-body">
          <HistoryCard breach={b} tickets={tickets.data ?? []} />
        </TabPanel>
      </Tabs>
    </>
  );
}

function Logged({ breach: b }: { breach: Breach }) {
  // What was said, the account of it first: it takes the whole width.
  const said = LOGGED_FIELDS.filter((f) => b.logged?.[f.key]).sort(
    (a, z) => (z.rows ?? 0) - (a.rows ?? 0),
  );
  return (
    <Section icon={FileText} title="Details">
      <Facts columns={3}>
        <FactOf icon={CalendarClock} label="First noticed">
          {formatDateTime(b.detected_at)}
        </FactOf>
        <FactOf icon={CalendarClock} label="Began">
          {b.began_at ? formatDateTime(b.began_at) : "Not known"}
        </FactOf>
        <FactOf icon={BellRing} label="Became aware">
          {b.became_aware_at
            ? formatDateTime(b.became_aware_at)
            : "Set with a validation of yes"}
        </FactOf>
        <FactOf icon={ShieldAlert} label="Recorded as a breach">
          {b.breach_recorded_at
            ? `${formatDateTime(b.breach_recorded_at)} by ${b.breach_recorded_by_name ?? "unknown"}`
            : "Not yet: a validation of yes records it"}
        </FactOf>
        <FactOf icon={UserRound} label="Logged">
          {formatDateTime(b.recorded_at)} by {b.recorded_by_name ?? "unknown"}
        </FactOf>
        {b.breach_reference && b.incident_reference !== b.breach_reference && (
          <FactOf icon={Hash} label="Logged as">
            {b.incident_reference}
          </FactOf>
        )}
        <FactOf icon={MapPin} label="Where">
          {locationText(b.location)}
          {b.location.detail && (
            <span className="block font-normal whitespace-pre-wrap">
              {b.location.detail}
            </span>
          )}
        </FactOf>
        {b.cyber_attack && (
          <FactOf icon={Bug} label="Cyber attack">
            {CYBER_ATTACK[b.cyber_attack]}
          </FactOf>
        )}
      </Facts>
      {/* The answers as logged, and only what was said. */}
      {said.length > 0 && (
        <div className="rb-apart">
          <Facts>
            {said.map((f) => (
              <FactOf key={f.key} label={f.label} wide={Boolean(f.rows)} text>
                <span className="whitespace-pre-wrap">{b.logged?.[f.key]}</span>
              </FactOf>
            ))}
          </Facts>
        </div>
      )}
    </Section>
  );
}

/** Who reported it, when it came through the public link (0058). */
function Reported({ breach: b }: { breach: Breach }) {
  if (!b.reported) return null;
  return (
    <Section icon={Inbox} title="Reported through the public link">
      <Facts columns={3}>
        <FactOf icon={UserRound} label="Reported by">
          {b.reported.reporter_name}
          <span className="rb-line block">{softBreak(b.reported.reporter_email)}</span>
        </FactOf>
        <FactOf icon={CalendarClock} label="Arrived">
          {formatDateTime(b.reported.received_at)}
        </FactOf>
        <FactOf icon={CalendarClock} label="They noticed it">
          {b.reported.noticed_at ? formatDateTime(b.reported.noticed_at) : "Not said"}
        </FactOf>
        {b.reported.cyber_attack && (
          <FactOf icon={Bug} label="Was it a cyber attack?">
            {REPORTED_CYBER_ATTACK[b.reported.cyber_attack]}
          </FactOf>
        )}
        <FactOf icon={MailCheck} label="Acknowledgement to the reporter">
          <AcknowledgeReporter breach={b} />
        </FactOf>
      </Facts>
    </Section>
  );
}

/** Every open, close and reopening, with the reason a reopening gives. The
 *  breach's trail reads its tickets' rows too (2026-11-12); one ticket's own
 *  trail is still a click away, for the reader who wants only that. */
function HistoryCard({ breach: b, tickets }: { breach: Breach; tickets: BreachTicket[] }) {
  const { me } = useAuth();
  return (
    <div id="history" className="rb-body scroll-mt-20">
      <Section icon={HistoryIcon} title="History">
        {b.status_history.length === 0 ? (
          <p className="text-sm text-text-muted">Nothing yet.</p>
        ) : (
          <Timeline>
            {[...b.status_history].reverse().map((entry) => (
              <Moment
                key={`${entry.changed_at}-${entry.to_status}`}
                icon={
                  entry.to_status === "closed"
                    ? Lock
                    : entry.from_status
                      ? RotateCcw
                      : ShieldAlert
                }
                title={
                  <>
                    {entry.from_status ? (
                      <>
                        <BreachStatusBadge status={entry.from_status} />
                        <ArrowRight aria-hidden="true" className="size-3.5" />
                      </>
                    ) : (
                      <span>Logged as</span>
                    )}
                    <BreachStatusBadge status={entry.to_status} />
                  </>
                }
                by={entry.changed_by_name ?? "Unknown"}
                at={formatDateTime(entry.changed_at)}
              >
                {entry.reason && <Quote>“{entry.reason}”</Quote>}
              </Moment>
            ))}
          </Timeline>
        )}
      </Section>
      {tickets.length > 0 && me?.nav.includes("audit") && (
        <Section icon={Inbox} title="Each ticket's trail" open>
          <Rows>
            {tickets.map((t) => (
              <Row
                key={t.ticket_uuid}
                person={t.holder_name ?? "Member of staff"}
                title={t.holder_name ?? "A member of staff"}
                line={`Assigned ${formatDateTime(t.created_at)}`}
                actions={
                  <AuditTrailLink
                    entityType="breach_ticket"
                    uuid={t.ticket_uuid}
                    label={`Ticket on ${b.reference}`}
                  />
                }
              />
            ))}
          </Rows>
        </Section>
      )}
    </div>
  );
}
