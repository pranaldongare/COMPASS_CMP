/** What an update is about: its picture, and the kind it is counted as. */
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

export function updateIcon(event: string): LucideIcon {
  if (/breach|incident/.test(event)) return ShieldAlert;
  if (/nominat/.test(event)) return UserRoundCheck;
  if (/right|request|ticket/.test(event)) return Scale;
  if (/consent|withdraw|notice/.test(event)) return FileText;
  if (/export|disclos/.test(event)) return Share2;
  if (/auth|login|session|sign/.test(event)) return KeyRound;
  if (/user|account|contact|profile/.test(event)) return UserRound;
  return Bell;
}

export type UpdateKind = "consents" | "requests" | "other";

/** The same reading as the picture, in three. */
export function updateKind(event: string): UpdateKind {
  const icon = updateIcon(event);
  return icon === FileText ? "consents" : icon === Scale ? "requests" : "other";
}
