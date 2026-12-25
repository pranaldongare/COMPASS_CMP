/**
 * The frame round the console's sign-in screens: password, code and reset
 * (2026-12-24). Takes the same props as the shared `AuthLayout`, which the
 * portal keeps; this one is the staff console's alone.
 *
 * At the left, on the pale ground, what the product is for, in one sentence
 * and one picture (`SignInScene`). At the right the one job the visitor came
 * to do, straight on the white. Below `lg` the picture goes and the name heads
 * the form: a person on a phone should meet the form first.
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

import { SignInScene } from "@/components/layout/sign-in-scene";
import { BrandMark } from "@/components/ui/graphics";
import { TwoTone } from "@/components/ui/two-tone";
import { config } from "@/lib/config";
import "@/styles/console-fonts";

export function ConsoleAuth({
  icon: Icon,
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
  /** What this page is about, drawn over its title. */
  icon: LucideIcon;
  /** The form is a long one, so both sides start higher up the page. */
  tall?: boolean;
}) {
  const [lead, tail] = config.pitch.heading.split(/,\s+(.+)/).filter(Boolean);
  return (
    <main
      id="main"
      data-tall={tall || undefined}
      className="console-auth console-frame min-h-dvh lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
    >
      {/* The two titles share a line, and so do the sentences under them. */}
      <section className="auth-ground relative hidden overflow-hidden px-5 lg:block xl:px-8">
        <div className="absolute top-7 left-10 flex h-9 items-center">
          <Lockup />
        </div>
        <div className="auth-block flex flex-col items-center text-center">
          <p className="auth-title">
            {lead}
            {tail && (
              <>
                , <span className="title-tail whitespace-nowrap">{tail}</span>
              </>
            )}
          </p>
          <p className="mt-1.5 text-[0.8125rem] leading-5 text-text-muted">
            {config.pitch.lede}
          </p>
          <SignInScene />
        </div>
      </section>

      {/* One edge: everything starts at the form's left and ends at its right.
          The name (on a phone) and the help link share the line at the top. */}
      <section className="auth-sheet relative flex min-h-dvh flex-col px-6 sm:px-8 lg:min-h-0">
        <div className="absolute inset-x-6 top-6 flex h-9 items-center justify-between sm:inset-x-10 lg:top-7 lg:justify-end">
          <div className="lg:hidden">
            <Lockup />
          </div>
          <Link
            href="/help"
            className="inline-flex items-center gap-1.5 text-[0.8125rem] font-bold text-accent-text hover:underline"
          >
            <CircleHelp className="size-4" aria-hidden="true" />
            Need help?
          </Link>
        </div>
        <div className="auth-block animate-in mx-auto w-full max-w-[23.5rem]">
          <div className="relative">
            <span className="auth-emblem" aria-hidden="true">
              <Icon />
            </span>
            <h1 className="auth-title">
              {/* "Sign in to" stays whole; the product's name takes the green. */}
              <TwoTone tail={title.endsWith(` ${config.productName}`) ? 1 : undefined}>
                {title}
              </TwoTone>
            </h1>
          </div>
          {subtitle && (
            <p className="mt-1.5 text-[0.8125rem] leading-5 text-text-muted">{subtitle}</p>
          )}
          <div className="auth-form mt-6">{children}</div>
          {footer && (
            <div className="mt-5 text-xs leading-[1.125rem] text-text-subtle">{footer}</div>
          )}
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
          <ul className="mx-auto mt-auto flex w-full max-w-[23.5rem] flex-wrap justify-between gap-x-3 gap-y-1.5 pb-5 text-xs whitespace-nowrap text-text-subtle">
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
      <span aria-hidden="true" className="disc size-9">
        <BrandMark className="size-5" />
      </span>
      <span className="text-xl leading-none font-black tracking-tight">
        {config.productName}
      </span>
    </div>
  );
}
