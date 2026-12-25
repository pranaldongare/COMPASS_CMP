/**
 * The frame round the sign-in and sign-up screens (2026-12-25), the portal's own; the
 * shared `AuthLayout` it takes the place of stays shared.
 *
 * At the left a poster (`SignInPoster`): what a person can do here, in one sentence
 * and one picture. At the right the one job the visitor came to do, straight on the
 * white, under a title with its own small sign. The poster stays while a long form is
 * scrolled. Below `lg` it goes and the name heads the form: somebody opening a consent
 * link on a phone should meet the form first.
 */
"use client";

import {
  Check,
  CircleHelp,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { type Art, SignArt } from "@/components/layout/sign-art";
import { SignInPoster } from "@/components/layout/sign-in-scene";
import { BrandMark } from "@/components/ui/graphics";
import { TwoTone } from "@/components/ui/two-tone";
import { config } from "@/lib/config";
import "@/styles/portal-fonts";

export function PortalAuth({
  art,
  title,
  subtitle,
  children,
  footer,
  foot,
}: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  /** Under the form, and part of it. */
  footer?: React.ReactNode;
  /** At the foot of the page: what is true of the portal, unless something else is
   *  given, or `null` for nothing. */
  foot?: React.ReactNode;
  /** What this page is about, beside its title. */
  art: Art;
}) {
  return (
    <main
      id="main"
      className="portal-auth portal-frame min-h-dvh lg:grid lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]"
    >
      {/* The two titles share a line, and so do the sentences under them. */}
      <SignInPoster>
        <div className="auth-corner left-10">
          <Lockup />
        </div>
        <p className="auth-title">
          <TwoTone tail={3}>{config.pitch.heading}</TwoTone>
        </p>
        <p className="auth-lede">{config.pitch.lede}</p>
      </SignInPoster>

      {/* One edge: everything starts at the form's left and ends at its right.
          The name (on a phone) and the help link share the line at the top. */}
      <section className="auth-sheet relative flex min-h-dvh flex-col px-6 sm:px-8 lg:min-h-0">
        <div className="auth-corner inset-x-6 justify-between sm:inset-x-10 lg:justify-end">
          <div className="lg:hidden">
            <Lockup />
          </div>
          <Link href="/help" className="auth-help">
            <CircleHelp aria-hidden="true" />
            Need help?
          </Link>
        </div>
        <div className="auth-block animate-in">
          <header className="auth-head">
            <div className="min-w-0 flex-1">
              <h1 className="auth-title">
                {/* "Sign in to" stays whole; the product's name takes the green. */}
                <TwoTone tail={title.endsWith(` ${config.productName}`) ? 1 : undefined}>
                  {title}
                </TwoTone>
              </h1>
              {subtitle && <p className="auth-lede">{subtitle}</p>}
            </div>
            <SignArt of={art} />
          </header>
          <div className="auth-form">{children}</div>
          {footer && <div className="auth-after">{footer}</div>}
        </div>
        {/* At the foot of the page, not of the form; a long form needs the room. */}
        {foot === undefined ? (
          <ul className="auth-foot">
            {config.pitch.trust.map((t, i) => {
              const Mark = TRUST_ICONS[i] ?? Check;
              return (
                <li key={t} className="flex items-center gap-1.5">
                  <Mark className="text-accent-icon size-3.5 shrink-0" aria-hidden="true" />
                  {t}
                </li>
              );
            })}
          </ul>
        ) : (
          foot && <div className="auth-foot">{foot}</div>
        )}
      </section>
    </main>
  );
}

/** Beside `config.pitch.trust`, in its order: the Act, two steps, encryption. */
const TRUST_ICONS: LucideIcon[] = [ShieldCheck, KeyRound, LockKeyhole];

export function Lockup() {
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden="true" className="disc size-9">
        <BrandMark className="size-5" />
      </span>
      <span className="leading-tight">
        <span className="block text-lg leading-5 font-black tracking-tight text-text">
          {config.productName}
        </span>
        <span className="block text-xs text-text-muted">{config.appName}</span>
      </span>
    </span>
  );
}
