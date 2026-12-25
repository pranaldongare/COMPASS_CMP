/**
 * Reporting an incident - public, no authentication (ADR 0037).
 *
 * The one link anybody can be given. It says what happens before it asks for
 * anything, because a person who has found something wrong wants to know who
 * will read it and what becomes of their name: both offices hear of it, one of
 * them takes it up or closes it, and the name and address stay with the report.
 * What the page does not promise is an outcome. A report starts nothing by
 * itself; an officer reads it first.
 */
"use client";

import {
  ArrowLeft,
  CheckCheck,
  FileWarning,
  Hash,
  type LucideIcon,
  MailCheck,
  Route,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { ChosenHead } from "@/components/data-display/pick-list";
import { PublicFoot, PublicMessage, PublicPage } from "@/components/layout/public-page";
import { Mono } from "@/components/ui/primitives";
import type { IncidentReportReceipt } from "@/features/report-incident";
import { ReportForm } from "@/features/report-incident/components/report-form";

const WHAT_HAPPENS: { icon: LucideIcon; text: string }[] = [
  {
    icon: MailCheck,
    text: "We email a code to the address you give, to confirm it is yours. Nothing is saved until you send the report with that code.",
  },
  {
    icon: Hash,
    text: "Your report is given a reference, which we show you here and email to you.",
  },
  {
    icon: ShieldCheck,
    text: "Our Privacy Office, which is the Data Protection Officer and the Legal team, is told straight away. They read it, and either take it up as an incident or close it and record why.",
  },
  {
    icon: UserRound,
    text: "We keep your name and email with the report. The people handling it can see them, and may contact you if they need to know more. If we close your report without taking it up, you can ask us through your rights, from the same email address, to see it or to erase your name and email from it. If that address is also on your account with us, sign in with it once, or confirm it on your profile, first.",
  },
];

export default function ReportIncidentPage() {
  const [receipt, setReceipt] = React.useState<IncidentReportReceipt | null>(null);

  return (
    <PublicPage
      wide
      doors
      icon={ShieldAlert}
      title="Report an incident"
      lede="Tell us if you think personal data we hold has been lost, stolen, seen by someone who should not have seen it, or put at risk in any other way. Anyone can use this page, and you do not need an account."
    >
      {receipt ? (
        <PublicMessage icon={CheckCheck} title="Report received">
          <p>{receipt.message}</p>
          <p className="ref-big">
            <Mono>{receipt.reference}</Mono>
          </p>
          <p>
            Keep this reference, and quote it if you contact us. You will also get an email
            with it.
          </p>
        </PublicMessage>
      ) : (
        <div className="public-split">
          <section id="report" className="chosen chart-in">
            <ChosenHead icon={FileWarning} title="Your report" />
            <div className="chosen-body">
              <ReportForm onDone={setReceipt} />
            </div>
          </section>

          <section className="chosen chart-in">
            <ChosenHead icon={Route} title="What happens to your report" />
            <ol className="chosen-body told-steps">
              {WHAT_HAPPENS.map(({ icon: Icon, text }) => (
                <li key={text}>
                  <span aria-hidden="true" className="fact-disc">
                    <Icon />
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ol>
            <p className="px-5 pb-5 text-xs text-text-muted">
              To ask what we hold about you, or to make a complaint, go to{" "}
              <Link
                href="/rights"
                className="font-semibold text-accent-text underline underline-offset-2"
              >
                your rights
              </Link>
              .
            </p>
          </section>
        </div>
      )}

      {/* Two ways back: this page is reached from the signed-in menu and
            from the sign-in card as well as by its link (2026-11-16). `/home`
            sends somebody with no session to sign-in. */}
      <PublicFoot>
        <Link href="/home">
          <ArrowLeft aria-hidden="true" />
          Home or sign in
        </Link>
        <Link href="/rights">Your rights</Link>
      </PublicFoot>
    </PublicPage>
  );
}
