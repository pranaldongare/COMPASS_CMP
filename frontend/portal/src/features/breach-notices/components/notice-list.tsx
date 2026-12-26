/**
 * What she was told about breaches, in the look of her other lists: search and dates
 * over a card to each notice. The line says what happened and what it may mean for her;
 * pressed, it opens in place on all five things the notice says; its name opens it.
 */
"use client";

import { ShieldAlert } from "lucide-react";

import { FilterBar } from "@/components/data-display/filter-bar";
import { FilterDate, SearchBox, withinDays } from "@/components/data-display/filters";
import { LinkedText } from "@/components/data-display/linked-text";
import { LoadFailed } from "@/components/data-display/load-failed";
import {
  type Detail,
  RecordCard,
  RecordWait,
  When,
  WhenFact,
} from "@/components/data-display/record-card";
import { RecordList } from "@/components/data-display/record-list";
import { useAddress, useFilters } from "@/components/data-display/url-state";
import { EmptyQueue } from "@/components/ui/graphics";
import { Button, Card, EmptyState } from "@/components/ui/primitives";
import { NOTICE_SECTIONS, useMyBreachNotices } from "@/features/breach-notices";
import { aboutSame, noticeKey, versionName } from "@/features/breach-notices/notices";
import type { MyBreachNotice } from "@/types";

const FILTERS = ["q", "from", "to"] as const;

/** All a notice says is hers to search. */
const wordsOf = (n: MyBreachNotice) =>
  [n.reference, versionName(n), ...NOTICE_SECTIONS.map((s) => n[s.key])]
    .join(" ")
    .toLowerCase();

export function NoticeList() {
  const notices = useMyBreachNotices();
  const { values, set, clear, any } = useFilters(FILTERS);
  const address = useAddress("/breach-notices");

  if (notices.isLoading) return <RecordWait rows={3} />;
  if (notices.error && !notices.data) {
    return (
      <LoadFailed
        what="your notices"
        error={notices.error}
        retry={() => notices.refetch()}
      />
    );
  }

  const all = notices.data ?? [];
  const word = values.q.trim().toLowerCase();
  const shown = all.filter(
    (n) => wordsOf(n).includes(word) && withinDays(n.delivered_at, values.from, values.to),
  );

  return (
    <>
      <FilterBar>
        <SearchBox
          label="Search your notices"
          placeholder="Reference or words"
          value={values.q}
          onSubmit={(term) => set("q", term)}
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
            illustration={<EmptyQueue />}
            title={any ? "No notices match" : "No notices"}
            description={
              any
                ? "Try another word, or clear the filters."
                : "No personal data breach has been notified to you."
            }
          />
        </Card>
      ) : (
        <RecordList
          items={shown}
          label="Your breach notices"
          keyOf={(n) => n.notice_uuid}
          row={(n) => (
            <NoticeCard
              notice={n}
              latest={aboutSame(all, n)[0]}
              href={address({ notice: noticeKey(n) })}
            />
          )}
        />
      )}
    </>
  );
}

function NoticeCard({
  notice: n,
  latest,
  href,
}: {
  notice: MyBreachNotice;
  /** The newest about the same breach: this one, or what has replaced it. */
  latest: MyBreachNotice;
  href: string;
}) {
  // Which of the breach's notices it is, where there are several.
  const flag =
    latest.version > n.version ? "Earlier" : n.version > 1 ? versionName(n) : null;
  return (
    <RecordCard
      icon={ShieldAlert}
      title={n.what_happened}
      nameWidth={26}
      href={href}
      openLabel={`Open ${n.reference}`}
      code={n.reference}
      codeWidth={7.5}
      flags={flag && <span className="flag">{flag}</span>}
      line={n.consequences}
      lineWidth={[20, 34]}
      cols={[[8.5, 13]]}
      details={[
        ...NOTICE_SECTIONS.map(({ key, heading }): Detail => [
          heading,
          n[key] && (
            <span key={key} className="whitespace-pre-wrap">
              <LinkedText text={n[key]} />
            </span>
          ),
          "wide",
        ]),
        ["Reference", n.reference],
        ["Version", versionName(n)],
        ["Sent", <When key="s" at={n.delivered_at} />],
      ]}
    >
      <WhenFact at={n.delivered_at} label="Sent" />
    </RecordCard>
  );
}
