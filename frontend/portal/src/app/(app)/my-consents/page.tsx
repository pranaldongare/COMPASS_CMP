/**
 * The data subject's own record.
 *
 * Three things she is entitled to see, and all three are here:
 *
 * - **What she agreed to**, per purpose.
 * - **The exact words she was shown** — matched on the hash copied into her
 *   artefact at capture, not the live notice, so a later correction cannot
 *   silently repoint her record at text she never saw.
 * - **Who her data was shared with** (s.11(1)(b)), answered from `export_line`
 *   rather than by somebody parsing an archived CSV.
 *
 * Laid out as the staff console's registers are (2026-12-25): the list, with its
 * search and filters; a record of its own behind each line (`?consent=`); and who
 * her data went to as a second list (`?view=sharing`). Which of them is open is in
 * the address, so Back, a reload and a link from a request all find it.
 */
"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { useAddress } from "@/components/data-display/url-state";
import { PageHeader } from "@/components/layout/app-shell";
import { Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { EmptyConsent } from "@/components/ui/graphics";
import { useMyConsents } from "@/features/my-consents";
import { ConsentList } from "@/features/my-consents/components/consent-list";
import { ConsentRecord } from "@/features/my-consents/components/consent-record";
import { LoadFailed } from "@/features/my-consents/components/load-failed";
import { SharingList } from "@/features/my-consents/components/sharing-list";
import { HomeStrip } from "@/features/rights/components/home-strip";

export default function MyConsentsPage() {
  const params = useSearchParams();
  const consent = params.get("consent");
  if (consent) return <RecordView uuid={consent} />;

  if (params.get("view") === "sharing") {
    return (
      <>
        <PageHeader
          title="Data sharing"
          description="Organisations that received your data."
          back={{ href: "/my-consents", label: "All consents" }}
        />
        <SharingList />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="My consents"
        description="Your consents, the notices you were shown and where your data was shared. You can withdraw at any time."
      />
      <HomeStrip />
      <ConsentList />
    </>
  );
}

function RecordView({ uuid }: { uuid: string }) {
  const router = useRouter();
  const consents = useMyConsents();
  // The list's filters stay in the address, so the way back finds them as set.
  const address = useAddress("/my-consents");
  const back = address({ consent: null });
  const record = consents.data?.find((c) => c.consent_uuid === uuid);

  return (
    <>
      <PageHeader
        title={record?.project_name ?? "Consent"}
        back={{ href: back, label: "All consents" }}
        heading={false}
      />
      {record ? (
        <ConsentRecord
          key={record.consent_uuid}
          consent={record}
          onReplaced={(next) => router.replace(address({ consent: next }))}
        />
      ) : consents.isLoading || consents.isFetching ? (
        <Skeleton className="h-56 rounded-2xl" />
      ) : consents.error ? (
        <LoadFailed
          what="this consent"
          error={consents.error}
          retry={() => consents.refetch()}
        />
      ) : (
        // An older record: a change writes a new one, and the list has the latest.
        <Card>
          <EmptyState
            illustration={<EmptyConsent />}
            title="This record is not in your list"
            description="It may have been replaced when you changed your consent. Your list has the latest one."
            action={
              <Button variant="secondary" onClick={() => router.push(back)}>
                All consents
              </Button>
            }
          />
        </Card>
      )}
    </>
  );
}
