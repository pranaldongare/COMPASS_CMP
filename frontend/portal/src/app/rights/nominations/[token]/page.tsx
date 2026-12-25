/**
 * The acceptance link a nominee receives.
 *
 * Section 14: somebody named her nominee, and nothing is in effect until he
 * accepts. This page is what the link opens. Every failure - expired, used,
 * never existed - is the same "not valid" screen, because the link is a
 * capability and distinguishing the failures would tell a guesser which of
 * their guesses were structurally right.
 */
"use client";

import {
  ArrowLeft,
  ArrowRight,
  CheckCheck,
  Copy,
  Fingerprint,
  KeyRound,
  Unlink,
  UserRoundCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import { ChosenHead } from "@/components/data-display/pick-list";
import { PublicFoot, PublicMessage, PublicPage } from "@/components/layout/public-page";
import { Alert, Button, Mono, Skeleton } from "@/components/ui/primitives";
import { CodeField } from "@/components/ui/sign-in-fields";
import {
  acceptNomination,
  declineNomination,
  getNomination,
  requestNominationCode,
} from "@/features/rights/api";
import { REQUEST_ICON, REQUEST_TYPE_COPY } from "@/features/rights/components/copy";
import { ApiError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import type { NominationView } from "@/types";
import { copyText } from "@/lib/browser";

type Phase = "loading" | "invalid" | "ready" | "accepted" | "declined";

export default function NominationAcceptPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const [phase, setPhase] = React.useState<Phase>("loading");
  const [view, setView] = React.useState<NominationView | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  // Proving a recorded contact before the link's accept or decline counts.
  const [medium, setMedium] = React.useState<"mobile" | "email" | null>(null);
  const [codeSent, setCodeSent] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [codeError, setCodeError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!token) return;
    getNomination(token)
      .then((v) => {
        setView(v);
        setPhase("ready");
      })
      .catch(() => setPhase("invalid"));
  }, [token]);

  async function sendCode() {
    if (!medium) return;
    setPending(true);
    setCodeError(null);
    try {
      const result = await requestNominationCode(token, medium);
      setCodeSent(result.message ?? "A code has been sent.");
    } catch (err) {
      setCodeError(err instanceof ApiError ? err.userMessage() : "Could not send a code.");
    } finally {
      setPending(false);
    }
  }

  async function act(kind: "accept" | "decline") {
    setPending(true);
    setCodeError(null);
    try {
      const result =
        kind === "accept"
          ? await acceptNomination(token, code)
          : await declineNomination(token, code);
      setMessage(result.message ?? null);
      setPhase(kind === "accept" ? "accepted" : "declined");
    } catch (err) {
      // A wrong code is a wrong code; anything else means the link is gone.
      if (err instanceof ApiError && err.status === 400) {
        setCodeError(err.userMessage());
      } else {
        setPhase("invalid");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <PublicPage
      icon={UserRoundCheck}
      title="A nomination for you"
      lede="Under section 14 of the Digital Personal Data Protection Act 2023, a person may name somebody to exercise their data protection rights if they die or cannot act."
    >
      {phase === "loading" && <Skeleton className="h-64" />}

      {phase === "invalid" && (
        <PublicMessage icon={Unlink} title="This link is not valid">
          <p>
            It may have expired, been used already, or been revoked. Nothing has been
            recorded.
          </p>
        </PublicMessage>
      )}

      {phase === "ready" && view && (
        <section className="chosen chart-in">
          <ChosenHead
            icon={UserRoundCheck}
            title={`${view.principal_name} has nominated you`}
            note={
              view.accept_expires_at &&
              `This link expires on ${formatDate(view.accept_expires_at)}.`
            }
          />
          <div className="chosen-body space-y-5 text-sm">
            <p>
              You are named as <span className="font-medium">{view.nominee_name}</span>. If{" "}
              {view.principal_name} dies or becomes unable to act, you would be able to ask
              us, on their behalf, for:
            </p>
            <ul className="told-steps">
              {view.rights.map((r) => {
                const Icon = REQUEST_ICON[r];
                return (
                  <li key={r}>
                    <span aria-hidden="true" className="fact-disc">
                      <Icon />
                    </span>
                    <span>
                      <span className="font-semibold text-text">
                        {REQUEST_TYPE_COPY[r].label}
                      </span>{" "}
                      ({REQUEST_TYPE_COPY[r].section}) - {REQUEST_TYPE_COPY[r].blurb}
                    </span>
                  </li>
                );
              })}
            </ul>
            <Alert tone="info">
              <p>
                Nothing happens now. When the time comes you would identify yourself with
                the contact {view.principal_name} recorded for you, and evidence the event
                to the standard we publish. Acting for someone means handling their personal
                data; accept only if you are willing to.
              </p>
            </Alert>
            <div className="space-y-3 rounded-xl border border-border p-4">
              <p className="part-name">
                <Fingerprint aria-hidden="true" />
                First, prove it is you
              </p>
              <p className="text-sm text-text-muted">
                We will send a code to one of the contacts {view.principal_name} recorded
                for you. The link alone is not enough to accept or decline.
              </p>
              <fieldset className="grid gap-2 sm:grid-cols-2">
                <legend className="sr-only">Where to send the code</legend>
                {view.mediums.map((m) => (
                  <label key={m.kind} className="tick-box">
                    <input
                      type="radio"
                      name="medium"
                      value={m.kind}
                      checked={medium === m.kind}
                      onChange={() => setMedium(m.kind)}
                      className="tick"
                    />
                    <span className="min-w-0">
                      {m.kind === "mobile" ? "Mobile" : "Email"}{" "}
                      <span className="tick-note break-all">{m.masked}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <Button variant="secondary" disabled={!medium || pending} onClick={sendCode}>
                Send code
              </Button>
              {codeSent && <p className="text-sm text-text-muted">{codeSent}</p>}
              {codeError && !codeSent && (
                <p className="text-sm text-danger-text">{codeError}</p>
              )}
              {codeSent && (
                <div className="space-y-2">
                  <CodeField label="Six-digit code" value={code} onChange={setCode} />
                  {codeError && (
                    <p role="alert" className="text-xs text-danger-text">
                      {codeError}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                loading={pending}
                disabled={code.length !== 6}
                onClick={() => act("accept")}
              >
                Accept the nomination
              </Button>
              <Button
                variant="secondary"
                disabled={pending || code.length !== 6}
                onClick={() => act("decline")}
              >
                Decline
              </Button>
            </div>
          </div>
        </section>
      )}

      {(phase === "accepted" || phase === "declined") && (
        <PublicMessage
          icon={phase === "accepted" ? CheckCheck : X}
          title={phase === "accepted" ? "Accepted" : "Declined"}
        >
          <p>{message}</p>
        </PublicMessage>
      )}

      {phase === "accepted" && view && (
        // What he will need on a day that may be years away. There is no
        // account: the reference, plus a code to a contact she recorded, is
        // how he acts. It has also been sent to those contacts.
        <section className="chosen chart-in mt-4">
          <ChosenHead icon={KeyRound} title="Keep your nomination reference" />
          <div className="chosen-body space-y-4">
            <p className="text-sm text-text-muted">
              You can now sign in with the mobile or email you accepted from - a code is
              sent to it each time, there is no password - and you will find{" "}
              {view.principal_name}&apos;s nomination under My nominations, with the way to
              act. You can also act without signing in, using this reference and the contact
              that was recorded for you. We have sent all of this to those contacts.
            </p>
            <div className="ref-line">
              <KeyRound aria-hidden="true" />
              <span>
                <Mono
                  className="font-semibold break-all text-text"
                  data-testid="nomination-reference"
                >
                  {view.nomination_uuid}
                </Mono>
              </span>
              <CopyButton value={view.nomination_uuid} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="primary">
                <Link
                  href={`/rights/nominee?nomination=${encodeURIComponent(view.nomination_uuid)}`}
                >
                  Act on their behalf
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </div>
          </div>
        </section>
      )}

      <PublicFoot>
        <Link href="/rights">
          <ArrowLeft aria-hidden="true" />
          Your rights under the Act
        </Link>
      </PublicFoot>
    </PublicPage>
  );
}

/** Copies the reference where the clipboard is available, and says so briefly. */
function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = React.useState(false);
  async function copy() {
    try {
      await copyText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard here - the reference is still on screen to select.
    }
  }
  return (
    <Button type="button" variant="secondary" size="sm" onClick={copy}>
      <Copy className="size-4" aria-hidden="true" />
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}
