/**
 * The frame round the console's sign-in screens: password, code and reset
 * (2026-12-24). Takes the same props as the shared `AuthLayout`, which the
 * portal keeps; this one is the staff console's alone.
 *
 * At the left, on the pale ground, the product as a hub: the shield in the
 * middle of its rings and the eight things it looks after around it. At the
 * right the one job the visitor came to do, straight on the white. Below `lg`
 * the hub goes and the name heads the form: a person on a phone should meet the form first.
 *
 * The hub is decorative and is hidden from assistive tech; what it says is in
 * the sentence above it.
 */
"use client";

import {
  Building2,
  Check,
  CircleHelp,
  ClipboardCheck,
  FileText,
  Hourglass,
  KeyRound,
  ListChecks,
  LockKeyhole,
  Scale,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { BrandMark } from "@/components/ui/graphics";
import { TwoTone } from "@/components/ui/two-tone";
import { config } from "@/lib/config";
import "@/styles/console-fonts";

export function ConsoleAuth({
  title,
  subtitle,
  children,
  footer,
  assurances,
  step,
  tall,
}: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** What is true of this step; the console's own three by default. */
  assurances?: string[];
  /** Which of the two steps of signing in this is; none on the reset pages. */
  step?: 1 | 2;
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
      {/* The two sides are set on the same lines: tag beside tag, title beside
          title, the lede beside the steps, and the hub from the top of the
          first field to the foot of the form (`.auth-block`). */}
      <section className="relative hidden overflow-hidden px-5 lg:block xl:px-8">
        <div className="absolute top-7 left-10 flex h-9 items-center">
          <Lockup />
        </div>
        <div className="auth-block flex flex-col items-center text-center">
          <span className="kicker">Privacy management</span>
          <p className="mt-2 text-[1.625rem] leading-8 font-black tracking-[-0.012em]">
            {lead}
            {tail && (
              <>
                , <span className="title-tail whitespace-nowrap">{tail}</span>
              </>
            )}
          </p>
          <p className="mt-3 text-xs leading-6 text-text-muted xl:text-[0.8125rem]">
            {config.pitch.lede}
          </p>
          <div className="mt-6">
            <Hub />
          </div>
        </div>
      </section>

      {/* One edge: everything starts at the form's left and ends at its right.
          The name (on a phone) and the help link share the line at the top. */}
      <section className="auth-sheet relative min-h-dvh px-6 sm:px-8 lg:min-h-0">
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
          <span className="kicker">Staff console</span>
          <h1 className="mt-2 text-[1.625rem] leading-8 font-black tracking-[-0.012em]">
            {/* "Sign in to" stays whole; the product's name takes the blue. */}
            <TwoTone tail={title.endsWith(` ${config.productName}`) ? 1 : undefined}>
              {title}
            </TwoTone>
          </h1>
          {subtitle && (
            <p className="mt-1 text-[0.8125rem] leading-5 text-text-muted">{subtitle}</p>
          )}
          {step && <Steps at={step} />}
          <div className="auth-form mt-6">{children}</div>
          {footer && (
            <div className="mt-5 text-xs leading-[1.125rem] text-text-subtle">{footer}</div>
          )}
          <ul
            className={
              assurances
                ? "mt-5 space-y-1.5 border-t border-border pt-4 text-xs text-text-subtle"
                : "mt-5 flex flex-wrap justify-between gap-x-3 gap-y-1.5 border-t border-border pt-4 text-xs whitespace-nowrap text-text-subtle"
            }
          >
            {(assurances ?? config.pitch.trust).map((t, i) => {
              const Icon = assurances ? Check : (TRUST_ICONS[i] ?? Check);
              return (
                <li key={t} className="flex items-center gap-1.5">
                  <Icon className="size-3.5 shrink-0 text-accent-text" aria-hidden="true" />
                  {t}
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </main>
  );
}

/** Beside `config.pitch.trust`, in its order: the Act, two steps, encryption. */
const TRUST_ICONS: LucideIcon[] = [ShieldCheck, KeyRound, LockKeyhole];

/** Signing in is two steps, and this says which one the visitor is on. */
function Steps({ at }: { at: 1 | 2 }) {
  return (
    <ol
      aria-label="Steps to sign in"
      className="mt-3 flex h-6 items-center gap-2.5 text-[0.8125rem]"
    >
      {["Password", "Email code"].map((name, i) => {
        const n = i + 1;
        const state = n < at ? "done" : n === at ? "now" : "next";
        return (
          <React.Fragment key={name}>
            {i > 0 && (
              <li
                role="presentation"
                className="auth-step-rule"
                data-done={at > i || undefined}
              />
            )}
            <li
              className="auth-step"
              data-state={state}
              aria-current={state === "now" ? "step" : undefined}
            >
              <span className="auth-step-disc tabular">
                {state === "done" ? (
                  <Check className="size-3.5" strokeWidth={3} aria-label="Done:" />
                ) : (
                  n
                )}
              </span>
              {name}
            </li>
          </React.Fragment>
        );
      })}
    </ol>
  );
}

function Lockup() {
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

const AROUND: { icon: LucideIcon; label: string }[] = [
  { icon: FileText, label: "Consent" },
  { icon: ScrollText, label: "Notices" },
  { icon: Scale, label: "Rights requests" },
  { icon: ShieldAlert, label: "Breaches" },
  { icon: ListChecks, label: "Audit trail" },
  { icon: Hourglass, label: "Retention" },
  { icon: Building2, label: "Processors" },
  { icon: ClipboardCheck, label: "Purposes" },
];

/** Rings of the blue, lightest outside; the shield within; eight discs on the
 *  outer ring, from the top, clockwise. */
function Hub() {
  return (
    <div
      aria-hidden="true"
      className="relative aspect-square w-[19.5rem] text-center select-none"
    >
      <Ring inset="6%" className="bg-[#1a77f2]/10" />
      <Ring inset="17%" className="bg-[#1a77f2]/12" />
      <Ring
        inset="30%"
        className="bg-surface shadow-[0_18px_50px_-18px_rgb(26_119_242/0.55)]"
      />
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
        {AROUND.map(({ label }, i) => {
          const a = (i / AROUND.length) * 2 * Math.PI - Math.PI / 2;
          return (
            <React.Fragment key={label}>
              {/* The spoke, and what runs along it towards the shield. */}
              {["hub-spoke", "hub-flow"].map((part) => (
                <line
                  key={part}
                  className={part}
                  x1={(50 + 39 * Math.cos(a)).toFixed(3)}
                  y1={(50 + 39 * Math.sin(a)).toFixed(3)}
                  x2={(50 + 20.5 * Math.cos(a)).toFixed(3)}
                  y2={(50 + 20.5 * Math.sin(a)).toFixed(3)}
                />
              ))}
            </React.Fragment>
          );
        })}
        <circle
          className="pmap-spin"
          cx="50"
          cy="50"
          r="22.6"
          fill="none"
          stroke="#1a77f2"
          strokeWidth="0.5"
          strokeDasharray="0.6 2.2"
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-[32%] grid place-items-center">
        <BrandMark className="size-[4.75rem] text-[#1a77f2]" />
      </div>
      {AROUND.map(({ icon: Icon, label }, i) => {
        const a = (i / AROUND.length) * 2 * Math.PI - Math.PI / 2;
        return (
          <div
            key={label}
            className="absolute w-28 -translate-x-1/2 -translate-y-[1.625rem]"
            style={{
              left: `${(50 + 40 * Math.cos(a)).toFixed(3)}%`,
              top: `${(50 + 40 * Math.sin(a)).toFixed(3)}%`,
            }}
          >
            <span className="disc mx-auto size-11 shadow-[0_10px_22px_-10px_rgb(26_119_242/0.95)] ring-4 ring-surface">
              <Icon className="size-5" />
            </span>
            <span className="mt-1 inline-block rounded-[0.3125rem] bg-surface px-2 py-0.5 text-[0.6875rem] leading-4 font-bold whitespace-nowrap shadow-[0_1px_4px_rgb(11_42_87/0.14)]">
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Ring({ inset, className }: { inset: string; className: string }) {
  return <span className={`absolute rounded-full ${className}`} style={{ inset }} />;
}
