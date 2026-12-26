/** What an update is about: its picture, its name, the kind it is counted as, and the
 *  page of hers it leads to. */
import {
  Bell,
  FileText,
  KeyRound,
  type LucideIcon,
  Scale,
  Share2,
  ShieldAlert,
  UserRound,
  UserRoundCheck,
} from "lucide-react";

import { noticeHref } from "@/features/breach-notices/notices";
import { humanise } from "@/lib/format";
import type { AuditEntry } from "@/types";

interface Subject {
  value: string;
  label: string;
  icon: LucideIcon;
  holds: RegExp;
}

/** The first that holds is the one: a breach notice is about the breach. */
export const SUBJECTS: Subject[] = [
  {
    value: "breaches",
    label: "Breach notices",
    icon: ShieldAlert,
    holds: /breach|incident/,
  },
  { value: "nominations", label: "Nominations", icon: UserRoundCheck, holds: /nominat/ },
  { value: "requests", label: "Requests", icon: Scale, holds: /right|request|ticket/ },
  {
    value: "consents",
    label: "Consents and notices",
    icon: FileText,
    holds: /consent|withdraw|notice/,
  },
  { value: "sharing", label: "Data sharing", icon: Share2, holds: /export|disclos/ },
  { value: "sign-in", label: "Sign-in", icon: KeyRound, holds: /auth|login|session|sign/ },
  {
    value: "account",
    label: "Account",
    icon: UserRound,
    holds: /user|account|contact|profile|subject/,
  },
];

export function subjectOf(event: string): Subject | undefined {
  return SUBJECTS.find((s) => s.holds.test(event));
}

export function updateIcon(event: string): LucideIcon {
  return subjectOf(event)?.icon ?? Bell;
}

export type UpdateKind = "consents" | "requests" | "other";

/** The same reading as the picture, in three. */
export function updateKind(event: string): UpdateKind {
  const about = subjectOf(event)?.value;
  return about === "consents" || about === "requests" ? about : "other";
}

/** Events whose own name is the office's word for it, in hers. */
const NAMES: Record<string, string> = {
  "subject.registered": "Account created",
  "user.adult_confirmed": "Age confirmed",
  "user.deactivated": "Account deactivated",
  "user.person_type_changed": "Person type changed",
  "user.reactivated": "Account reactivated",
  "export.generated": "Data exported",
  "incident_report.reporter_erased": "Report details erased",
  "rights.request_received": "Request received",
  "rights.acknowledged": "Request acknowledged",
  "rights.verification_code_sent": "Verification code sent",
  "rights.verified": "Identity confirmed",
  "rights.verification_failed": "Identity not confirmed",
  "rights.status_changed": "Request moved on",
  "rights.responded": "Request answered",
  "rights.response_downloaded": "Response downloaded",
  "rights.grievance_decided": "Grievance decided",
  "rights.closed": "Request closed",
};

export function updateName(event: string): string {
  return NAMES[event] ?? humanise(event.replace(/\./g, " "));
}

/** Her own page about it. The address an entry arrives with is the list's, and for a
 *  nomination the list they were once kept in; the one it is about has a page. */
export function updateHref(
  entry: Pick<AuditEntry, "entity_type" | "entity_uuid" | "entity_href" | "detail">,
): string | null {
  if (entry.entity_type === "nomination" && entry.entity_uuid) {
    return `/my-nominations?nomination=${entry.entity_uuid}`;
  }
  const { reference, version } = entry.detail ?? {};
  if (
    entry.entity_type === "breach_notice" &&
    typeof reference === "string" &&
    typeof version === "number"
  ) {
    return noticeHref({ reference, version });
  }
  return entry.entity_href;
}
