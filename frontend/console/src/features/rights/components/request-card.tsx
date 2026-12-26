/**
 * One rights request in the register (2026-12-24, asked for by the user in place
 * of the table's row; one line that opens in place since 2026-12-25).
 *
 * It is read from left to right as the office asks: who, what they want, how far
 * it has gone, when it came, and how long is left. The last is the register's
 * reason to exist, so it is the one thing drawn: a ring that empties as the
 * clock runs, filled when it has run out.
 */
"use client";

import {
  Check,
  Eraser,
  FileSearch,
  MessageSquare,
  MessageSquareWarning,
  PencilLine,
  type LucideIcon,
} from "lucide-react";

import { Fact, RecordCard, StateFact, When } from "@/components/data-display/record-card";
import { REQUEST_TYPE_COPY, RequestStatusBadge } from "@/features/rights/components/copy";
import { ClaimButton } from "@/features/rights/components/office-card";
import { formatDate, formatDateTime } from "@/lib/format";
import type {
  RightsRequestChannel,
  RightsRequestRow,
  RightsRequestType,
  RightsVerificationStatus,
} from "@/types";

const KIND_ICON: Record<RightsRequestType, LucideIcon> = {
  access: FileSearch,
  correction: PencilLine,
  erasure: Eraser,
  grievance: MessageSquareWarning,
};

const CHANNEL: Record<RightsRequestChannel, string> = {
  portal: "Portal",
  public_form: "Notice link",
  staff_logged: "Logged by staff",
  nominee: "Nominee",
};

const CHECKED: Record<RightsVerificationStatus, string> = {
  pending: "Not checked yet",
  verified: "Checked",
  failed: "Could not be checked",
};

export function RequestCard({ request: r }: { request: RightsRequestRow }) {
  const name = r.subject_name ?? r.submitted_name;
  const kind = REQUEST_TYPE_COPY[r.request_type];
  const [day, time] = formatDateTime(r.received_at).split(", ");
  const section = `Section ${kind.section.replace("s.", "")}`;
  return (
    <RecordCard
      person={name}
      title={name ?? "Unmatched contact"}
      href={`/requests/${r.request_uuid}`}
      openLabel="Open request"
      late={r.clock.overdue}
      flags={
        <>
          {r.threads_unread > 0 && (
            <span className="flag is-late">
              <MessageSquare aria-hidden="true" /> {r.threads_unread} new
            </span>
          )}
          {r.verification_status === "pending" && r.status !== "closed" && (
            <span className="flag is-near">Unverified</span>
          )}
          {r.about_dpo && <span className="flag">About the office</span>}
          {r.office === null && (
            <>
              <span className="flag">Shared intake</span>
              <ClaimButton request={r} />
            </>
          )}
          {r.consent_uuid && <span className="flag">One consent</span>}
        </>
      }
      code={r.reference}
      codeWidth={7}
      line={r.submitted_contact}
      lineWidth={[15, 16]}
      lineLeast={14.9}
      cols={[[11.3, 15.5], 8.4, [5.25, 14.2]]}
      yields={[2]}
      end={<Deadline request={r} />}
      endWidth={13}
      details={[
        ["Contact", r.submitted_contact],
        ["Right", `${kind.label}, ${section.toLowerCase()}`],
        ["Came through", CHANNEL[r.channel]],
        ["Identity", CHECKED[r.verification_status]],
        ["Received", <When key="r" at={r.received_at} />],
        ["Acknowledged", <When key="a" at={r.acknowledged_at} />],
        ["Due", <When key="d" at={r.due_at} />],
        ["Closed", <When key="c" at={r.closed_at} />],
        [
          "Data holders asked",
          r.holder_count === 0
            ? "None yet"
            : `${r.holder_count}, ${r.tickets_outstanding} still to answer`,
        ],
        ["About one consent", r.consent_uuid && (r.consent_project ?? "Yes")],
        ["Linked request", r.linked_reference],
      ]}
    >
      <Fact icon={KIND_ICON[r.request_type]} label={section} both="wide">
        {kind.label}
      </Fact>
      <StateFact>
        <RequestStatusBadge status={r.status} outcome={r.outcome} />
      </StateFact>
      <Fact label={`${time} · ${CHANNEL[r.channel]}`} both="wide">
        <span className="sr-only">Received </span>
        {day}
      </Fact>
    </RecordCard>
  );
}

function Deadline({ request: r }: { request: RightsRequestRow }) {
  const closed = r.status === "closed";
  const days = Math.abs(r.clock.days_remaining);
  const word = days === 1 ? "day" : "days";
  const level = closed
    ? "closed"
    : r.clock.overdue
      ? "late"
      : r.clock.at_risk
        ? "near"
        : "clear";
  return (
    <div className="rec-clock" data-level={level}>
      <span aria-hidden="true" className="rec-ring">
        <svg viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="17" />
          <circle
            cx="20"
            cy="20"
            r="17"
            pathLength={100}
            strokeDasharray={`${closed ? 100 : Math.round((1 - r.clock.progress) * 100)} 100`}
          />
        </svg>
        {closed ? <Check /> : <b>{days}</b>}
      </span>
      <div className="rec-fact" data-both="true">
        <p className="rec-main">
          {closed ? (
            "Closed"
          ) : (
            <>
              <span className="sr-only">{days} </span>
              {word} {r.clock.overdue ? "late" : "left"}
            </>
          )}
        </p>
        <p className="rec-line">
          {closed && r.closed_at ? formatDate(r.closed_at) : `Due ${formatDate(r.due_at)}`}
        </p>
      </div>
    </div>
  );
}
