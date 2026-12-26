/**
 * The frame round the console's sign-in screens: password, code and reset
 * (2026-12-24). Takes the same props as the shared `AuthLayout`, which the
 * portal keeps; this one is the staff console's alone.
 *
 * At the left a poster: what the product is for, in one sentence, over a picture
 * of it at work (`SignInPoster`). At the right the one job the visitor came to do,
 * straight on the white. Below `lg` the poster goes and the name heads the form: a
 * person on a phone should meet the form first.
 */
"use client";

import {
  Check,
  CircleHelp,
  KeyRound,
  LockKeyhole,
  type LucideIcon,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { type Art, SignArt } from "@/components/layout/sign-art";
import { SignInPoster } from "@/components/layout/sign-in-scene";
import { BrandTile } from "@/components/layout/brand";
import { BrandWord } from "@/components/ui/graphics";
import { TwoTone } from "@/components/ui/two-tone";
import { config } from "@/lib/config";
import "@/styles/console-fonts";

export function ConsoleAuth({
  art,
  title,
  subtitle,
  children,
  footer,
  assurances,
  tall,
}: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** What is true of this step; the console's own three by default. */
  assurances?: string[];
  /** What this page is about, in 3D beside its title. */
  art: Art;
  /** The form is a long one, so it starts higher up the page. */
  tall?: boolean;
}) {
  const [lead, tail] = config.pitch.heading.split(/,\s+(.+)/).filter(Boolean);
  return (
    <main
      id="main"
      data-tall={tall || undefined}
      className="console-auth console-frame min-h-dvh lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
    >
      <SignInPoster>
        <div className="auth-corner">
          <Lockup />
        </div>
        <p className="auth-title">
          {lead}
          {tail && (
            <>
              , <span className="title-tail whitespace-nowrap">{tail}</span>
            </>
          )}
        </p>
        <p className="auth-lede">{config.pitch.lede}</p>
      </SignInPoster>

      {/* One edge: everything starts at the form's left and ends at its right.
          The name (on a phone) and the help link share the line at the top. */}
      <section className="auth-sheet relative flex min-h-dvh flex-col px-6 sm:px-8 lg:min-h-0">
        <div className="auth-top">
          <div className="lg:hidden">
            <Lockup />
          </div>
          <Link href="/help" className="auth-help">
            <CircleHelp aria-hidden="true" />
            Need help?
          </Link>
        </div>
        <div className="auth-block animate-in">
          <div className="auth-head">
            <div className="min-w-0 flex-1">
              <h1 className="auth-title">
                {/* "Sign in to" stays whole; the product's name takes the blue. */}
                <TwoTone tail={title.endsWith(` ${config.productName}`) ? 1 : undefined}>
                  {title}
                </TwoTone>
              </h1>
              {subtitle && <p className="auth-lede">{subtitle}</p>}
            </div>
            <SignArt of={art} />
          </div>
          <div className="auth-form">{children}</div>
          {footer && <div className="auth-after">{footer}</div>}
          {assurances && (
            <ul className="mt-5 space-y-1.5 border-t border-border pt-4 text-xs text-text-subtle">
              {assurances.map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check
                    className="text-accent-icon size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  {t}
                </li>
              ))}
            </ul>
          )}
        </div>
        {/* At the foot of the page, not of the form; a long form needs the room. */}
        {!assurances && !tall && (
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
        )}
      </section>
    </main>
  );
}

/** Beside `config.pitch.trust`, in its order: the Act, two steps, encryption. */
const TRUST_ICONS: LucideIcon[] = [ShieldCheck, KeyRound, LockKeyhole];

export function Lockup() {
  return (
    <div className="relative flex items-center gap-2.5">
      <BrandTile className="size-10" />
      <span className="text-xl leading-none font-black tracking-tight">
        <BrandWord name={config.productName} />
      </span>
    </div>
  );
}
