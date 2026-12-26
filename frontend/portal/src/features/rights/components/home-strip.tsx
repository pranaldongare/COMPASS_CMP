/**
 * What is waiting for her, above her consents: a response ready to download, a
 * nominee who acted, a nomination waiting for her answer. None of them should need
 * a visit to another page to be noticed. Each line links to what it concerns, and
 * nothing is shown when nothing is true. A request that only takes its time is on
 * Home and on My requests, not here (2026-12-25).
 */
"use client";

import { ChevronRight, Download, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import {
  useMyNominations,
  useMyRequests,
  useNominationsNamingMe,
} from "@/features/rights/queries";
import { formatDate } from "@/lib/format";

interface Line {
  key: string;
  icon: React.ReactNode;
  text: string;
  href: string;
}

export function HomeStrip() {
  const requests = useMyRequests();
  const nominations = useMyNominations();
  const naming = useNominationsNamingMe();
  const lines: Line[] = [];

  const ready = (requests.data ?? []).filter((r) => r.download_available);
  if (ready.length === 1) {
    const r = ready[0]!;
    lines.push({
      key: `dl-${r.request_uuid}`,
      icon: <Download />,
      text: `Our response to ${r.reference} is ready to download${r.download_expires_at ? ` until ${formatDate(r.download_expires_at)}` : ""}.`,
      href: `/my-requests?request=${r.request_uuid}`,
    });
  } else if (ready.length > 1) {
    const soonest = ready
      .map((r) => r.download_expires_at)
      .filter((d): d is string => Boolean(d))
      .sort()[0];
    lines.push({
      key: "dl-many",
      icon: <Download />,
      text: `${ready.length} responses are ready to download${soonest ? `; the first window closes ${formatDate(soonest)}` : ""}.`,
      href: "/my-requests?view=ready",
    });
  }
  // A nominee who acted is one line however often (2026-10-10): one per
  // action buried her consents under a column of near-identical sentences.
  const acted = (nominations.data ?? [])
    .filter((n) => n.invoked_at)
    .sort((a, b) => (b.invoked_at ?? "").localeCompare(a.invoked_at ?? ""));
  if (acted.length === 1) {
    const n = acted[0]!;
    lines.push({
      key: `inv-${n.nomination_uuid}`,
      icon: <UserRoundCheck />,
      text: `${n.nominee_name} acted for you on ${formatDate(n.invoked_at)}, reporting ${n.invoked_event === "death" ? "that you have died" : "that you cannot act"}${n.invoked_reference ? ` (${n.invoked_reference})` : ""}.`,
      href: "/my-nominations",
    });
  } else if (acted.length > 1) {
    const latest = acted[0]!;
    lines.push({
      key: "inv-many",
      icon: <UserRoundCheck />,
      text: `Your nominees acted for you ${acted.length} times; the latest was ${latest.nominee_name} on ${formatDate(latest.invoked_at)}.`,
      href: "/my-nominations",
    });
  }
  for (const n of naming.data ?? []) {
    if (n.status === "pending") {
      lines.push({
        key: `naming-${n.nomination_uuid}`,
        icon: <UserRoundCheck />,
        text: `${n.principal_name} has named you to act for them; accept or decline from the link sent to ${n.contact}.`,
        href: "/my-nominations",
      });
    }
  }

  if (lines.length === 0) return null;
  return <Strip lines={lines} />;
}

/** At most three lines until she asks for the rest: the strip is a summary
 *  above her consents, not a page of its own. */
const SHOWN = 3;

function Strip({ lines }: { lines: Line[] }) {
  const [all, setAll] = React.useState(false);
  const shown = all ? lines : lines.slice(0, SHOWN);
  return (
    <div className="mb-4">
      <ul className="grid gap-2" data-testid="home-strip">
        {shown.map((l) => (
          <li key={l.key}>
            <Link href={l.href} className="note-line">
              <span aria-hidden="true" className="fact-disc">
                {l.icon}
              </span>
              <span className="min-w-0 flex-1">{l.text}</span>
              <ChevronRight aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      {lines.length > SHOWN && (
        <button type="button" onClick={() => setAll(!all)} className="note-all">
          {all ? "Show fewer" : `Show all ${lines.length}`}
        </button>
      )}
    </div>
  );
}
