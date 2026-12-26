/**
 * Who may act for her, and whom she may act for, in the look of her consents and her
 * requests: search and filters over a card to each. Naming somebody is a dialog over
 * the list.
 */
"use client";

import { CircleDot, Plus, UsersRound } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import { FilterBar } from "@/components/data-display/filter-bar";
import {
  FilterDate,
  FilterSelect,
  SearchBox,
  withinDays,
} from "@/components/data-display/filters";
import { LoadFailed } from "@/components/data-display/load-failed";
import { RecordWait } from "@/components/data-display/record-card";
import { RecordList } from "@/components/data-display/record-list";
import { useAddress, useFilters } from "@/components/data-display/url-state";
import { EmptyRecords } from "@/components/ui/graphics";
import { Button, Card, EmptyState } from "@/components/ui/primitives";
import { NominationCard } from "@/features/rights/components/nomination-card";
import {
  AddNomineeDialog,
  RevokeDialog,
} from "@/features/rights/components/nomination-dialogs";
import { NOMINATION_STATUS } from "@/features/rights/components/nomination-status";
import { NomineeOfCard } from "@/features/rights/components/nominee-of-card";
import {
  entries,
  type Entry,
  isLive,
  lastStep,
  nameOf,
  SIDE,
} from "@/features/rights/nominations";
import { useMyNominations, useNominationsNamingMe } from "@/features/rights/queries";
import type { Nomination, NominationStatus } from "@/types";

const FILTERS = ["q", "status", "side", "from", "to"] as const;

const STATUSES = (Object.keys(NOMINATION_STATUS) as NominationStatus[]).map((value) => ({
  value,
  label: NOMINATION_STATUS[value].label,
}));
const SIDES = (Object.keys(SIDE) as Entry["side"][]).map((value) => ({
  value,
  label: SIDE[value],
}));

/** What she may look for it by: the name, a contact, or the reference. */
function wordsOf(e: Entry): string {
  const { n } = e;
  const contact =
    e.side === "mine" ? `${e.n.nominee_mobile} ${e.n.nominee_email}` : e.n.contact;
  return `${nameOf(e)} ${contact} ${n.nomination_uuid} ${n.invoked_reference}`.toLowerCase();
}

export function NominationList() {
  const mine = useMyNominations();
  const theirs = useNominationsNamingMe();
  const { values, set, clear, any } = useFilters(FILTERS);
  const address = useAddress("/my-nominations");
  const router = useRouter();
  // `?new=1` opens the form, for a link that means to; closing it drops that from
  // the address, so a reload does not open it again.
  const asked = useSearchParams().get("new") === "1";
  const [adding, setAdding] = React.useState(false);
  function stop() {
    setAdding(false);
    if (asked) router.replace(address({ new: null }), { scroll: false });
  }
  const [revoking, setRevoking] = React.useState<Nomination | null>(null);

  if (mine.isLoading || theirs.isLoading) return <RecordWait rows={3} />;
  if (mine.error && !mine.data) {
    return (
      <LoadFailed
        what="your nominations"
        error={mine.error}
        retry={() => Promise.all([mine.refetch(), theirs.refetch()])}
      />
    );
  }

  const word = values.q.trim().toLowerCase();
  const shown = entries(mine.data, theirs.data).filter(
    (e) =>
      wordsOf(e).includes(word) &&
      (!values.status || e.n.status === values.status) &&
      (!values.side || e.side === values.side) &&
      withinDays(lastStep(e).at, values.from, values.to),
  );
  const add = (
    <Button variant="primary" onClick={() => setAdding(true)}>
      <Plus aria-hidden="true" />
      Add nominee
    </Button>
  );

  return (
    <>
      <FilterBar actions={add}>
        <SearchBox
          label="Search your nominations"
          placeholder="Name or contact"
          value={values.q}
          onSubmit={(term) => set("q", term)}
        />
        <FilterSelect
          icon={CircleDot}
          label="Status"
          value={values.status}
          onChange={(v) => set("status", v)}
          options={STATUSES}
          allLabel="All"
        />
        <FilterSelect
          icon={UsersRound}
          label="Who"
          value={values.side}
          onChange={(v) => set("side", v)}
          options={SIDES}
          allLabel="All"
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

      {/* Hers are still good to show; that somebody named her is not left unsaid. */}
      {theirs.error && !theirs.data && (
        <div className="mb-3">
          <LoadFailed
            what="who has named you"
            error={theirs.error}
            retry={() => theirs.refetch()}
          />
        </div>
      )}

      {shown.length === 0 ? (
        <Card>
          <EmptyState
            illustration={<EmptyRecords />}
            title={any ? "No nominations match" : "No nominee yet"}
            description={
              any
                ? "Try another word, or clear the filters."
                : "Name somebody to act for you if you die or cannot act."
            }
          />
        </Card>
      ) : (
        <RecordList
          items={shown}
          label="Your nominations"
          keyOf={(e) => `${e.side}-${e.uuid}`}
          row={(e) => {
            const href = address({ nomination: e.uuid });
            return e.side === "mine" ? (
              <NominationCard entry={e} href={href} onRevoke={() => setRevoking(e.n)} />
            ) : (
              <NomineeOfCard entry={e} href={href} />
            );
          }}
        />
      )}

      {(adding || asked) && (
        <AddNomineeDialog inPlace={mine.data?.find(isLive) ?? null} onClose={stop} />
      )}
      {revoking && <RevokeDialog nomination={revoking} onClose={() => setRevoking(null)} />}
    </>
  );
}
