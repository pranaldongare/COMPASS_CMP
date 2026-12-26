/**
 * A nomination that names her - the other side of `NominationCard`, in the same list
 * and the same columns.
 *
 * A data principal can also be somebody else's nominee, and until this existed her
 * account said nothing about it: the acceptance link came by message, she accepted,
 * and then nothing showed who she could act for, or how. The way onward is the same
 * nominee page everyone uses, with the reference filled in: making a request still
 * needs a code to the contact the principal recorded, and being signed in is not that
 * proof.
 */
"use client";

import { ArrowRight, UserRound } from "lucide-react";
import Link from "next/link";

import {
  CountFact,
  RecordCard,
  StateFact,
  When,
  WhenFact,
} from "@/components/data-display/record-card";
import { COLUMNS } from "@/features/rights/components/nomination-card";
import {
  NominationStatusBadge,
  statusWord,
} from "@/features/rights/components/nomination-status";
import { RightsChips, rightsCount } from "@/features/rights/components/rights-tiles";
import { type Entry, lastStep, SIDE } from "@/features/rights/nominations";
import { initials } from "@/lib/format";

export const actHref = (nominationUuid: string) =>
  `/rights/nominee?nomination=${encodeURIComponent(nominationUuid)}`;

export function NomineeOfCard({
  entry,
  href,
}: {
  entry: Extract<Entry, { side: "theirs" }>;
  href: string;
}) {
  const { n } = entry;
  const last = lastStep(entry);
  return (
    <RecordCard
      {...COLUMNS}
      icon={UserRound}
      mark={initials(n.principal_name)}
      title={n.principal_name}
      href={href}
      openLabel="Open nomination"
      code={SIDE.theirs}
      end={
        n.status === "active" && (
          <Link
            href={actHref(n.nomination_uuid)}
            className="row-btn"
            aria-label={`Act for ${n.principal_name}`}
          >
            Act for them
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        )
      }
      details={[
        ["Recorded you as", n.contact],
        ["Status", statusWord(entry)],
        ["Named you", <When key="n" at={n.created_at} />],
        ["You accepted", <When key="a" at={n.accepted_at} />],
        ...(n.status === "pending"
          ? [["Link expires", <When key="x" at={n.accept_expires_at} />] as const]
          : []),
        ["You acted", <When key="i" at={n.invoked_at} />],
        ["Your request", n.invoked_reference],
        ["Answered", <When key="r" at={n.invoked_responded_at} />],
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
