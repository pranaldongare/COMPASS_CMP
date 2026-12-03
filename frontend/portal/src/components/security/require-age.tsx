/**
 * An account whose age nobody knows is asked for it before anything else.
 *
 * Since 0078 (2026-12-03) the question is a confirmation - "I confirm I am
 * over 18 years" - not a date of birth. Many accounts were created through a
 * consent link that never asked, and section 9 turns on it: until the platform
 * knows, it cannot tell an adult from a child, and the server refuses a new
 * consent (`age_required`). The decision taken for those accounts is to ask at
 * the next sign-in rather than wait until a consent fails, so every page here
 * holds for the answer - except the ones a person must always be able to
 * reach. Withdrawing a consent is not a consent, and neither is exercising a
 * right, so `/my-consents`, `/my-requests` and `/my-nominations` stay open
 * without it and carry a reminder instead - and so does `/home`, which only
 * summarises them and is where she lands after signing in.
 *
 * `is_minor` is the server's answer (a date of birth on record, else the
 * confirmation): **null means unknown, not adult**. A known child is not held
 * here - the server refuses what it must refuse, and says so where it happens.
 *
 * Like `RequireSection`, this is not a security boundary: the gate that matters
 * is the server's refusal to record the consent. This is the product asking the
 * question at the moment it can be answered, instead of at a counter where the
 * person is trying to consent.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { UserCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Alert, Button, Card, CardBody } from "@/components/ui/primitives";
import { useUpdateMe } from "@/features/account/mutations";
import { AdultConfirmation, adultConfirmed } from "@/features/auth/adult-confirmation";
import { ApiError } from "@/lib/errors";
import { useAuth } from "@/providers";

/** The pages that never wait for the confirmation. */
// My nominations too: the nomination cards lived on My requests until October
// 2026, and acting for someone, or arranging who acts for you, must not wait
// on the age question any more than a request does.
// Home too (2026-10-11): it is where sign-in lands, and it shows only what
// those three pages show.
const ALWAYS_OPEN = ["/home", "/my-consents", "/my-requests", "/my-nominations"] as const;

function alwaysOpen(pathname: string): boolean {
  return ALWAYS_OPEN.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function RequireAge({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { me } = useAuth();

  // Known, either way, or not resolved yet: nothing to ask.
  if (!me || me.is_minor !== null) return <>{children}</>;

  if (alwaysOpen(pathname)) {
    return (
      <>
        <Alert tone="info" className="mb-4" title="Please confirm you are over 18">
          You can withdraw a consent or make a request without it, but we need it before you
          give a new consent.{" "}
          {/* The account page is held for the answer, so it asks there. The
              root only redirects to Home, which does not. */}
          <Link href="/account" className="underline underline-offset-2">
            Confirm now
          </Link>
          .
        </Alert>
        {children}
      </>
    );
  }

  return <AdultConfirmationPrompt />;
}

const schema = z.object({ adult_confirmed: adultConfirmed });
type Values = z.infer<typeof schema>;

export function AdultConfirmationPrompt({ onSaved }: { onSaved?: () => void } = {}) {
  const { refresh } = useAuth();
  const update = useUpdateMe();
  const [error, setError] = React.useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { adult_confirmed: false },
  });

  const submit = form.handleSubmit(async () => {
    setError(null);
    try {
      await update.mutateAsync({ adult_confirmed: true });
      await refresh();
      onSaved?.();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.userMessage() : "Could not save your confirmation.",
      );
    }
  });

  return (
    <div className="mx-auto max-w-lg py-10">
      <Card>
        <CardBody className="space-y-4">
          <div className="flex items-start gap-3">
            <UserCheck className="mt-0.5 size-5 text-accent-text" aria-hidden="true" />
            <div>
              <h1 className="text-lg font-semibold">Confirm you are over 18</h1>
              <p className="mt-1 text-sm text-text-muted">
                The law protects people under 18 differently, and we do not have your
                confirmation yet. We need it before you can give a new consent.
              </p>
            </div>
          </div>

          {error && <Alert tone="danger">{error}</Alert>}

          <form method="post" onSubmit={submit} className="space-y-4" noValidate>
            <AdultConfirmation
              error={form.formState.errors.adult_confirmed?.message}
              inputProps={form.register("adult_confirmed")}
            />
            <Button type="submit" variant="primary" disabled={form.formState.isSubmitting}>
              Save and continue
            </Button>
          </form>

          <p className="text-xs text-text-subtle">
            You can still{" "}
            <Link href="/my-consents" className="underline underline-offset-2">
              withdraw a consent
            </Link>{" "}
            or{" "}
            <Link href="/my-requests" className="underline underline-offset-2">
              make a request
            </Link>{" "}
            without it.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
