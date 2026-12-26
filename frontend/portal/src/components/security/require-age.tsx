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

import { DialogFooter } from "@/components/ui/dialog";
import { Alert, Button } from "@/components/ui/primitives";
import { useUpdateMe } from "@/features/account/mutations";
import { AdultConfirmation, adultConfirmed } from "@/features/auth/adult-confirmation";
import { ApiError } from "@/lib/errors";
import { cn } from "@/lib/format";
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
        {/* Below the round buttons in the page's top corner, which stand over
            the page; on a phone's Home the bar has a line of its own. */}
        <Alert
          tone="info"
          className={cn("mb-4 md:mt-16", pathname === "/home" ? "mt-4" : "mt-16")}
          title="Please confirm you are over 18"
        >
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

  return (
    <div className="mt-16">
      <AdultConfirmationPrompt />
    </div>
  );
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
    <section className="chosen chart-in mx-auto max-w-xl">
      <div className="chosen-head picture-band">
        <span aria-hidden="true" className="chosen-disc">
          <UserCheck />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h1>Confirm you are over 18</h1>
          <p className="mt-0.5 text-xs text-text-muted">
            The law protects people under 18 differently, and we do not have your
            confirmation yet. We need it before you can give a new consent.
          </p>
        </div>
      </div>
      <div className="chosen-body space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}

        <form method="post" onSubmit={submit} className="form-stack" noValidate>
          <AdultConfirmation
            error={form.formState.errors.adult_confirmed?.message}
            inputProps={form.register("adult_confirmed")}
          />
          <DialogFooter>
            <Button type="submit" variant="primary" disabled={form.formState.isSubmitting}>
              Save and continue
            </Button>
          </DialogFooter>
        </form>

        <p className="text-xs text-text-muted">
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
      </div>
    </section>
  );
}
