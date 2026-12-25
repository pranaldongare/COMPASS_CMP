/**
 * A nominee acting - steps 4 to 8 of the nomination flow.
 *
 * Two steps on one page. First he identifies himself: the nomination's
 * reference and his contact, and a code goes to the contact *she* recorded -
 * checked against what she wrote down, not against what he now tells us.
 * Then the request itself, with evidence of the triggering event, which the
 * Privacy Office decides on before anything runs.
 *
 * Both steps answer neutrally. Whether a nomination exists is not confirmed
 * to somebody who has only its reference.
 */
"use client";

import { ArrowLeft, CheckCheck, Fingerprint, PenLine, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";

import { ChosenHead } from "@/components/data-display/pick-list";
import { FileInput } from "@/components/forms";
import { FormGrid } from "@/components/forms/layout";
import { DialogFooter } from "@/components/ui/dialog";
import { CodeField } from "@/components/ui/sign-in-fields";
import { PublicFoot, PublicMessage, PublicPage } from "@/components/layout/public-page";
import {
  Alert,
  Button,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { nomineeRequest, nomineeStart } from "@/features/rights/api";
import { REQUEST_TYPE_COPY } from "@/features/rights/components/copy";
import type { RightsRequestType, RightsTriggerEvent } from "@/types";
import { RIGHTS_REQUEST_TYPES_TAKEN } from "@/types";

function messageOf(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "userMessage" in err
    ? (err as { userMessage: () => string }).userMessage()
    : fallback;
}

export default function NomineePage() {
  // useSearchParams() forces client rendering, so Next needs a suspense
  // boundary around anything that reads it.
  return (
    <React.Suspense fallback={null}>
      <NomineeForm />
    </React.Suspense>
  );
}

function NomineeForm() {
  // Prefilled from the acceptance page and from the message sent on
  // acceptance, both of which carry `?nomination=`. Typing a UUID by hand was
  // the step people got wrong, and the neutral reply then told them nothing.
  const params = useSearchParams();
  const [nominationUuid, setNominationUuid] = React.useState(params.get("nomination") ?? "");
  const [contact, setContact] = React.useState("");
  const [started, setStarted] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [type, setType] = React.useState<RightsRequestType>("access");
  const [text, setText] = React.useState("");
  const [event, setEvent] = React.useState<RightsTriggerEvent>("death");
  const [evidence, setEvidence] = React.useState<File | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [resent, setResent] = React.useState(false);
  const [resendError, setResendError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<{ reference: string; message: string } | null>(null);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const result = await nomineeStart({ nomination_uuid: nominationUuid.trim(), contact: contact.trim() });
      setStarted(result.message ?? "If the details match, a code has been sent.");
    } catch (err) {
      setError(messageOf(err, "Could not start. Check the reference and try again."));
    } finally {
      setPending(false);
    }
  }

  /**
   * A new code, for the reference and contact already typed.
   *
   * `POST /rights/nominee/start` answers the same sentence whether or not a
   * code went, so this says no more than the first answer did. A code that
   * does go replaces the last one and its count of wrong tries; the request
   * text and the evidence stay where they are.
   */
  async function resend() {
    setResending(true);
    setResent(false);
    setResendError(null);
    setError(null);
    try {
      const result = await nomineeStart({
        nomination_uuid: nominationUuid.trim(),
        contact: contact.trim(),
      });
      setStarted(result.message ?? "If the details match, a code has been sent.");
      setCode("");
      setResent(true);
    } catch (err) {
      setResendError(messageOf(err, "Could not send a new code."));
    } finally {
      setResending(false);
    }
  }

  /** Back to the first step, the request text and the evidence kept. */
  function changeDetails() {
    setStarted(null);
    setCode("");
    setError(null);
    setResent(false);
    setResendError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResent(false);
    setPending(true);
    try {
      setDone(
        await nomineeRequest({
          nomination_uuid: nominationUuid.trim(),
          code: code.trim(),
          request_type: type,
          request_text: text,
          trigger_event: event,
          evidence,
        }),
      );
    } catch (err) {
      setError(messageOf(err, "Could not record the request."));
    } finally {
      setPending(false);
    }
  }

  return (
    <PublicPage
      doors
      icon={UserRoundCheck}
      title="Acting for someone who nominated you"
      lede="If the person who nominated you has died or cannot act, you may exercise the rights they granted you (section 14). We verify you against the contact they recorded, and decide whether the event is evidenced before anything runs."
    >
      <div className="space-y-4">
        {done ? (
          <PublicMessage icon={CheckCheck} title={`Recorded as ${done.reference}`}>
            <p>{done.message}</p>
          </PublicMessage>
        ) : (
          <>
            <section className="chosen chart-in">
              <ChosenHead icon={Fingerprint} title="1. Who you are" />
              <div className="chosen-body">
                <form method="post" onSubmit={start} noValidate className="form-stack">
                  {error && !started && <Alert tone="danger">{error}</Alert>}
                  <FormGrid>
                    <Field
                      label="The nomination reference"
                      hint="In your nomination message."
                      required
                    >
                      {(p) => (
                        <Input
                          {...p}
                          value={nominationUuid}
                          onChange={(e) => setNominationUuid(e.target.value)}
                          autoComplete="off"
                          disabled={Boolean(started)}
                        />
                      )}
                    </Field>
                    <Field
                      label="Your email or mobile"
                      hint="The one they recorded for you. The code goes there."
                      required
                    >
                      {(p) => (
                        <Input
                          {...p}
                          value={contact}
                          onChange={(e) => setContact(e.target.value)}
                          autoComplete="off"
                          disabled={Boolean(started)}
                        />
                      )}
                    </Field>
                  </FormGrid>
                  {started ? (
                    <>
                      {/* Said to everybody alike: a wrong code, an expired one
                          and one cancelled by its fifth wrong try are refused
                          in the same words (2026-11-08). */}
                      <Alert tone="info">
                        <p>{started}</p>
                        <p className="mt-2">
                          A code expires in ten minutes, or after five wrong tries; then
                          send a new one.
                        </p>
                      </Alert>
                      {resent && (
                        <p className="text-sm text-text-muted" role="status">
                          If the details match, a new code is on its way, and the earlier
                          one no longer works.
                        </p>
                      )}
                      {resendError && <Alert tone="danger">{resendError}</Alert>}
                      <DialogFooter>
                        <Button
                          type="button"
                          variant="secondary"
                          loading={resending}
                          onClick={resend}
                        >
                          Resend code
                        </Button>
                        <Button type="button" variant="ghost" onClick={changeDetails}>
                          Change the details
                        </Button>
                      </DialogFooter>
                    </>
                  ) : (
                    <DialogFooter>
                      <Button type="submit" variant="primary" loading={pending} disabled={!nominationUuid || !contact}>
                        Send code
                      </Button>
                    </DialogFooter>
                  )}
                </form>
              </div>
            </section>

            {started && (
              <section className="chosen chart-in">
                <ChosenHead icon={PenLine} title="2. The request" />
                <div className="chosen-body">
                  <form method="post" onSubmit={submit} noValidate className="form-stack">
                    {error && <Alert tone="danger">{error}</Alert>}
                    <CodeField label="The code we sent" value={code} onChange={setCode} />
                    <FormGrid>
                      <Field
                        label="What you are asking for on their behalf"
                        hint={REQUEST_TYPE_COPY[type].blurb}
                        required
                      >
                        {(p) => (
                          <Select {...p} value={type} onChange={(e) => setType(e.target.value as RightsRequestType)}>
                            {RIGHTS_REQUEST_TYPES_TAKEN.map((t) => (
                              <option key={t} value={t}>
                                {REQUEST_TYPE_COPY[t].label} ({REQUEST_TYPE_COPY[t].section})
                              </option>
                            ))}
                          </Select>
                        )}
                      </Field>
                      <Field
                        label="What has happened"
                        hint="The Privacy Office checks the evidence before the request runs."
                        required
                      >
                        {(p) => (
                          <Select {...p} value={event} onChange={(e) => setEvent(e.target.value as RightsTriggerEvent)}>
                            <option value="death">They have died</option>
                            <option value="incapacity">They are unable to act</option>
                          </Select>
                        )}
                      </Field>
                      <Field label="The request" required wide>
                        {(p) => (
                          <Textarea {...p} rows={4} value={text} onChange={(e) => setText(e.target.value)} maxLength={20_000} />
                        )}
                      </Field>
                    </FormGrid>
                    <FileInput
                      label="Evidence"
                      hint="A certificate or a medical letter. PDF or image, up to 25 MB."
                      accept="application/pdf,image/png,image/jpeg"
                      maxBytes={25 * 1024 * 1024}
                      file={evidence}
                      onChange={setEvidence}
                    />
                    <DialogFooter>
                      <Button type="submit" variant="primary" loading={pending} disabled={!code || text.trim().length < 10}>
                        Record the request
                      </Button>
                    </DialogFooter>
                  </form>
                </div>
              </section>
            )}
          </>
        )}

      </div>
      <PublicFoot>
        <Link href="/rights">
          <ArrowLeft aria-hidden="true" />
          Your rights under the Act
        </Link>
      </PublicFoot>
    </PublicPage>
  );
}
