/**
 * Rights information and the request form — public, no authentication.
 *
 * Rule 9 and Rule 14(1). Published so someone who has lost their notice can
 * still find out what they are entitled to and how to ask for it - and, since
 * Rule 3 puts the grievance route in every notice, ask for it from here without
 * an account. The form answers with one neutral sentence whatever happened,
 * and the verification code goes to the contact already on file.
 *
 * The Board complaint route is stated alongside the internal one, not instead of
 * it. Telling someone only about the grievance process misstates the remedy
 * available to them.
 */
"use client";

import {
  ArrowLeft,
  ChevronRight,
  KeyRound,
  Landmark,
  type LucideIcon,
  Mail,
  PenLine,
  Scale,
  ShieldAlert,
  UserRoundCheck,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { ChosenHead } from "@/components/data-display/pick-list";
import { PublicFoot, PublicPage } from "@/components/layout/public-page";
import { Alert, Mono, Skeleton } from "@/components/ui/primitives";
import { softBreak } from "@/components/ui/soft-break";
import { getRights, type RightsPayload } from "@/features/rights";
import { REQUEST_ICON } from "@/features/rights/components/copy";
import { PublicRequestForm } from "@/features/rights/components/request-form";
import { VerifyForm } from "@/features/rights/components/verify-form";
import type { PublicRequestReceipt, PublicVerifyResult } from "@/types";

export default function RightsPage() {
  const [data, setData] = React.useState<RightsPayload | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [receipt, setReceipt] = React.useState<PublicRequestReceipt | null>(null);
  const [verified, setVerified] = React.useState<PublicVerifyResult | null>(null);
  const [verifyOnly, setVerifyOnly] = React.useState(false);

  React.useEffect(() => {
    getRights()
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  return (
    <PublicPage
      wide
      doors
      icon={Scale}
      title="Your rights"
      lede="Under the Digital Personal Data Protection Act 2023, you have rights over the personal data we hold about you. You can make a request here without an account."
    >
      {failed && (
        <Alert tone="warning" className="mb-4">
          We could not load our current contact details. The rights below still apply;
          please try again shortly.
        </Alert>
      )}

      {!data && !failed && <Skeleton className="h-96 rounded-xl" />}

      {data && (
        <div className="space-y-4">
          <section aria-label="What you can ask for" className="right-cards">
            {data.how_to_exercise.map((item) => {
              const Icon = iconOf(item.right);
              return (
                <div key={item.right} className="right-card">
                  <span aria-hidden="true" className="pick-disc">
                    <Icon />
                  </span>
                  <h2>
                    {item.right}
                    <span className="rec-tag">{item.section}</span>
                  </h2>
                  <p>{item.description}</p>
                </div>
              );
            })}
          </section>

          <div className="public-split">
            <section id="request" className="chosen chart-in">
              <ChosenHead icon={PenLine} title="Make a request" note={data.response_time} />
              <div className="chosen-body space-y-4">
                {verified ? (
                  <Alert tone="success" title="Verified">
                    <p>{verified.message}</p>
                    <p className="mt-1 text-xs">
                      Your reference is <Mono>{verified.reference}</Mono>. Keep it.
                    </p>
                  </Alert>
                ) : receipt ? (
                  <>
                    <Alert tone="info" title="Recorded">
                      <p>{receipt.message}</p>
                      <p className="mt-1 text-xs">
                        Your reference is <Mono>{receipt.reference}</Mono>. Quote it if you
                        contact us.
                      </p>
                    </Alert>
                    <VerifyForm
                      reference={receipt.reference}
                      onDone={setVerified}
                      onNewRequest={() => setReceipt(null)}
                    />
                  </>
                ) : verifyOnly ? (
                  <>
                    <VerifyForm onDone={setVerified} />
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setVerifyOnly(false)}
                    >
                      Make a new request instead
                    </button>
                  </>
                ) : (
                  <PublicRequestForm
                    onDone={setReceipt}
                    other={
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => setVerifyOnly(true)}
                      >
                        Already have a reference and a code? Verify it here.
                      </button>
                    }
                  />
                )}
              </div>
            </section>

            <div className="side-fill">
              <Door
                href="/sign-in"
                icon={KeyRound}
                name="Sign in to review or withdraw your consents"
              >
                {data.withdraw_consent} Withdrawing does not delete data already collected;
                ask for erasure if that is what you want.
              </Door>
              <Door
                href="/rights/nominee"
                icon={UserRoundCheck}
                name="Make a request as a nominee"
              >
                For somebody who named you to act for them, and has died or cannot act
                (section 14).
              </Door>
              <Door href="/report-incident" icon={ShieldAlert} name="Report an incident">
                Personal data lost, stolen or seen by someone who should not have seen it.
                No account needed.
              </Door>
              <section className="chosen side-note">
                <h2>
                  <Mail aria-hidden="true" />
                  Data Protection Officer
                </h2>
                <a
                  href={`mailto:${softBreak(data.dpo_contact)}`}
                  className="font-semibold wrap-anywhere text-accent-text underline underline-offset-2"
                >
                  {softBreak(data.dpo_contact)}
                </a>
              </section>
              <section className="chosen side-note">
                <h2>
                  <Landmark aria-hidden="true" />
                  If you are not satisfied
                </h2>
                <p>{data.board_complaint}</p>
              </section>
            </div>
          </div>
        </div>
      )}

      <PublicFoot>
        <Link href="/sign-in">
          <ArrowLeft aria-hidden="true" />
          Back to sign in
        </Link>
      </PublicFoot>
    </PublicPage>
  );
}

/** The picture each right has on her own requests, by the word the server names it with. */
function iconOf(right: string): LucideIcon {
  const r = right.toLowerCase();
  if (/eras/.test(r)) return REQUEST_ICON.erasure;
  if (/griev|complain|redress/.test(r)) return REQUEST_ICON.grievance;
  if (/nominat/.test(r)) return UserRoundCheck;
  if (/access|information/.test(r)) return REQUEST_ICON.access;
  if (/correct/.test(r)) return REQUEST_ICON.correction;
  return Scale;
}

/** Another page somebody here may be looking for. */
function Door({
  href,
  icon: Icon,
  name,
  children,
}: {
  href: string;
  icon: LucideIcon;
  name: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className="pick">
      <span aria-hidden="true" className="pick-disc">
        <Icon />
      </span>
      <span className="pick-name">{name}</span>
      <span className="pick-end">
        <ChevronRight className="size-4 text-text-subtle" aria-hidden="true" />
      </span>
      <span className="pick-about">{children}</span>
    </Link>
  );
}
