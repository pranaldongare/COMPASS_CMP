import { Badge } from "@/components/ui/primitives";
import type { Entry } from "@/features/rights/nominations";
import type { NominationStatus } from "@/types";

/** Four states, four words. While it waits, whom it waits for depends on the side. */
export const NOMINATION_STATUS: Record<
  NominationStatus,
  { label: string; tone: "success" | "warning" | "neutral" }
> = {
  active: { label: "In place", tone: "success" },
  pending: { label: "Waiting", tone: "warning" },
  declined: { label: "Declined", tone: "neutral" },
  revoked: { label: "Revoked", tone: "neutral" },
};

export function statusWord({ side, n }: Pick<Entry, "side" | "n">): string {
  if (n.status !== "pending") return NOMINATION_STATUS[n.status].label;
  return side === "mine" ? "Waiting for them" : "Waiting for you";
}

export function NominationStatusBadge({ entry }: { entry: Entry }) {
  return (
    <Badge tone={NOMINATION_STATUS[entry.n.status].tone} dot>
      {statusWord(entry)}
    </Badge>
  );
}
