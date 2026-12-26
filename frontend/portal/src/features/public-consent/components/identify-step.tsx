/**
 * Step one: who is signing this.
 *
 * The link authenticates a person who already has an account; it does not
 * enrol one. That is the whole of this step's design, and the reason it asks
 * for a contact rather than a name, a mobile and an email:
 *
 * **Consent has to be attributable to somebody the register already knows.**
 * A record created from details typed at a collection site, confirmed by a code
 * sent to the same details, proves only that whoever stood there could read one
 * message. Binding the artefact to an existing data principal is what lets her
 * find it afterwards, withdraw it, and exercise her rights against it.
 *
 * **One contact, not two.** She proves one medium she already registered; the
 * others were proved when she signed up. Collecting a second here would be
 * personal data taken for no purpose, which is the thing this system exists to
 * prevent.
 *
 * **The mobile is the default** because a collection site is a place people
 * stand with a phone, and because a data principal may hold a mobile and no
 * email at all - the register allows exactly that.
 *
 * The reply to a code request is the same sentence whether or not the contact
 * is on the register, so this screen cannot tell somebody else's number from a
 * stranger's. That is why "create an account" is offered to everybody rather
 * than shown only to people who need it: the alternative is a screen that
 * answers "is this number registered?" to anyone who types one in.
 */
"use client";

import { ArrowRight, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";

import { ChosenHead } from "@/components/data-display/pick-list";
import { Button, Field, Input } from "@/components/ui/primitives";
import { handOverContact } from "@/features/auth/contact-handover";
import { type Medium, MediumChoice } from "@/features/auth/medium-choice";
import { requestOtp } from "@/features/public-consent/api";
import { LanguageSelect } from "@/features/public-consent/components/language-select";
import { ApiError } from "@/lib/errors";
import type { LanguageCode } from "@/types";

export function IdentifyStep({
  token,
  onDone,
  onError,
  languages = [],
  language,
  onLanguageChange,
}: {
  token: string;
  onDone: (contact: string) => void;
  onError: (message: string | null) => void;
  /** The notice's approved renditions. Offered here, first, when there is a
   *  choice: somebody who reads Tamil should not have to get through two
   *  English steps to find it (review UX-4). */
  languages?: LanguageCode[];
  language?: LanguageCode;
  onLanguageChange?: (next: LanguageCode) => void;
}) {
  const router = useRouter();
  const [medium, setMedium] = React.useState<Medium>("mobile");
  const [contact, setContact] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    onError(null);
    try {
      await requestOtp(token, contact);
      onDone(contact);
    } catch (err) {
      if (err instanceof ApiError && err.code === "account_not_found") {
        // No account for that contact (2026-11-16): to sign-up, which says so,
        // has it filled in, and comes back to this link afterwards. The
        // contact goes through this tab's storage, not the URL (SEC-6).
        handOverContact(contact, "sign-up");
        const to = new URLSearchParams({
          unregistered: "1",
          next: `/c/${token}`,
        });
        router.push(`/sign-up?${to.toString()}`);
        return;
      }
      onError(err instanceof ApiError ? err.userMessage() : "Could not send a code.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="chosen chart-in">
      <ChosenHead
        icon={UserRound}
        title="Your details"
        note="Confirm your mobile number or email to read the notice and make your choices."
        actions={
          languages.length > 1 &&
          language &&
          onLanguageChange && (
            <LanguageSelect
              id="notice-language"
              label="Read the notice in"
              languages={languages}
              value={language}
              onChange={onLanguageChange}
            />
          )
        }
      />
      <div className="chosen-body">
        {/* `method="post"`: before React attaches its handler the browser would
            submit natively, and HTML's default is GET - which would put the
            contact in the URL, the access log and the next Referer header. */}
        <form method="post" onSubmit={submit} className="space-y-4" noValidate>
          <MediumChoice
            legend="Send my code to"
            value={medium}
            onChange={(next) => {
              setMedium(next);
              setContact("");
            }}
          />

          <Field
            label={medium === "mobile" ? "Mobile number" : "Email address"}
            hint="The one your account is registered with."
            required
          >
            {(props) => (
              <Input
                {...props}
                type={medium === "mobile" ? "tel" : "email"}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                autoComplete={medium === "mobile" ? "tel" : "email"}
                placeholder={medium === "mobile" ? "+91 ..." : "you@example.org"}
                autoFocus
              />
            )}
          </Field>

          <Button type="submit" variant="primary" loading={busy} disabled={!contact.trim()}>
            Send the code
            <ArrowRight aria-hidden="true" />
          </Button>
        </form>

        <p className="chosen-foot">
          No account yet?{" "}
          <a
            href={`/sign-up?next=${encodeURIComponent(`/c/${token}`)}`}
            className="font-semibold text-accent-text underline underline-offset-2"
          >
            Create one
          </a>{" "}
          - it takes a minute, and this page will be waiting when you come back.
        </p>
      </div>
    </section>
  );
}
