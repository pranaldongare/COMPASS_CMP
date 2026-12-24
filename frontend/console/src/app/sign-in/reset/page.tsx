/**
 * Password reset.
 *
 * This page existed as a link before it existed as a page: sign-in offered
 * "Forgotten your password?" pointing at a route that 404'd, and Next's
 * prefetch made that 404 fire on every visit to sign-in. The API had both
 * endpoints all along.
 *
 * Two steps in one screen, because they are one task and the code arrives in
 * seconds. Splitting them across routes would lose the address the person
 * already typed, and asking for it twice is asking somebody who has just
 * forgotten one thing to remember another.
 *
 * The security property that shapes the copy: **the server answers identically
 * whether the address is registered or not.** So the confirmation says "if that
 * address is registered" rather than "check your email" — the second would
 * confirm an account exists to anybody who types an address in, which is an
 * account-enumeration oracle with a friendly face.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  KeyRound,
  LockKeyhole,
  Mail,
  MailCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Controller, useForm } from "react-hook-form";

import { ConsoleAuth } from "@/components/layout/console-auth";
import { Alert, Button, Field } from "@/components/ui/primitives";
import {
  EntryField,
  EntryInput,
  OtpInput,
  PasswordInput,
} from "@/components/ui/sign-in-fields";
import {
  confirmPasswordReset,
  requestPasswordReset,
  resetConfirmSchema,
  resetRequestSchema,
  type ResetConfirmValues,
  type ResetRequestValues,
} from "@/features/auth";
import { ApiError, unexpectedErrorMessage } from "@/lib/errors";
import { useHydrated } from "@/lib/security";

export default function ResetPage() {
  return (
    // useSearchParams() forces client-side rendering, so Next requires a
    // suspense boundary around anything that reads it. Without this the whole
    // page bails out of prerendering.
    <React.Suspense fallback={<ResetSkeleton />}>
      <ResetFlow />
    </React.Suspense>
  );
}

function ResetSkeleton() {
  return (
    <ConsoleAuth icon={KeyRound} title="Reset your password">
      <div className="space-y-4" aria-hidden="true">
        <div className="shimmer h-16 rounded-lg" />
        <div className="shimmer h-10 rounded-lg" />
      </div>
    </ConsoleAuth>
  );
}

/**
 * The address a link may already have told us.
 *
 * It is whatever was in the URL somebody clicked, and this page reads it back
 * to them, so it is checked before it is shown: an unchecked value lets a
 * crafted link put an attacker's sentence on this organisation's sign-in page.
 * Anything that is not an address is ignored rather than rejected — the person
 * is then simply asked for theirs, which is the page working normally.
 */
function invitedEmail(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : null;
}

function ResetFlow() {
  const params = useSearchParams();
  // A new member of staff arrives here from the invitation, holding the message
  // that carries the code. Asking them to type their address and wait would
  // send a second code and quietly invalidate the one they are looking at.
  const invited = invitedEmail(params.get("email"));
  const [sentTo, setSentTo] = React.useState<string | null>(invited);
  const [fromInvitation, setFromInvitation] = React.useState(Boolean(invited));

  const title = !sentTo
    ? "Reset your password"
    : fromInvitation
      ? "Set your password"
      : "Check your email";

  const subtitle = !sentTo
    ? "We will send a code to your registered email address."
    : fromInvitation
      ? `Enter the code sent to ${sentTo} and choose a password.`
      : `If ${sentTo} is registered, a six-digit code is on its way. It is valid for a few minutes.`;

  return (
    <ConsoleAuth
      icon={sentTo ? MailCheck : KeyRound}
      title={title}
      subtitle={subtitle}
      tall={Boolean(sentTo)}
      // The second step has its own row of links, and this is one of them.
      footer={sentTo ? undefined : <BackToSignIn />}
    >
      {sentTo ? (
        <ConfirmStep
          email={sentTo}
          onStartOver={() => {
            setSentTo(null);
            setFromInvitation(false);
          }}
        />
      ) : (
        <RequestStep
          onSent={(email) => {
            setSentTo(email);
            setFromInvitation(false);
          }}
        />
      )}
    </ConsoleAuth>
  );
}

function BackToSignIn() {
  return (
    <Link
      href="/sign-in"
      className="inline-flex items-center gap-1.5 text-xs text-text-subtle underline underline-offset-2 hover:text-text-muted"
    >
      <ArrowLeft className="size-3.5" aria-hidden="true" />
      Back to sign in
    </Link>
  );
}

function RequestStep({ onSent }: { onSent: (email: string) => void }) {
  const hydrated = useHydrated();
  const [error, setError] = React.useState<string | null>(null);

  const form = useForm<ResetRequestValues>({
    resolver: zodResolver(resetRequestSchema),
    defaultValues: { email: "" },
    mode: "onBlur",
  });

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await requestPasswordReset(values);
      onSent(values.email);
    } catch (err) {
      // A rate limit is the one failure worth naming: the person has asked
      // several times and needs to know that waiting is the answer, not that
      // their address is wrong.
      setError(
        err instanceof ApiError
          ? err.userMessage()
          : unexpectedErrorMessage(err, "sign-in/reset"),
      );
    }
  });

  return (
    <form method="post" onSubmit={submit} className="space-y-4" noValidate>
      {error && <Alert tone="danger">{error}</Alert>}

      <EntryField
        label="Email address"
        icon={Mail}
        error={form.formState.errors.email?.message}
        hint="The address your account was created with."
      >
        {(p) => (
          <EntryInput
            {...p}
            {...form.register("email")}
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="you@organisation.example"
          />
        )}
      </EntryField>

      <Button
        type="submit"
        variant="primary"
        className="w-full"
        loading={form.formState.isSubmitting}
        disabled={!hydrated}
      >
        Send the code
        <ArrowRight className="go" aria-hidden="true" />
      </Button>
    </form>
  );
}

function ConfirmStep({ email, onStartOver }: { email: string; onStartOver: () => void }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [resent, setResent] = React.useState(false);

  const form = useForm<ResetConfirmValues>({
    resolver: zodResolver(resetConfirmSchema),
    defaultValues: { email, code: "", new_password: "", confirm_password: "" },
    mode: "onBlur",
  });

  /**
   * A new code to the address already shown, in either mode.
   *
   * The confirm step refuses a wrong code, an expired one and one cancelled by
   * its fifth wrong try in the same words, to everybody (2026-11-08), so it
   * cannot tell the person to ask for another; this is how they do. The
   * request answers the same whether or not the address is registered, which
   * is why the confirmation below is conditional. A new code replaces the
   * last, an invitation's included, and lasts as long as a reset code does.
   */
  async function resend() {
    setResending(true);
    setResent(false);
    setError(null);
    try {
      await requestPasswordReset({ email });
      form.resetField("code");
      setResent(true);
    } catch (err) {
      // Leaving the empty Code field for this button checked it on the way;
      // that is not an error the person made, and the failure is said above.
      form.clearErrors("code");
      setError(
        err instanceof ApiError
          ? err.userMessage()
          : unexpectedErrorMessage(err, "sign-in/reset"),
      );
    } finally {
      setResending(false);
    }
  }

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    setResent(false);
    try {
      await confirmPasswordReset({
        email: values.email,
        code: values.code,
        new_password: values.new_password,
      });
      setDone(true);
      // Long enough to read the confirmation, short enough not to feel stuck.
      setTimeout(() => router.replace("/sign-in"), 2500);
    } catch (err) {
      if (err instanceof ApiError) {
        const fields = err.fieldErrors();
        for (const [name, message] of Object.entries(fields)) {
          if (name === "code" || name === "new_password" || name === "email") {
            form.setError(name as keyof ResetConfirmValues, { message });
          }
        }
        if (Object.keys(fields).length === 0) setError(err.userMessage());
      } else {
        setError(unexpectedErrorMessage(err, "sign-in/reset"));
      }
    }
  });

  if (done) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Password changed">
          <span className="inline-flex items-center gap-2">
            <MailCheck className="size-4" aria-hidden="true" />
            Every other session has been signed out. Taking you to sign in…
          </span>
        </Alert>
        <BackToSignIn />
      </div>
    );
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-4" noValidate>
      {error && <Alert tone="danger">{error}</Alert>}

      <Field label="Code" error={form.formState.errors.code?.message} required>
        {(p) => (
          <Controller
            control={form.control}
            name="code"
            // The one field here that a phone can fill from the message.
            render={({ field }) => <OtpInput {...p} {...field} autoFocus />}
          />
        )}
      </Field>
      {/* Said to everybody alike, and kept apart from the field's hint, which
          gives way to the field's error - the moment this is needed. */}
      <p className="-mt-1 text-xs leading-[1.125rem] text-balance text-text-subtle">
        A code stops working once it expires, or after five wrong tries; then send a new
        one.
      </p>

      <EntryField
        label="New password"
        icon={LockKeyhole}
        error={form.formState.errors.new_password?.message}
        hint="At least 8 characters. A phrase you can remember beats a short jumble."
      >
        {(p) => (
          <PasswordInput
            {...p}
            {...form.register("new_password")}
            autoComplete="new-password"
            placeholder="Choose a password"
          />
        )}
      </EntryField>

      <EntryField
        label="Confirm new password"
        icon={LockKeyhole}
        error={form.formState.errors.confirm_password?.message}
      >
        {(p) => (
          <PasswordInput
            {...p}
            {...form.register("confirm_password")}
            autoComplete="new-password"
            placeholder="Type it once more"
          />
        )}
      </EntryField>

      <Button
        type="submit"
        variant="primary"
        className="w-full"
        loading={form.formState.isSubmitting}
        disabled={!hydrated}
      >
        Set the new password
        <ArrowRight className="go" aria-hidden="true" />
      </Button>

      {resent && (
        <p role="status" className="text-xs text-text-muted">
          If {email} is registered, a new code is on its way, and the earlier one no longer
          works.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pt-1 text-xs text-text-subtle">
        <BackToSignIn />
        <button
          type="button"
          onClick={resend}
          disabled={resending || !hydrated}
          className="underline underline-offset-2 hover:text-text-muted disabled:no-underline disabled:opacity-60"
        >
          {resending ? "Sending…" : "Send a new code"}
        </button>
        <button
          type="button"
          onClick={onStartOver}
          className="underline underline-offset-2 hover:text-text-muted"
        >
          Use a different address
        </button>
      </div>
    </form>
  );
}
