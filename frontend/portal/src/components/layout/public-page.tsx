/**
 * The frame of every page that needs no signing in (2026-12-25): a person's
 * rights, a consent link, an incident report, a nomination, and the links sent to
 * people outside the organisation.
 *
 * It is the signed-in portal with the sidebar laid flat: the same pale blue in a slim
 * bar from edge to edge, the product's name in its left corner and Help and signing
 * in in the right one, wherever the page's own column stands. Under it the page's icon and name, one sentence, and
 * white cards on the pale ground. What is read here is often a legal text, so
 * nothing else is drawn.
 */
"use client";

import { ArrowRight, CircleHelp, KeyRound, type LucideIcon, RotateCw } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { ChosenHead } from "@/components/data-display/pick-list";
import { Lockup } from "@/components/layout/portal-auth";
import { Alert, Button } from "@/components/ui/primitives";
import { CodeField } from "@/components/ui/sign-in-fields";
import { cn } from "@/lib/format";
import "@/styles/portal-fonts";

export function PublicPage({
  icon: Icon,
  title,
  named = true,
  lede,
  wide = false,
  doors = false,
  steps = false,
  children,
}: {
  icon: LucideIcon;
  title: string;
  /** The title is the page's h1; not on a page whose steps have their own. */
  named?: boolean;
  lede?: React.ReactNode;
  /** Two columns' worth, not one column to read. */
  wide?: boolean;
  /** The way to sign in, for somebody who may have an account. */
  doors?: boolean;
  /** Done in steps, a form and then a notice: room between one column and two. */
  steps?: boolean;
  children: React.ReactNode;
}) {
  const Title = named ? "h1" : "p";
  return (
    <div className="portal-frame min-h-dvh">
      <header className="portal-bar public-bar no-print">
        <div className="public-in">
          <Lockup />
          <nav aria-label="Help and signing in" className="flex items-center gap-1.5">
            <Link href="/help" className="public-link">
              <CircleHelp aria-hidden="true" />
              <span className="max-sm:sr-only">Help</span>
            </Link>
            {doors && (
              <Link href="/sign-in" className="public-link is-door">
                <KeyRound aria-hidden="true" />
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main id="main" className={cn("portal-sheet", steps && "has-steps")}>
        <div className={cn("public-in public-body", wide && "is-wide")}>
          <div className="public-head">
            <span aria-hidden="true" className="disc title-disc">
              <Icon />
            </span>
            <div className="min-w-0">
              <Title className="page-title">{title}</Title>
              {lede && <p className="public-lede">{lede}</p>}
            </div>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

/** One thing to say in place of the page: a link that is no good, an outage, or
 *  that it is done. */
export function PublicMessage({
  icon: Icon,
  title,
  heading: Heading = "h2",
  children,
  actions,
}: {
  icon: LucideIcon;
  title: string;
  heading?: "h1" | "h2";
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <section className="public-message chosen">
      <span aria-hidden="true" className="public-message-disc picture-band">
        <Icon />
      </span>
      <Heading>{title}</Heading>
      {children && <div className="public-message-text">{children}</div>}
      {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
    </section>
  );
}

/** The ways on from a page, at its foot. */
export function PublicFoot({ children }: { children: React.ReactNode }) {
  return <nav className="public-foot no-print">{children}</nav>;
}

/**
 * What stands before a page opened by a link: a code to the contact the link was
 * sent to. The page has the state and the requests; this is how they look.
 */
export function CodePanel({
  icon,
  title,
  note,
  children,
  sent,
  error,
  code,
  onCode,
  onSend,
  onOpen,
  open,
  sending,
  opening,
  foot,
}: {
  icon: LucideIcon;
  title: React.ReactNode;
  note?: React.ReactNode;
  /** Where the code goes, and what it opens. */
  children: React.ReactNode;
  /** What the server said about the code; none until one was asked for. */
  sent: React.ReactNode;
  error: string | null;
  code: string;
  onCode: (code: string) => void;
  onSend: () => void;
  onOpen: (event: React.FormEvent) => void;
  /** The button that opens it: "Open the ticket". */
  open: string;
  sending: boolean;
  opening: boolean;
  foot?: React.ReactNode;
}) {
  return (
    <section className="chosen chart-in mx-auto max-w-xl">
      <ChosenHead icon={icon} title={title} note={note} />
      <div className="chosen-body space-y-4 text-sm">
        <p>{children}</p>
        {error && <Alert tone="danger">{error}</Alert>}
        {sent ? (
          <>
            <p className="text-text-muted" role="status">
              {sent}
            </p>
            <form method="post" noValidate onSubmit={onOpen} className="space-y-4">
              <CodeField label="Six-digit code" value={code} onChange={onCode} />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  loading={opening}
                  disabled={code.length !== 6 || sending}
                >
                  {open}
                  <ArrowRight aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  loading={sending}
                  disabled={opening}
                  onClick={onSend}
                >
                  <RotateCw aria-hidden="true" />
                  Resend code
                </Button>
              </div>
            </form>
          </>
        ) : (
          <Button variant="primary" loading={sending} onClick={onSend}>
            Send code
            <ArrowRight aria-hidden="true" />
          </Button>
        )}
        {foot && <p className="text-xs text-text-subtle">{foot}</p>}
      </div>
    </section>
  );
}
