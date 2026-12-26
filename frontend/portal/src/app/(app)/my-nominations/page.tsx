/**
 * Nominations: who may act for her, and whom she may act for (section 14).
 *
 * They sat at the foot of My requests, below every request - one account had 48
 * cards above them (UX review 2026-10-05) - and then on a page of their own as two
 * stacks of cards. Laid out as My consents and My requests are since 2026-12-25: one
 * list, with a page behind each line (`?nomination=`) and naming somebody in a dialog.
 */
"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { LoadFailed } from "@/components/data-display/load-failed";
import { useAddress } from "@/components/data-display/url-state";
import { PageHeader } from "@/components/layout/app-shell";
import { EmptyRecords } from "@/components/ui/graphics";
import { Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { NominationList } from "@/features/rights/components/nomination-list";
import { NominationRecord } from "@/features/rights/components/nomination-record";
import { entries, nameOf } from "@/features/rights/nominations";
import { useMyNominations, useNominationsNamingMe } from "@/features/rights/queries";

export default function MyNominationsPage() {
  const nomination = useSearchParams().get("nomination");
  if (nomination) return <RecordView uuid={nomination} />;
  return (
    <>
      <PageHeader
        title="My nominations"
        description="Name someone to act for you if you die or cannot act, and see who has named you."
      />
      <NominationList />
    </>
  );
}

function RecordView({ uuid }: { uuid: string }) {
  const router = useRouter();
  const mine = useMyNominations();
  const theirs = useNominationsNamingMe();
  // The list's filters stay in the address, so the way back finds them as set.
  const back = useAddress("/my-nominations")({ nomination: null });
  const entry = entries(mine.data, theirs.data).find((e) => e.uuid === uuid);
  const failed = [mine, theirs].find((q) => q.error && !q.data);

  return (
    <>
      <PageHeader
        title={entry ? nameOf(entry) : "Nomination"}
        back={{ href: back, label: "All nominations" }}
        heading={false}
      />
      {entry ? (
        <NominationRecord key={uuid} entry={entry} />
      ) : mine.isFetching || theirs.isFetching ? (
        <Skeleton className="h-56 rounded-2xl" />
      ) : failed ? (
        <LoadFailed
          what="this nomination"
          error={failed.error}
          retry={() => failed.refetch()}
        />
      ) : (
        <Card>
          <EmptyState
            illustration={<EmptyRecords />}
            title="This nomination is not in your list"
            description="The link may be for another account."
            action={
              <Button variant="secondary" onClick={() => router.push(back)}>
                All nominations
              </Button>
            }
          />
        </Card>
      )}
    </>
  );
}
