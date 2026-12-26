/**
 * One nomination of hers in the list: whom she named, which of her rights they may
 * use, and whether they have accepted - a nomination they have never heard of cannot
 * safely be acted on. Revoking is on the line; it is her decision and it stays hers.
 */
"use client";

import { UserRoundCheck, UserRoundX } from "lucide-react";

import {
  CountFact,
  RecordCard,
  StateFact,
  When,
  WhenFact,
} from "@/components/data-display/record-card";
import {
  NominationStatusBadge,
  statusWord,
} from "@/features/rights/components/nomination-status";
import { RightsChips, rightsCount } from "@/features/rights/components/rights-tiles";
import { type Entry, isLive, lastStep, SIDE } from "@/features/rights/nominations";
import { initials } from "@/lib/format";

/** One set of columns for both kinds, so they line up in the one list. */
export const COLUMNS = {
  nameWidth: 14,
  codeWidth: 9,
  cols: [6.5, 9, [10.25, 14]] as [number, number, [number, number]],
  endWidth: 7.25,
};

export function NominationCard({
  entry,
  href,
  onRevoke,
}: {
  entry: Extract<Entry, { side: "mine" }>;
  href: string;
  onRevoke: () => void;
}) {
  const { n } = entry;
  const last = lastStep(entry);
  return (
    <RecordCard
      {...COLUMNS}
      icon={UserRoundCheck}
      mark={initials(n.nominee_name)}
      title={n.nominee_name}
      href={href}
      openLabel="Open nomination"
      code={SIDE.mine}
      end={
        isLive(n) && (
          <button
            type="button"
            className="row-btn"
            aria-label={`Revoke ${n.nominee_name}`}
            onClick={onRevoke}
          >
            <UserRoundX className="size-3.5" aria-hidden="true" />
            Revoke
          </button>
        )
      }
      details={[
        ["Mobile", n.nominee_mobile],
        ["Email", n.nominee_email],
        ["Status", statusWord(entry)],
        ["Named", <When key="n" at={n.created_at} />],
        ["Accepted", <When key="a" at={n.accepted_at} />],
        ...(n.status === "pending"
          ? [["Link expires", <When key="x" at={n.accept_expires_at} />] as const]
          : []),
        ...(n.declined_at
          ? [["Declined", <When key="e" at={n.declined_at} />] as const]
          : []),
        ...(n.revoked_at ? [["Revoked", <When key="r" at={n.revoked_at} />] as const] : []),
        ["Acted for you", <When key="i" at={n.invoked_at} />],
        ["Their request", n.invoked_reference],
      ]}
      note={<RightsChips rights={n.rights} />}
    >
      <CountFact value={n.rights.length} total={rightsCount(n.rights)} one="right" />
      <StateFact>
        <NominationStatusBadge entry={entry} />
      </StateFact>
      <WhenFact at={last.at} label={last.label} />
    </RecordCard>
  );
}
