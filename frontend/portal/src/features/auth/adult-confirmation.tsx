/**
 * "I confirm I am over 18 years" (0078, 2026-12-03).
 *
 * In place of the date of birth the portal asked for until then: on sign-up,
 * on a consent link's sign-up, and when an account has neither. Section 9 of
 * the DPDP Act turns on it, and there is no guardian route yet, so the server
 * refuses a sign-up without it (`adult_confirmation_required`) and records
 * when it was given. One wording everywhere, so the person reads the same
 * sentence wherever they are asked.
 */
"use client";

import type * as React from "react";
import { z } from "zod";

export const ADULT_CONFIRMATION_TEXT = "I confirm I am over 18 years.";

export const ADULT_CONFIRMATION_NEEDED = "Confirm that you are over 18 years to continue.";

/** The form value: must be ticked. */
export const adultConfirmed = z
  .boolean()
  .refine((v) => v === true, { message: ADULT_CONFIRMATION_NEEDED });

export function AdultConfirmation({
  error,
  inputProps,
}: {
  error?: string;
  /** From react-hook-form's `register("adult_confirmed")`. */
  inputProps: React.InputHTMLAttributes<HTMLInputElement>;
}) {
  const errorId = "adult-confirmed-error";
  return (
    <div>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-4 rounded border-border-strong accent-[var(--accent)]"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          aria-required="true"
          {...inputProps}
        />
        <span>
          {ADULT_CONFIRMATION_TEXT}
          <span className="block text-xs text-text-subtle">
            The law protects people under 18 differently, and we cannot open an account or
            record a consent for them.
          </span>
        </span>
      </label>
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-sm text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
