import type { MyConsent } from "@/types";

/**
 * Where a consent stands. Anything still granted can still be withdrawn -
 * including what remains after she withdrew one purpose of several:
 * `is_withdrawal` records that act; it does not mean nothing is left.
 */
export function stateOf(c: MyConsent): "withdrawn" | "declined" | "partial" | "consented" {
  if (c.granted_count === 0) return c.is_withdrawal ? "withdrawn" : "declined";
  return c.granted_count < c.purpose_count ? "partial" : "consented";
}

/** What she did on the record's date. */
export function actOf(c: MyConsent): string {
  if (c.granted_count === 0) return c.is_withdrawal ? "Withdrawn" : "Declined";
  return c.is_withdrawal ? "Changed" : "Given";
}

export const canWithdraw = (c: MyConsent) => c.granted_count > 0;

/** "5 times", for how often her data was shared. */
export const times = (n: number) => `${n} ${n === 1 ? "time" : "times"}`;
