/**
 * The trail's words as people write them (2026-12-24). An event's name comes
 * from the server as code - `auth.otp.requested` - so its abbreviations arrive
 * in small letters.
 */
import { humanise } from "@/lib/format";

const ABBREVIATIONS = /\b(otp|mfa|sms|pdf|csv|zip|sha|id|ids|dpo|dco|rco|hr|r&d|api)\b/gi;

/** "Otp requested" is "OTP requested". */
export function spelled(text: string): string {
  return text.replace(ABBREVIATIONS, (word) =>
    word.toLowerCase() === "ids" ? "IDs" : word.toUpperCase(),
  );
}

/** `auth.otp.requested` is "Auth OTP requested". */
export function eventWords(type: string): string {
  return spelled(humanise(type.replace(/\./g, " ")));
}
