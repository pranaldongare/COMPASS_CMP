/**
 * The sign-in screens' own fields (2026-12-25): an entry with its name above and
 * its icon inside, and the one-time code as six boxes. The staff console has the
 * same two; the look is `.entry` and `.otp` in styles/portal-theme.css.
 */
"use client";

import { CircleAlert, type LucideIcon } from "lucide-react";
import * as React from "react";

type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

/**
 * One entry: its name, then the box. The input is the whole box and the icon
 * is drawn over it, so a press anywhere lands in the field and the browser's
 * autofill colours all of it.
 * The wiring is the shared `Field`'s: a real label, and `aria-describedby` on
 * whichever of error and hint is there.
 */
export function EntryField({
  label,
  icon: Icon,
  hint,
  error,
  required = true,
  children,
}: {
  label: string;
  icon: LucideIcon;
  /** An entry that may be left empty says so in its hint. */
  required?: boolean;
  hint?: string;
  error?: string;
  children: (props: {
    id: string;
    required: boolean;
    "aria-invalid": true | undefined;
    "aria-describedby": string | undefined;
  }) => React.ReactNode;
}) {
  const id = React.useId();
  const note = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="entry-label">
        {label}
      </label>
      <div className="entry" data-invalid={error ? "true" : undefined}>
        {children({
          id,
          required,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": note,
        })}
        <Icon className="entry-icon" aria-hidden="true" />
      </div>
      {error ? (
        <p id={note} role="alert" className="entry-note text-danger-text">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p id={note} className="entry-note text-text-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** The input of an `EntryField`. */
export const EntryInput = React.forwardRef<HTMLInputElement, InputProps>(
  function EntryInput({ className: _className, ...props }, ref) {
    return <input {...props} ref={ref} className="entry-input" />;
  },
);

/** The caret belongs after the last digit, wherever the box was pressed. A
 *  refused code is taken whole instead, so typing the right one replaces it. */
function placeCaret(event: React.SyntheticEvent<HTMLInputElement>) {
  const el = event.currentTarget;
  if (el.getAttribute("aria-invalid") === "true") {
    el.select();
    return;
  }
  if (el.selectionStart === el.selectionEnd) {
    el.setSelectionRange(el.value.length, el.value.length);
  }
}

/**
 * A one-time code, a box to a digit.
 *
 * One real input lies over the boxes, unseen, and the boxes only draw what it
 * holds. Six inputs would look the same and break what matters: a phone
 * offering the code from the message, a paste of the whole code, Backspace,
 * and a screen reader meeting one field with one name.
 */
export const OtpInput = React.forwardRef<
  HTMLInputElement,
  Omit<InputProps, "value" | "onChange" | "type"> & {
    value: string;
    /** The digits alone, cut to length: a pasted "123 456" is a code too. */
    onChange: (value: string) => void;
    length?: number;
  }
>(function OtpInput({ value, onChange, length = 6, className: _className, ...props }, ref) {
  return (
    <div className="otp" data-invalid={props["aria-invalid"] ? "true" : undefined}>
      <input
        {...props}
        ref={ref}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
        onFocus={placeCaret}
        onClick={placeCaret}
        className="otp-input"
      />
      <div className="otp-boxes" aria-hidden="true">
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className="otp-box"
            data-filled={i < value.length || undefined}
            // The box the next digit goes in; the last, once all are full.
            data-next={i === Math.min(value.length, length - 1) || undefined}
          >
            {value[i] ?? ""}
          </span>
        ))}
      </div>
    </div>
  );
});

/** A one-time code with its name over the boxes, wired as `EntryField` is. */
export function CodeField({
  label,
  hint,
  error,
  required = true,
  inputRef,
  ...input
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  /** For a form that moves the cursor here itself. */
  inputRef?: React.Ref<HTMLInputElement>;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  autoFocus?: boolean;
}) {
  const id = React.useId();
  const note = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="entry-label">
        {label}
      </label>
      <OtpInput
        id={id}
        ref={inputRef}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={note}
        {...input}
      />
      {error ? (
        <p id={note} role="alert" className="entry-note text-danger-text">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p id={note} className="entry-note text-text-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
