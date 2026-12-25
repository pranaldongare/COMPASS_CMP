/**
 * The one shape every error page has (2026-12-25).
 *
 * The code in large pale figures, its first zero drawn as what happened; then
 * what it means in a line, and what to press. It fills the page beside the
 * sidebar, stands alone with the product's name (`whole`), or takes a list's
 * place (`inside`). Drawn by styles/console-errors.css, from the theme's own
 * colours, so a chosen theme and the dark one need nothing more.
 */
"use client";

import * as React from "react";

import { Lockup } from "@/components/layout/console-auth";
import { cn } from "@/lib/format";

export interface ErrorPlace {
  /** The whole window, with the product's name: there is no sidebar here. */
  whole?: boolean;
  /** In place of a list or a panel, under the page's own heading. */
  inside?: boolean;
}

export function ErrorFrame({
  code,
  zero,
  title,
  children,
  actions,
  reference,
  whole,
  inside,
}: ErrorPlace & {
  code: "403" | "404" | "500" | "503";
  /** What is drawn for the code's first zero. */
  zero: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  actions: React.ReactNode;
  /** What the server logged it under: it finds the entry, and says nothing else. */
  reference?: string;
}) {
  const Heading = inside ? "h2" : "h1";
  const page = (
    <section
      role="alert"
      className="err"
      data-code={code}
      data-inside={inside || undefined}
    >
      <p aria-hidden="true" className="err-code">
        <span>{code[0]}</span>
        {zero}
        <span className="err-last">{code[2]}</span>
      </p>
      <Heading className="err-title">
        <span className="sr-only">Error {code}: </span>
        {title}
      </Heading>
      {children && <p className="err-text">{children}</p>}
      <div className="err-acts">{actions}</div>
      {reference && (
        <p className="err-ref">
          Reference <span>{reference}</span>
        </p>
      )}
    </section>
  );
  if (!whole) return page;
  return (
    <main id="main" className="err-whole console-frame">
      <div className="err-brand">
        <Lockup />
      </div>
      {page}
    </main>
  );
}

/** The zero, on a 120 by 160 field, and the white disc that goes with it. */
export function Zero({
  children,
  chip,
  className,
}: {
  children: React.ReactNode;
  chip: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("err-zero", className)}>
      <svg viewBox="0 0 120 160" fill="none">
        {children}
      </svg>
      <span className="err-path">
        <span className="err-chip">{chip}</span>
      </span>
    </span>
  );
}

/** The colours a zero is filled with, from the theme. */
export function ZeroFill({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="20" y1="0" x2="100" y2="160" gradientUnits="userSpaceOnUse">
      <stop stopColor="var(--disc-from)" />
      <stop offset="1" stopColor="var(--disc-to)" />
    </linearGradient>
  );
}
