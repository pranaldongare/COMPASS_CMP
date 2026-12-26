/**
 * The data principal's requests - sections 11 to 14, from her side.
 *
 * Laid out as My consents and the staff console's registers are (2026-12-25): the
 * list with its search and filters, and a page of its own behind each line
 * (`?request=`). Which of them is open is in the address, so Back, a reload and a
 * link from an update all find it; `?view=ready` lists the responses to download.
 *
 * Two things are one click away because the Act says they should be: making a
 * request, and disputing a response. A grievance is not an appeal against the
 * outcome alone - late, incomplete, or sent the wrong way all count.
 *
 * A grievance and the request it disputes are both hers, so each opens the other.
 */
"use client";

import { FileText } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import { LoadFailed } from "@/components/data-display/load-failed";
import { useReturnFocus } from "@/components/data-display/return-focus";
import { useAddress } from "@/components/data-display/url-state";
import { PageHeader } from "@/components/layout/app-shell";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyRecords } from "@/components/ui/graphics";
import { Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { MyRequestForm } from "@/features/rights/components/request-form";
import { RequestList } from "@/features/rights/components/request-list";
import { RequestRecord } from "@/features/rights/components/request-record";
import { useMyRequests } from "@/features/rights/queries";
import { relate } from "@/features/rights/relate";
import { RIGHTS_REQUEST_TYPES_TAKEN, type TakenRequestType } from "@/types";

export default function MyRequestsPage() {
  const request = useSearchParams().get("request");
  return request ? <RecordView uuid={request} /> : <ListView />;
}

function ListView() {
  const router = useRouter();
  const address = useAddress("/my-requests");
  // `?new=1` opens the form, for a link that means to. Closing
  // the form drops it from the address, so a reload does not open it again.
  const params = useSearchParams();
  const asked = params.get("new") === "1";
  // Which of them, for a link that says so; the form still offers them all.
  const type = RIGHTS_REQUEST_TYPES_TAKEN.find((t) => t === params.get("type"));
  const [asking, setAsking] = React.useState(false);
  function stop() {
    setAsking(false);
    if (asked) router.replace(address({ new: null, type: null }), { scroll: false });
  }

  return (
    <>
      <PageHeader
        title="My requests"
        description="Ask for access to everything we hold about you, ask for it to be erased, or raise a complaint. Every request runs on a published clock, and you can see where it is."
      />
      <RequestList onAsk={() => setAsking(true)} />
      {(asking || asked) && (
        <AskDialog
          type={asked ? type : undefined}
          onClose={stop}
          onSent={(uuid) => router.push(address({ new: null, type: null, request: uuid }))}
        />
      )}
    </>
  );
}

function AskDialog({
  type,
  onClose,
  onSent,
}: {
  type?: TakenRequestType;
  onClose: () => void;
  onSent: (uuid: string) => void;
}) {
  useReturnFocus();
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent icon={FileText} title="Make a request" size="lg">
        <MyRequestForm
          initialType={type}
          onDone={(created) => onSent(created.request_uuid)}
        />
      </DialogContent>
    </Dialog>
  );
}

function RecordView({ uuid }: { uuid: string }) {
  const router = useRouter();
  const requests = useMyRequests();
  // The list's filters stay in the address, so the way back finds them as set.
  const address = useAddress("/my-requests");
  const back = address({ request: null });
  const { byUuid, followers } = relate(requests.data ?? []);
  const record = byUuid.get(uuid);

  return (
    <>
      <PageHeader
        title={record?.reference ?? "Request"}
        back={{ href: back, label: "All requests" }}
        heading={false}
      />
      {record ? (
        <RequestRecord
          key={uuid}
          request={record}
          about={
            record.linked_request_uuid
              ? (byUuid.get(record.linked_request_uuid) ?? null)
              : null
          }
          followedBy={followers.get(uuid) ?? []}
          hrefOf={(other) => address({ request: other })}
        />
      ) : requests.isLoading || requests.isFetching ? (
        <Skeleton className="h-56 rounded-2xl" />
      ) : requests.error ? (
        <LoadFailed
          what="this request"
          error={requests.error}
          retry={() => requests.refetch()}
        />
      ) : (
        <Card>
          <EmptyState
            illustration={<EmptyRecords />}
            title="This request is not in your list"
            description="The link may be for another account."
            action={
              <Button variant="secondary" onClick={() => router.push(back)}>
                All requests
              </Button>
            }
          />
        </Card>
      )}
    </>
  );
}
