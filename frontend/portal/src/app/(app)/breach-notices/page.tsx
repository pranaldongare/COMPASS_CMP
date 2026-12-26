/**
 * Notices about a personal data breach that may affect her data.
 *
 * Rule 7(1) says what she must be told, and names her account first among
 * the places she is told it. Each notice here says the five things in the
 * Rule's order; a later version is an update, sent when the facts changed,
 * and is listed above the earlier one. The notification that brought her here
 * is in her feed, and leads to the notice it is about.
 *
 * Laid out as My consents and My requests are since 2026-12-25: a list, with a page
 * behind each line (`?notice=`).
 */
"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { LoadFailed } from "@/components/data-display/load-failed";
import { useAddress } from "@/components/data-display/url-state";
import { PageHeader } from "@/components/layout/app-shell";
import { EmptyRecords } from "@/components/ui/graphics";
import { Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { useMyBreachNotices } from "@/features/breach-notices";
import { NoticeList } from "@/features/breach-notices/components/notice-list";
import { NoticeRecord } from "@/features/breach-notices/components/notice-record";
import { aboutSame, noticeKey } from "@/features/breach-notices/notices";

export default function BreachNoticesPage() {
  const notice = useSearchParams().get("notice");
  if (notice) return <RecordView which={notice} />;
  return (
    <>
      <PageHeader
        title="Personal data breach notices"
        description="When a breach may affect your personal data, we tell you here and by your registered email or mobile: what happened, what it may mean for you, what we are doing, what you can do, and whom to ask."
      />
      <NoticeList />
    </>
  );
}

function RecordView({ which }: { which: string }) {
  const router = useRouter();
  const notices = useMyBreachNotices();
  // The list's filters stay in the address, so the way back finds them as set.
  const address = useAddress("/breach-notices");
  const back = address({ notice: null });
  const all = notices.data ?? [];
  const notice = all.find((n) => noticeKey(n) === which);

  return (
    <>
      <PageHeader
        title={notice?.reference ?? "Breach notice"}
        back={{ href: back, label: "All notices" }}
        heading={false}
      />
      {notice ? (
        <NoticeRecord
          key={which}
          notice={notice}
          same={aboutSame(all, notice)}
          hrefOf={(key) => address({ notice: key })}
        />
      ) : notices.isFetching ? (
        <Skeleton className="h-56 rounded-2xl" />
      ) : notices.error ? (
        <LoadFailed
          what="this notice"
          error={notices.error}
          retry={() => notices.refetch()}
        />
      ) : (
        <Card>
          <EmptyState
            illustration={<EmptyRecords />}
            title="This notice is not in your list"
            description="The link may be for another account."
            action={
              <Button variant="secondary" onClick={() => router.push(back)}>
                All notices
              </Button>
            }
          />
        </Card>
      )}
    </>
  );
}
