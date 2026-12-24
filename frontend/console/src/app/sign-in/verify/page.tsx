/**
 * MFA step-up.
 *
 * Reached only with a partial session: the password was accepted and this is the
 * one route that session authorises. Every other endpoint answers 401 with
 * `mfa_required` until this completes.
 *
 * The sign-in page hands over `?next=`, the page the person was trying to
 * reach, because this step is where it used to be lost: every staff role steps
 * up with a code, so without it a link in an email always ended on the
 * dashboard.
 */
"use client";

import { ArrowRight, MailCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import { ConsoleAuth } from "@/components/layout/console-auth";
import { AuthPageGate } from "@/components/security";
import { Alert, Button, Field } from "@/components/ui/primitives";
import { OtpInput } from "@/components/ui/sign-in-fields";
import { resendMfa, signOut, verifyMfa } from "@/features/auth";
import { forgetSentTo, useSentTo } from "@/features/auth/sent-to";
import { ApiError, unexpectedErrorMessage } from "@/lib/errors";
import { navigateFresh, safeRedirectPath, useHydrated } from "@/lib/security";
import { useAuth } from "@/providers";

const CODE_LENGTH = 6;

export default function VerifyPage() {
  const sentTo = useSentTo();
  return (
    <ConsoleAuth
      title="OTP verification"
      icon={MailCheck}
      subtitle={
        <span className="font-bold text-success-text">
          An OTP has been sent to {sentTo ?? "your registered email"}
        </span>
      }
      assurances={[
        "A second factor is required for privileged roles",
        "Codes expire after five minutes",
        "Requesting a new code invalidates the previous one",
      ]}
      footer={<p>If you did not try to sign in, tell the Privacy Office.</p>}
    >
      {/* useSearchParams() forces client-side rendering, so Next requires a
          suspense boundary around anything that reads it. Without this the
          whole page bails out of prerendering. */}
      <React.Suspense fallback={<FormSkeleton />}>
        <AuthPageGate step="code">
          <VerifyForm />
        </AuthPageGate>
      </React.Suspense>
    </ConsoleAuth>
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="shimmer h-20 rounded-lg" />
      <div className="shimmer h-10 rounded-lg" />
    </div>
  );
}

function VerifyForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { refresh } = useAuth();
  const hydrated = useHydrated();

  // Carried over from the sign-in page, and attacker-controlled all the same:
  // the URL may have been crafted. Only a same-origin path is honoured, and an
  // absent one means the dashboard.
  const next = safeRedirectPath(params.get("next"), "");
  const destination = next || "/dashboard";
  const signInHref = next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in";

  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  // The boxes stay red until the code is changed; the words stay until the
  // next try, since they may say to wait.
  const [refused, setRefused] = React.useState(false);
  const field = React.useRef<HTMLInputElement>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);

  /**
   * Leave the code step for `href`, ending the half-finished sign-in first.
   *
   * A plain link is not enough: while the password-only session lives, the
   * sign-in page sends its holder straight back here, so "Start over" looped
   * and "Forgotten your password?" was out of reach for anyone whose code went
   * wrong. A failure to end it is ignored - the session expires in minutes,
   * and the person should not be stuck on a page they are trying to leave.
   * A full load, because this page's own gate reacts to the ended session too
   * and would otherwise win the race to `/sign-in`.
   */
  async function leave(href: string) {
    setLeaving(true);
    try {
      await signOut();
    } catch {
      // Already gone, or the network failed: carry on either way.
    }
    navigateFresh(href);
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await verifyMfa({ code });
      forgetSentTo();
      await refresh();
      router.replace(destination);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.userMessage());
        setRefused(true);
        // Back in the boxes with the wrong code taken whole: typing replaces it.
        field.current?.focus();
        field.current?.select();
        // A rate limit here means the code was discarded after too many
        // attempts. Say so, rather than letting them keep typing into a code
        // that no longer exists.
        if (err.isRateLimited) {
          setCode("");
        }
        if (err.isAuthError && !err.needsMfa) {
          // The partial session expired - back to the start, still bound for
          // the same page.
          router.replace(signInHref);
        }
      } else {
        setError(unexpectedErrorMessage(err, "sign-in/verify"));
      }
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setResending(true);
    setError(null);
    try {
      await resendMfa();
      setNotice("A new code has been sent. The previous one no longer works.");
      setCode("");
      setRefused(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.userMessage() : "Could not resend the code.");
    } finally {
      setResending(false);
    }
  }

  return (
    <>
      <form method="post" onSubmit={verify} className="space-y-5" noValidate>
        {error && <Alert tone="danger">{error}</Alert>}
        {notice && <Alert tone="info">{notice}</Alert>}

        <Field label={`${CODE_LENGTH}-digit code`} required>
          {(props) => (
            <OtpInput
              {...props}
              ref={field}
              aria-invalid={refused || undefined}
              length={CODE_LENGTH}
              value={code}
              onChange={(value) => {
                setCode(value);
                setRefused(false);
              }}
              autoFocus
            />
          )}
        </Field>

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          loading={busy}
          // `!hydrated` is the important half. Before React attaches its
          // handler the browser would perform a native submission instead, and
          // a disabled control cannot fire one. See `useHydrated`.
          disabled={!hydrated || code.length !== CODE_LENGTH}
        >
          Verify and continue
          <ArrowRight className="go" aria-hidden="true" />
        </Button>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
        <button
          type="button"
          onClick={resend}
          disabled={resending}
          className="font-bold text-accent-text hover:underline hover:underline-offset-2 disabled:opacity-50"
        >
          {resending ? "Sending…" : "Send a new code"}
        </button>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => leave("/sign-in/reset")}
            disabled={leaving}
            className="text-text-subtle underline underline-offset-2 hover:text-text-muted disabled:opacity-50"
          >
            Forgotten your password?
          </button>
          <button
            type="button"
            onClick={() => leave(signInHref)}
            disabled={leaving}
            className="text-text-subtle underline underline-offset-2 hover:text-text-muted disabled:opacity-50"
          >
            Start over
          </button>
        </div>
      </div>
    </>
  );
}
