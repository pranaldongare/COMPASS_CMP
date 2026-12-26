/**
 * The words the rights screens share, and the badges that go with them.
 *
 * One place, because the same right is named on the public form, the data
 * principal's page, the DPO's register and the acknowledgement she receives,
 * and four spellings of "erasure" is how somebody ends up unsure whether they
 * asked for the right thing.
 */
"use client";

import { Badge } from "@/components/ui/primitives";
import type {
  RightsRequestOutcome,
  RightsRequestStatus,
  RightsRequestType,
  RightsTicketStatus,
} from "@/types";

export const REQUEST_TYPE_COPY: Record<
  RightsRequestType,
  { label: string; section: string; blurb: string }
> = {
  access: {
    label: "Access",
    section: "s.11",
    blurb:
      "A summary of the personal data we hold about you, what we do with it, and who it has been shared with.",
  },
  correction: {
    label: "Correction",
    section: "s.12",
    blurb: "Correct inaccurate personal data, or complete data that is incomplete.",
  },
  erasure: {
    label: "Erasure",
    section: "s.12(3)",
    blurb:
      "Erase personal data that is no longer needed. Consent records are kept as evidence of what was agreed; withdrawing consent is a separate, quicker step you can take yourself.",
  },
  grievance: {
    // The plain word first, the Act's term beside it (s.13 says grievance).
    label: "Complaint (grievance)",
    section: "s.13",
    blurb:
      "Complain about how a request, or your data, was handled - late, incomplete, or wrong. Disagreement with an outcome counts.",
  },
};

export const STATUS_COPY: Record<RightsRequestStatus, { label: string; tone: BadgeTone }> =
  {
    received: { label: "Received", tone: "accent" },
    in_progress: { label: "In progress", tone: "info" },
    awaiting_holders: { label: "Awaiting holders", tone: "warning" },
    collating: { label: "Collating", tone: "info" },
    closed: { label: "Closed", tone: "neutral" },
  };

export const OUTCOME_COPY: Record<
  RightsRequestOutcome,
  { label: string; tone: BadgeTone }
> = {
  complete: { label: "Complete", tone: "success" },
  partial: { label: "Partial", tone: "warning" },
  no_records: { label: "No records held", tone: "success" },
  refused: { label: "Refused", tone: "danger" },
  not_verified: { label: "Not verified", tone: "danger" },
  reclassified_withdrawal: { label: "Handled as withdrawal", tone: "neutral" },
  upheld: { label: "Upheld", tone: "success" },
  not_upheld: { label: "Not upheld", tone: "neutral" },
};

export const TICKET_COPY: Record<RightsTicketStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: "No ticket yet", tone: "neutral" },
  issued: { label: "Issued", tone: "info" },
  escalated: { label: "Escalated", tone: "warning" },
  returned: { label: "Returned", tone: "success" },
  unreturned: { label: "Never returned", tone: "danger" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};

/**
 * How a ticket's date reads, as a person feels it: "due in 3 days", "due
 * today", "overdue by 2 days". Colour follows the words - not the other way
 * round - so the urgency survives a greyscale print.
 */
export function dueCopy(
  dueAt: string | null,
  open: boolean,
): { text: string; tone: "neutral" | "warning" | "danger"; days: number } | null {
  if (!dueAt) return null;
  const due = new Date(dueAt);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const dueDay = new Date(due);
  dueDay.setHours(0, 0, 0, 0);
  const days = Math.round((dueDay.getTime() - start.getTime()) / 86_400_000);
  if (!open) return { text: "was due", tone: "neutral", days };
  if (days < 0)
    return {
      text: `overdue by ${-days} day${-days === 1 ? "" : "s"}`,
      tone: "danger",
      days,
    };
  if (days === 0) return { text: "due today", tone: "danger", days };
  if (days <= 3)
    return { text: `due in ${days} day${days === 1 ? "" : "s"}`, tone: "warning", days };
  return { text: `due in ${days} days`, tone: "neutral", days };
}

type BadgeTone = "neutral" | "accent" | "info" | "success" | "warning" | "danger";

export function RequestTypeBadge({ type }: { type: RightsRequestType }) {
  const copy = REQUEST_TYPE_COPY[type];
  return (
    <Badge tone="neutral" dot={false}>
      {copy.label} · {copy.section}
    </Badge>
  );
}

/**
 * The same statuses in the words of the person whose request it is. Staff keep
 * the working terms - holders, collating - and the portal says what is
 * happening (UX review 2026-10-05).
 */
const SELF_STATUS: Partial<Record<RightsRequestStatus, string>> = {
  awaiting_holders: "Waiting for responses",
  collating: "Preparing your response",
};

export function RequestStatusBadge({
  status,
  outcome,
  voice = "staff",
}: {
  status: RightsRequestStatus;
  outcome: RightsRequestOutcome | null;
  /** `self` on the portal, read by the person whose request it is. */
  voice?: "staff" | "self";
}) {
  // A closed request reads as its outcome, not as "closed": the outcome is the
  // answer she was given, and "closed" says nothing about it.
  if (status === "closed" && outcome) {
    const copy = OUTCOME_COPY[outcome];
    return <Badge tone={copy.tone}>{copy.label}</Badge>;
  }
  const copy = STATUS_COPY[status];
  const label = (voice === "self" && SELF_STATUS[status]) || copy.label;
  return <Badge tone={copy.tone}>{label}</Badge>;
}

export function TicketBadge({ status }: { status: RightsTicketStatus }) {
  const copy = TICKET_COPY[status];
  return (
    <Badge tone={copy.tone} dot={false}>
      {copy.label}
    </Badge>
  );
}
