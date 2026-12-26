/**
 * Her consents, as the staff console lists its own: search and filters over a card
 * to each. A card opens in place on what she agreed to; its name opens the record;
 * and withdrawing is on the line itself - making it harder to find than consent was
 * is exactly what s.6(4) forbids.
 */
"use client";

import { Check, CircleDot, FileText, Share2, ShieldOff, X } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { FilterBar } from "@/components/data-display/filter-bar";
import {
  FilterDate,
  FilterSelect,
  SearchBox,
  withinDays,
} from "@/components/data-display/filters";
import {
  CountFact,
  RecordCard,
  RecordWait,
  StateFact,
  When,
  WhenFact,
} from "@/components/data-display/record-card";
import { RecordList } from "@/components/data-display/record-list";
import { useAddress, useFilters } from "@/components/data-display/url-state";
import { EmptyConsent } from "@/components/ui/graphics";
import { Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { StatusBadge, statusLabel } from "@/components/ui/status";
import { LoadFailed } from "@/components/data-display/load-failed";
import { WithdrawDialog } from "@/features/my-consents/components/withdraw-dialog";
import {
  useMyConsentGrants,
  useMyConsents,
  useMyDisclosures,
} from "@/features/my-consents/queries";
import { actOf, canWithdraw, stateOf, times } from "@/features/my-consents/state";
import { humanise, initials } from "@/lib/format";
import type { MyConsent } from "@/types";

const FILTERS = ["q", "status", "from", "to"] as const;

const STATUSES = (["consented", "partial", "withdrawn", "declined"] as const).map(
  (value) => ({ value, label: statusLabel("consent", value) }),
);

export function ConsentList() {
  const consents = useMyConsents();
  const disclosures = useMyDisclosures();
  const { values, set, clear, any } = useFilters(FILTERS);
  const address = useAddress("/my-consents");
  const [withdrawing, setWithdrawing] = React.useState<MyConsent | null>(null);

  if (consents.isLoading) return <RecordWait rows={4} />;
  if (consents.error && !consents.data) {
    return (
      <LoadFailed
        what="your consents"
        error={consents.error}
        retry={() => consents.refetch()}
      />
    );
  }

  const all = consents.data ?? [];
  const word = values.q.trim().toLowerCase();
  const shown = all.filter(
    (c) =>
      `${c.project_name} ${c.notice_code}`.toLowerCase().includes(word) &&
      (!values.status || stateOf(c) === values.status) &&
      withinDays(c.affirmative_action_at, values.from, values.to),
  );
  const shares = (c: MyConsent) =>
    disclosures.data?.filter((d) => d.project_uuid === c.project_uuid).length;

  return (
    <>
      <FilterBar
        actions={
          <Button asChild variant="secondary">
            <Link href="/my-consents?view=sharing">
              <Share2 aria-hidden="true" />
              Data sharing
            </Link>
          </Button>
        }
      >
        <SearchBox
          label="Search your consents"
          placeholder="Project or notice"
          value={values.q}
          onSubmit={(term) => set("q", term)}
        />
        <FilterSelect
          icon={CircleDot}
          label="Status"
          value={values.status}
          onChange={(v) => set("status", v)}
          options={STATUSES}
          allLabel="All statuses"
        />
        <FilterDate
          label="From"
          value={values.from}
          max={values.to || undefined}
          onChange={(v) => set("from", v)}
        />
        <FilterDate
          label="To"
          value={values.to}
          min={values.from || undefined}
          onChange={(v) => set("to", v)}
        />
        {any && (
          <div>
            <Button variant="ghost" size="sm" onClick={clear}>
              Clear filters
            </Button>
          </div>
        )}
      </FilterBar>

      {shown.length === 0 ? (
        <Card>
          <EmptyState
            illustration={<EmptyConsent />}
            title={any ? "No consents match" : "No consent records"}
            description={
              any
                ? "Try another word, or clear the filters."
                : "When you agree to a notice, it will appear here."
            }
          />
        </Card>
      ) : (
        <RecordList
          items={shown}
          label="Your consents"
          keyOf={(c) => c.consent_uuid}
          row={(c) => {
            const shared = shares(c);
            const act = actOf(c);
            return (
              <RecordCard
                icon={FileText}
                mark={initials(c.project_name)}
                title={c.project_name}
                nameWidth={16.5}
                href={address({ consent: c.consent_uuid })}
                openLabel="Open consent"
                code={c.notice_code}
                codeWidth={14}
                cols={[6.75, 7, [10.25, 14]]}
                end={
                  canWithdraw(c) && (
                    <button
                      type="button"
                      className="row-btn"
                      aria-label={`Withdraw ${c.project_name}`}
                      onClick={() => setWithdrawing(c)}
                    >
                      <ShieldOff className="size-3.5" aria-hidden="true" />
                      Withdraw
                    </button>
                  )
                }
                endWidth={6.5}
                details={[
                  ["Project", c.project_name],
                  ["Notice", `${c.notice_code} v${c.version}`],
                  ["Language", humanise(c.language_code)],
                  ["Status", statusLabel("consent", stateOf(c))],
                  ["Purposes allowed", c.granted_count],
                  ["Purposes not allowed", c.purpose_count - c.granted_count],
                  [act, <When key="at" at={c.affirmative_action_at} />],
                  [
                    "Data shared",
                    shared === undefined ? (
                      "—"
                    ) : shared === 0 ? (
                      "Never"
                    ) : (
                      <Link
                        key="shared"
                        href={`/my-consents?view=sharing&project=${c.project_uuid}`}
                      >
                        {times(shared)}
                      </Link>
                    ),
                  ],
                ]}
                note={<Purposes consentUuid={c.consent_uuid} />}
              >
                <CountFact value={c.granted_count} total={c.purpose_count} one="purpose" />
                <StateFact>
                  <StatusBadge kind="consent" value={stateOf(c)} />
                </StateFact>
                <WhenFact at={c.affirmative_action_at} label={act} />
              </RecordCard>
            );
          }}
        />
      )}

      {withdrawing && (
        <WithdrawDialog consent={withdrawing} onClose={() => setWithdrawing(null)} />
      )}
    </>
  );
}

/** What she was asked for, by name, and what she said to each. Asked for only when
 *  the card is opened. */
function Purposes({ consentUuid }: { consentUuid: string }) {
  const grants = useMyConsentGrants(consentUuid);
  if (grants.isLoading) return <Skeleton className="h-6 w-72" />;
  if (!grants.data) {
    return (
      <LoadFailed
        what="your purposes"
        error={grants.error}
        retry={() => grants.refetch()}
      />
    );
  }
  return (
    <ul aria-label="Purposes" className="rec-chips flex-wrap">
      {grants.data.map((g) => (
        <li key={g.purpose_uuid} className="rec-chip" data-no={!g.granted || undefined}>
          {g.granted ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
          <span className="sr-only">{g.granted ? "Allowed: " : "Not allowed: "}</span>
          {g.name}
        </li>
      ))}
    </ul>
  );
}
