/**
 * How a form is laid out (2026-12-25, the user's order: one form for the whole
 * platform). Fields stand in even columns that fill the width, and a thin line
 * parts what belongs together. Nothing is hidden: every field is on the page, so
 * an error always has somewhere to show.
 *
 * The same in both apps (frontend/shared-files.txt). Styles: styles/forms.css.
 */
"use client";

import { Search, X, type LucideIcon } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/format";

/* ================================================================= sections */

interface SectionProps {
  /** What this part asks about, for a screen reader. */
  title: string;
  /** Three short answers to a row, or each on a row of its own. Two if left out. */
  columns?: 1 | 2 | 3;
  children: React.ReactNode;
}

/** One part of a long form, a thin line over it. What the part is about is said to
 *  a screen reader only (2026-12-25, the user's order: no names of the parts among
 *  the fields - the fields say it themselves). */
export function FormSection({ title, columns = 2, children }: SectionProps) {
  return (
    <section className="form-section" aria-label={title}>
      <div className="form-grid" data-columns={columns}>
        {children}
      </div>
    </section>
  );
}

/** Fields in even columns, for a form too short to be cut into sections. */
export function FormGrid({
  columns = 2,
  className,
  children,
}: {
  columns?: 1 | 2 | 3;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="form-host">
      <div className={cn("form-grid", className)} data-columns={columns}>
        {children}
      </div>
    </div>
  );
}

/** A long form: its parts one under the other, and nothing beside them. */
export function FormSections({ children }: { children: React.ReactNode }) {
  return <div className="form-sections">{children}</div>;
}

/** A form taken one step at a time: how far it has come, as one line over it. */
export function FormSteps({
  steps,
  at,
  children,
}: {
  steps: ReadonlyArray<{ label: string }>;
  at: number;
  children: React.ReactNode;
}) {
  return (
    <div className="form-steps">
      <ol aria-label="Steps">
        {steps.map(({ label }, i) => (
          <li
            key={label}
            aria-current={i === at ? "step" : undefined}
            data-done={i <= at ? "" : undefined}
          >
            <span className="sr-only">
              {label}
              {i < at && ", done"}
            </span>
          </li>
        ))}
      </ol>
      {children}
    </div>
  );
}

/* ================================================================== choices */

type InputProps = Omit<React.ComponentPropsWithoutRef<"input">, "type" | "title">;

/** The title is the choice's name and the note describes it: read out together they
 *  made one long name. */
function Words({
  id,
  title,
  note,
}: {
  id: string;
  title: React.ReactNode;
  note?: React.ReactNode;
}) {
  return (
    <span className="choice-words">
      <span id={`${id}-name`} className="choice-name">
        {title}
      </span>
      {note && (
        <span id={`${id}-note`} className="choice-note">
          {note}
        </span>
      )}
    </span>
  );
}

/** Yes or no, on one line with a switch at its end. */
export const SwitchRow = React.forwardRef<
  HTMLInputElement,
  InputProps & { title: React.ReactNode; note?: React.ReactNode }
>(({ title, note, className, ...input }, ref) => {
  const id = React.useId();
  return (
    <label className={cn("switch-row", className)}>
      <Words id={id} title={title} note={note} />
      <input
        ref={ref}
        type="checkbox"
        className="switch"
        aria-labelledby={`${id}-name`}
        aria-describedby={note ? `${id}-note` : undefined}
        {...input}
      />
    </label>
  );
});
SwitchRow.displayName = "SwitchRow";

/** Choices that belong together, under one question. */
export function ChoiceGroup({
  label,
  hint,
  error,
  required,
  columns = 2,
  aside,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  columns?: 1 | 2 | 3 | "line";
  /** Over the choices at the right: how many are chosen. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="field is-wide" data-required={required ? "" : undefined}>
      <legend className="field-label">
        {label}
        {required && (
          <span className="field-star" aria-label="required">
            *
          </span>
        )}
      </legend>
      {aside && <p className="field-count">{aside}</p>}
      <div className="form-host">
        <div className="choices" data-columns={columns}>
          {children}
        </div>
      </div>
      {error ? (
        <p role="alert" className="field-error">
          {error}
        </p>
      ) : (
        hint && <p className="field-hint">{hint}</p>
      )}
    </fieldset>
  );
}

/** One of them, as a card: its picture, its name and what it means. */
export const Choice = React.forwardRef<
  HTMLInputElement,
  InputProps & {
    kind?: "radio" | "checkbox";
    icon?: LucideIcon;
    title: React.ReactNode;
    note?: React.ReactNode;
  }
>(({ kind = "radio", icon: Icon, title, note, className, ...input }, ref) => {
  const id = React.useId();
  return (
    <label className={cn("choice", className)}>
      {Icon && (
        <span aria-hidden="true" className="form-disc is-small">
          <Icon />
        </span>
      )}
      <Words id={id} title={title} note={note} />
      <input
        ref={ref}
        type={kind}
        aria-labelledby={`${id}-name`}
        aria-describedby={note ? `${id}-note` : undefined}
        {...input}
      />
    </label>
  );
});
Choice.displayName = "Choice";

export interface PickItem {
  value: string;
  label: string;
  note?: React.ReactNode;
  icon?: LucideIcon;
  disabled?: boolean;
  /** Also found by these words. */
  words?: string;
}

/**
 * Some of many: found by typing, ticked in a list that scrolls by itself, and what
 * is chosen kept over it, where one press takes it away.
 */
export function PickList({
  label,
  hint,
  error,
  required,
  items,
  value,
  onChange,
  find = "Search",
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  items: PickItem[];
  value: string[];
  onChange: (next: string[]) => void;
  /** What the search box asks for. */
  find?: string;
}) {
  const [q, setQ] = React.useState("");
  const wanted = q.trim().toLowerCase();
  const shown = wanted
    ? items.filter((i) => `${i.label} ${i.words ?? ""}`.toLowerCase().includes(wanted))
    : items;
  const chosen = items.filter((i) => value.includes(i.value));
  const toggle = (v: string) =>
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  return (
    <ChoiceGroup
      label={label}
      hint={hint}
      error={error}
      required={required}
      columns={1}
      aside={chosen.length > 0 ? `${chosen.length} selected` : undefined}
    >
      <div className="pick-list" aria-invalid={error ? true : undefined}>
        {items.length > 8 && (
          <div className="pick-find">
            <Search aria-hidden="true" />
            {/* What is searched for is not an answer: the dialog must not count it as
                typing to be saved, nor Enter send the form. */}
            <input
              type="search"
              value={q}
              placeholder={find}
              aria-label={find}
              onInput={(e) => e.stopPropagation()}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
            />
          </div>
        )}
        {chosen.length > 0 && (
          <div className="pick-chosen">
            {chosen.map((item) => (
              <button
                key={item.value}
                type="button"
                className="pick-chip"
                disabled={item.disabled}
                aria-label={`Remove ${item.label}`}
                onClick={() => toggle(item.value)}
              >
                <span>{item.label}</span>
                <X aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
        <div className="pick-rows">
          {shown.map((item) => {
            const Icon = item.icon;
            return (
              <label key={item.value} className="pick-row">
                <input
                  type="checkbox"
                  checked={value.includes(item.value)}
                  disabled={item.disabled}
                  onChange={() => toggle(item.value)}
                />
                <span className="choice-words">
                  <span className="choice-name">{item.label}</span>
                  {item.note && (
                    <span className="choice-note">
                      {Icon && <Icon aria-hidden="true" />}
                      {item.note}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
          {shown.length === 0 && <p className="pick-none">Nothing matches “{q.trim()}”.</p>}
        </div>
      </div>
    </ChoiceGroup>
  );
}

/** One of a few short answers, side by side in one bar. */
export function Segments<T extends string>({
  label,
  hint,
  error,
  required,
  name,
  options,
  value,
  onChange,
  onClear,
  disabled,
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  name?: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T | null;
  onChange: (next: T) => void;
  /** Where no answer is an answer: takes back the one given. */
  onClear?: () => void;
  disabled?: boolean;
}) {
  const own = React.useId();
  return (
    <ChoiceGroup
      label={label}
      hint={hint}
      error={error}
      required={required}
      columns="line"
      aside={
        onClear &&
        value !== null && (
          <button type="button" onClick={onClear}>
            Clear
          </button>
        )
      }
    >
      <div className="segments">
        {options.map((o) => (
          <label key={o.value} className="segment">
            <input
              type="radio"
              name={name ?? own}
              value={o.value}
              checked={value === o.value}
              disabled={disabled}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </ChoiceGroup>
  );
}
