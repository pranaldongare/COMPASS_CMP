/**
 * One rights request in the register, as a card (2026-12-24, asked for by the
 * user in place of the table's row).
 *
 * It is read from left to right as the office asks: who, what they want, how far
 * it has gone, when it came, and how long is left. The last is the register's
 * reason to exist, so it is the one thing drawn: a ring that empties as the
 * clock runs, filled when it has run out.
 *
 * The whole card opens the request. The link is the person's name; it is
 * stretched over the card in CSS, and a button on the card stands above it.
 */
"use client";

import {
  Check,
  ChevronRight,
  Eraser,
  FileSearch,
  MessageSquare,
  MessageSquareWarning,
  PencilLine,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { Avatar } from "@/components/ui/primitives";
import { REQUEST_TYPE_COPY, RequestStatusBadge } from "@/features/rights/components/copy";
import { ClaimButton } from "@/features/rights/components/office-card";
import { formatDate, formatDateTime } from "@/lib/format";
import type { RightsRequestChannel, RightsRequestRow, RightsRequestType } from "@/types";
import { RIGHTS_REQUEST_STATUSES } from "@/types";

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

export function RequestCard({ request: r }: { request: RightsRequestRow }) {
  const name = r.subject_name ?? r.submitted_name;
  const kind = REQUEST_TYPE_COPY[r.request_type];
  const KindIcon = KIND_ICON[r.request_type];
  const [day, time] = formatDateTime(r.received_at).split(", ");
  const step = RIGHTS_REQUEST_STATUSES.indexOf(r.status);

  return (
    <article className="rec" data-late={r.clock.overdue || undefined}>
      <Avatar name={name ?? "?"} />
      <div className="rec-who">
        <div className="rec-lead">
          <Link href={`/requests/${r.request_uuid}`} className="rec-link">
            {name ?? "Unmatched contact"}
          </Link>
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
          {r.consent_uuid && (
            <span className="flag" title={r.consent_project ?? undefined}>
              One consent{r.consent_project ? ` · ${r.consent_project}` : ""}
            </span>
          )}
        </div>
        <p className="rec-line" title={`${r.reference} · ${r.submitted_contact}`}>
          <span className="rec-ref">{r.reference}</span>
          {r.submitted_contact}
        </p>
      </div>

      <div className="rec-facts">
        <div className="rec-kind">
          <span aria-hidden="true" className="rec-icon">
            <KindIcon />
          </span>
          <div className="min-w-0">
            <p className="rec-main">{kind.label}</p>
            <p className="rec-line">Section {kind.section.replace("s.", "")}</p>
          </div>
        </div>
        <div className="rec-state">
          <div className="state">
            <RequestStatusBadge status={r.status} outcome={r.outcome} />
          </div>
          {/* The badge says the step; these show how far along it is. */}
          <span aria-hidden="true" className="rec-steps">
            {RIGHTS_REQUEST_STATUSES.map((s, i) => (
              <span key={s} data-done={i <= step || undefined} />
            ))}
          </span>
        </div>
        <div className="rec-came">
          <p className="rec-main">
            <span className="sr-only">Received </span>
            {day}
          </p>
          <p className="rec-line">
            {time} · {CHANNEL[r.channel]}
          </p>
        </div>
      </div>

      <Deadline request={r} />
      <ChevronRight aria-hidden="true" className="rec-go" />
    </article>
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
      <div>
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
