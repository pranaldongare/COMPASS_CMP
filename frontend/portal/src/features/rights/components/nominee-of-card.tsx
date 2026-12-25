/**
 * Nominations that name her - the other side of `NominationCard`.
 *
 * A data principal can also be somebody else's nominee, and until this existed
 * her account said nothing about it: the acceptance link came by message, she
 * accepted, and then nothing in her console showed who she could act for, or
 * how. Everything she needs is here - the reference, whose rights, whether it
 * is in effect - and the way onward is the same nominee page everyone uses,
 * with the reference filled in. Making a request still needs a code to the
 * contact the principal recorded; being signed in is not that proof.
 *
 * Once she has acted, this is also where she follows what became of it. It
 * used to show the reference and stop, which reads as nothing having happened
 * - and in one case the request had been answered and closed a week earlier.
 * Section 14 makes her the person exercising the right, so the request reads
 * to her exactly as it does to the principal, in the same card. Disputing is
 * the exception: that makes a new request in their name, and making one keeps
 * its own door.
 *
 * Renders nothing when there is nothing: most people are nobody's nominee.
 */
"use client";

import { ArrowRight, Copy, KeyRound, Scale, UserRound, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { ChosenHead, FactGrid } from "@/components/data-display/pick-list";
import { Alert, Badge, Button, Mono, Skeleton } from "@/components/ui/primitives";
import { REQUEST_TYPE_COPY, RequestStatusBadge } from "@/features/rights/components/copy";
import { RequestDetail } from "@/features/rights/components/request-detail";
import { useMyRequest, useNominationsNamingMe } from "@/features/rights/queries";
import { formatDate } from "@/lib/format";
import type { NominationStatus, NomineeOf } from "@/types";
import { copyText } from "@/lib/browser";

const NOMINATION_BADGE: Record<
  NominationStatus,
  { label: string; tone: "success" | "warning" | "neutral" }
> = {
  active: { label: "In place", tone: "success" },
  pending: { label: "Awaiting your acceptance", tone: "warning" },
  declined: { label: "Declined", tone: "neutral" },
  revoked: { label: "Revoked", tone: "neutral" },
};

export function NomineeOfCard() {
  const naming = useNominationsNamingMe();
  const list = naming.data ?? [];
  if (!naming.data || list.length === 0) return null;

  return (
    <section
      data-testid="nominee-of"
      aria-label="Somebody has named you to act for them"
      className="space-y-3"
    >
      <h2 className="part-name">
        <UserRoundCheck aria-hidden="true" />
        Somebody has named you to act for them
      </h2>
      {list.map((n) => (
        <NomineeOfRow key={n.nomination_uuid} n={n} />
      ))}
    </section>
  );
}

function NomineeOfRow({ n }: { n: NomineeOf }) {
  const [copied, setCopied] = React.useState(false);
  async function copy() {
    try {
      await copyText(n.nomination_uuid);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard here - the reference is still on screen to select.
    }
  }
  const rights = n.rights.map((r) => REQUEST_TYPE_COPY[r].label).join(", ");

  return (
    <div className="chosen chart-in">
      <ChosenHead
        icon={UserRoundCheck}
        title={n.principal_name}
        note="If they die or cannot act, you may make a request for them (section 14)"
        // Four states, four words. Revoked and declined said "Awaiting your
        // acceptance", which asks for an act that is no longer possible.
        state={
          <Badge tone={NOMINATION_BADGE[n.status].tone} dot>
            {NOMINATION_BADGE[n.status].label}
          </Badge>
        }
        actions={
          n.status === "active" && (
            <Button asChild variant="primary" size="sm">
              <Link
                href={`/rights/nominee?nomination=${encodeURIComponent(n.nomination_uuid)}`}
              >
                Act on {n.principal_name}&apos;s behalf
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          )
        }
      />
      <div className="chosen-body space-y-5">
        <FactGrid
          facts={[
            { icon: UserRound, label: "Recorded you as", value: n.contact },
            { icon: Scale, label: "May ask for", value: rights },
          ]}
        />

        {n.invoked_at && (
          <Alert tone="info" title={`You acted on ${formatDate(n.invoked_at)}`}>
            <p className="text-sm">
              You reported{" "}
              {n.invoked_event === "death"
                ? "that they have died"
                : "that they cannot act for themselves"}
              {n.invoked_reference && (
                <>
                  {" "}
                  and made request <Mono>{n.invoked_reference}</Mono>
                </>
              )}
              .{" "}
              {n.invoked_evidenced_at
                ? `The Privacy Office found the event evidenced on ${formatDate(n.invoked_evidenced_at)}.`
                : "The Privacy Office decides first whether the event is evidenced."}
            </p>

            {n.invoked_status && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <RequestStatusBadge status={n.invoked_status} outcome={n.invoked_outcome} />
                <span className="text-xs text-text-muted">
                  {n.invoked_responded_at
                    ? `Answered on ${formatDate(n.invoked_responded_at)}`
                    : n.invoked_due_at
                      ? `You will hear by ${formatDate(n.invoked_due_at)}`
                      : null}
                </span>
              </div>
            )}
          </Alert>
        )}

        {n.invoked_request_uuid && <RaisedRequest uuid={n.invoked_request_uuid} />}

        {n.status === "revoked" || n.status === "declined" ? (
          <Alert tone="warning">
            <p className="text-sm">
              This nomination is no longer in effect, so you cannot make another request
              under it. The one you already made stays here until it is answered.
            </p>
          </Alert>
        ) : n.status === "pending" ? (
          <Alert tone="warning">
            <p className="text-sm">
              Not yet in effect. Accept or decline from the link we sent to {n.contact}
              {n.accept_expires_at && ` - it expires on ${formatDate(n.accept_expires_at)}`}
              . The link alone is not enough; a code goes to that contact.
            </p>
          </Alert>
        ) : (
          // Needed to act, and also sent to them when they accepted.
          <div className="ref-line">
            <KeyRound aria-hidden="true" />
            <span>
              Your nomination reference:{" "}
              <Mono
                className="font-semibold break-all text-text"
                data-testid="nominee-of-reference"
              >
                {n.nomination_uuid}
              </Mono>
            </span>
            <Button type="button" variant="secondary" size="sm" onClick={copy}>
              <Copy className="size-4" aria-hidden="true" />
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The request she raised, shown the way the principal is shown their own.
 *
 * Fetched rather than carried on the nomination row, because the whole of it -
 * the response, the files, the trail - is more than a summary line should
 * haul, and it is only wanted once she opens it. `about` and `followedBy` are
 * empty: those link a request to her *other* requests on her own page, and
 * this one is not hers.
 */
function RaisedRequest({ uuid }: { uuid: string }) {
  const [open, setOpen] = React.useState(false);
  const request = useMyRequest(open ? uuid : undefined);

  if (!open) {
    return (
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Show the request
      </Button>
    );
  }
  if (request.isLoading) return <Skeleton className="h-32" />;
  if (!request.data) {
    return (
      <Alert tone="danger">
        <p className="text-sm">That request could not be loaded.</p>
      </Alert>
    );
  }

  return (
    <div className="space-y-2">
      <div className="chosen">
        <RequestDetail
          request={request.data}
          about={null}
          followedBy={[]}
          canDispute={false}
          onJump={() => {}}
        />
      </div>
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
        Hide the request
      </Button>
    </div>
  );
}
