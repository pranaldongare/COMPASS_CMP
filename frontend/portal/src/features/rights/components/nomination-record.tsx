/**
 * One nomination in full, in the look of a consent's and a request's own page: who
 * they are and how it stands, which rights it gives, and what has been done under it.
 *
 * Where she is the nominee and has acted, the request she raised is the second tab,
 * and reads to her exactly as it does to the principal: section 14 makes her the
 * person exercising the right. Disputing is the exception - that makes a new request
 * in their name, and making one keeps its own door.
 */
"use client";

import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CalendarX,
  Copy,
  Hourglass,
  KeyRound,
  LayoutGrid,
  Mail,
  Phone,
  Scale,
  UserRound,
  UserRoundCheck,
  UserRoundX,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { LoadFailed } from "@/components/data-display/load-failed";
import { type RecordFact, RecordHeader } from "@/components/layout/record-header";
import { RecordSection } from "@/components/layout/record-section";
import { Alert, Button, Mono, Skeleton } from "@/components/ui/primitives";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tabs";
import { RequestStatusBadge } from "@/features/rights/components/copy";
import { RevokeDialog } from "@/features/rights/components/nomination-dialogs";
import { NominationStatusBadge } from "@/features/rights/components/nomination-status";
import { actHref } from "@/features/rights/components/nominee-of-card";
import { RequestDetail } from "@/features/rights/components/request-detail";
import { RightsGiven, rightsCount } from "@/features/rights/components/rights-tiles";
import { type Entry, isLive, nameOf, SIDE } from "@/features/rights/nominations";
import { useMyRequest } from "@/features/rights/queries";
import { copyText } from "@/lib/browser";
import { formatDate } from "@/lib/format";
import type { Nomination, NomineeOf } from "@/types";

const day = (at: string | null) => (at ? formatDate(at) : "Not yet");

export function NominationRecord({ entry }: { entry: Entry }) {
  const [revoking, setRevoking] = React.useState(false);
  const [tab, setTab] = React.useState("overview");
  const { side, n } = entry;

  return (
    <div>
      <RecordHeader
        icon={side === "mine" ? UserRoundCheck : UserRound}
        title={nameOf(entry)}
        meta={
          <>
            <span className="font-semibold text-accent-text">{SIDE[side]}</span>
            <NominationStatusBadge entry={entry} />
          </>
        }
        actions={
          side === "mine"
            ? isLive(n) && (
                <Button variant="secondary" onClick={() => setRevoking(true)}>
                  <UserRoundX aria-hidden="true" />
                  Revoke
                </Button>
              )
            : n.status === "active" && (
                <Button asChild variant="primary">
                  <Link href={actHref(n.nomination_uuid)}>
                    Act for them
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              )
        }
        lead={{
          value: `${n.rights.length} of ${rightsCount(n.rights)}`,
          label: "Rights given",
          share: n.rights.length / rightsCount(n.rights),
        }}
        facts={entry.side === "mine" ? mineFacts(entry.n) : theirFacts(entry.n)}
      />

      {entry.side === "theirs" && entry.n.invoked_request_uuid ? (
        <Tabs value={tab} onValueChange={setTab} label="This nomination" layout="underline">
          <TabList className="tabs-line">
            <Tab value="overview" icon={LayoutGrid}>
              Overview
            </Tab>
            <Tab value="request" icon={Scale}>
              Your request
            </Tab>
          </TabList>
          <TabPanel value="overview" className="space-y-4">
            <Overview entry={entry} />
          </TabPanel>
          <TabPanel value="request">
            {tab === "request" && <RaisedRequest uuid={entry.n.invoked_request_uuid} />}
          </TabPanel>
        </Tabs>
      ) : (
        <div className="mt-5 space-y-4">
          <Overview entry={entry} />
        </div>
      )}

      {revoking && entry.side === "mine" && (
        <RevokeDialog nomination={entry.n} onClose={() => setRevoking(false)} />
      )}
    </div>
  );
}

function mineFacts(n: Nomination): RecordFact[] {
  return [
    { label: "Mobile", value: n.nominee_mobile ?? "Not given", icon: Phone, whole: true },
    { label: "Email", value: n.nominee_email ?? "Not given", icon: Mail, whole: true },
    { label: "Named", value: day(n.created_at), icon: CalendarDays },
    { label: "Accepted", value: day(n.accepted_at), icon: CalendarCheck },
    ...next(n.status, n.accept_expires_at, n.revoked_at ?? n.declined_at),
    { label: "Acted for you", value: day(n.invoked_at), icon: Scale },
  ];
}

function theirFacts(n: NomineeOf): RecordFact[] {
  return [
    { label: "Recorded you as", value: n.contact, icon: UserRound, whole: true },
    { label: "Named you", value: day(n.created_at), icon: CalendarDays },
    { label: "You accepted", value: day(n.accepted_at), icon: CalendarCheck },
    // When it ended is not told to this side; that it has is the badge.
    ...next(n.status, n.accept_expires_at, null),
    { label: "You acted", value: day(n.invoked_at), icon: Scale },
  ];
}

/** While it waits, when the link runs out; once it is over, when that was. */
function next(
  status: Nomination["status"],
  expires: string | null,
  over: string | null,
): RecordFact[] {
  if (status === "pending") {
    return expires ? [{ label: "Link expires", value: day(expires), icon: Hourglass }] : [];
  }
  if (!over) return [];
  const label = status === "declined" ? "Declined" : "Revoked";
  return [{ label, value: day(over), icon: CalendarX }];
}

function Overview({ entry }: { entry: Entry }) {
  const { side, n } = entry;
  return (
    <>
      {entry.side === "mine" ? <MineNews n={entry.n} /> : <TheirNews n={entry.n} />}
      <RecordSection title={side === "mine" ? "They may ask for" : "You may ask for"}>
        <div className="nominee-room">
          <RightsGiven rights={n.rights} of={side === "mine" ? "you" : "them"} />
        </div>
      </RecordSection>
      {/* The nominee is sent it when they accept. The nominee page tells them to ask
          the principal if they lost it, so it is on both sides. */}
      {n.status === "active" && (
        <RecordSection title="Nomination reference">
          <Reference uuid={n.nomination_uuid} />
        </RecordSection>
      )}
    </>
  );
}

function MineNews({ n }: { n: Nomination }) {
  return (
    <>
      {n.status === "pending" && (
        <Alert tone="warning">
          <p className="text-sm">
            Not in effect yet. We have sent {n.nominee_name} a link to accept
            {n.accept_expires_at && `; it expires on ${formatDate(n.accept_expires_at)}`}.
          </p>
        </Alert>
      )}
      {n.invoked_at && (
        <Alert
          tone={n.invoked_event === "death" ? "danger" : "warning"}
          title={`${n.nominee_name} acted for you on ${formatDate(n.invoked_at)}`}
        >
          <p className="text-sm">
            {n.invoked_event === "death"
              ? "They reported that you have died. Once the Privacy Office finds that evidenced, this account is closed."
              : "They reported that you cannot act for yourself. You keep this account and can follow the request they made."}
            {n.invoked_reference && (
              <>
                {" "}
                Their request is{" "}
                <Link
                  href={
                    n.invoked_request_uuid
                      ? `/my-requests?request=${n.invoked_request_uuid}`
                      : "/my-requests"
                  }
                  className="text-accent-text underline underline-offset-2"
                >
                  {n.invoked_reference}
                </Link>
                .
              </>
            )}
            {n.invoked_evidenced_at &&
              ` The Privacy Office found the event evidenced on ${formatDate(n.invoked_evidenced_at)}.`}
          </p>
        </Alert>
      )}
    </>
  );
}

function TheirNews({ n }: { n: NomineeOf }) {
  return (
    <>
      {n.status === "pending" && (
        <Alert tone="warning">
          <p className="text-sm">
            Not in effect yet. Accept or decline from the link we sent to {n.contact}
            {n.accept_expires_at && `; it expires on ${formatDate(n.accept_expires_at)}`}.
            The link alone is not enough; a code goes to that contact.
          </p>
        </Alert>
      )}
      {n.invoked_at && (
        <Alert tone="info" title={`You acted on ${formatDate(n.invoked_at)}`}>
          <p className="text-sm">
            You reported{" "}
            {n.invoked_event === "death"
              ? "that they have died"
              : "that they cannot act for themselves"}
            {n.invoked_reference && (
              <>
                {" "}
                and made request <Mono>{n.invoked_reference}</Mono>
              </>
            )}
            .{" "}
            {n.invoked_evidenced_at
              ? `The Privacy Office found the event evidenced on ${formatDate(n.invoked_evidenced_at)}.`
              : "The Privacy Office decides first whether the event is evidenced."}
          </p>
          {n.invoked_status && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <RequestStatusBadge
                status={n.invoked_status}
                outcome={n.invoked_outcome}
                voice="self"
              />
              <span className="text-xs text-text-muted">
                {n.invoked_responded_at
                  ? `Answered on ${formatDate(n.invoked_responded_at)}`
                  : n.invoked_due_at
                    ? `You will hear by ${formatDate(n.invoked_due_at)}`
                    : null}
              </span>
            </div>
          )}
        </Alert>
      )}
      {!isLive(n) && n.invoked_at && (
        <Alert tone="warning">
          <p className="text-sm">
            This nomination is no longer in effect, so you cannot make another request under
            it. The one you already made stays here until it is answered.
          </p>
        </Alert>
      )}
    </>
  );
}

function Reference({ uuid }: { uuid: string }) {
  const [copied, setCopied] = React.useState(false);
  async function copy() {
    try {
      await copyText(uuid);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard here - the reference is still on screen to select.
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <KeyRound className="text-accent-icon size-4 flex-none" aria-hidden="true" />
      <Mono className="min-w-0 flex-1 font-semibold wrap-anywhere text-text">{uuid}</Mono>
      <Button variant="secondary" size="sm" onClick={() => void copy()}>
        <Copy aria-hidden="true" />
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}

/** Fetched once she opens the tab: the whole of it - the response, the files, the
 *  trail - is more than a list should haul. */
function RaisedRequest({ uuid }: { uuid: string }) {
  const request = useMyRequest(uuid);
  if (request.isLoading) return <Skeleton className="h-56 rounded-2xl" />;
  if (!request.data) {
    return (
      <LoadFailed
        what="that request"
        error={request.error}
        retry={() => request.refetch()}
      />
    );
  }
  return (
    <div className="chosen">
      <RequestDetail request={request.data} />
    </div>
  );
}
