/**
 * What narrows a list: a search that follows the typing, a choice, a date. Each is
 * a pill, green once it is set. The staff console's, for `FilterBar`.
 */
"use client";

import { CalendarDays, type LucideIcon, Search, X } from "lucide-react";
import * as React from "react";

import { Input } from "@/components/ui/primitives";
import { todayLocal } from "@/lib/dates";
import { cn } from "@/lib/format";

export interface FilterOption {
  value: string;
  label: string;
}

/** The pill shape every filter shares. */
function pillClass(set: boolean): string {
  return cn(
    "flex h-9 max-w-full items-center rounded-full border shadow-[var(--shadow-xs)] transition-colors",
    "focus-within:ring-3 focus-within:ring-[var(--accent-border)]/45",
    set
      ? "border-accent-border bg-accent-subtle"
      : "border-border bg-surface hover:border-border-strong",
  );
}

/** The small disc holding a filter's icon: filled once the filter is set. */
function IconDisc({ icon, set }: { icon: LucideIcon; set: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-full transition-colors",
        set ? "bg-accent text-accent-contrast" : "bg-accent-subtle text-accent-text",
      )}
    >
      {React.createElement(icon, { className: "size-3.5" })}
    </span>
  );
}

export function FilterSelect({
  icon,
  label,
  value,
  onChange,
  options,
  allLabel,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  /** The "everything" choice. */
  allLabel: string;
}) {
  const id = React.useId();
  const set = Boolean(value);
  // A filter that is set turns green and gains an x, so what narrows the list is
  // visible at a glance and one click undoes it.
  return (
    <div className={cn(pillClass(set), "pl-1.5")}>
      <label
        id={`${id}-label`}
        htmlFor={id}
        className="flex shrink-0 cursor-pointer items-center gap-2 pr-1 text-xs font-medium whitespace-nowrap text-text-subtle"
      >
        <IconDisc icon={icon} set={set} />
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "h-full max-w-48 min-w-0 cursor-pointer appearance-none truncate rounded-r-full bg-transparent pl-1 text-sm font-semibold outline-none",
          set ? "pr-1" : "select-chevron pr-9",
          set ? "text-accent-text" : "text-text",
        )}
      >
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {set && (
        <button
          type="button"
          onClick={() => onChange("")}
          // Named apart from the field, so "Status" finds the select alone;
          // which filter it clears is its description.
          aria-label="Clear filter"
          aria-describedby={`${id}-label`}
          title={`Clear ${label}`}
          className="mr-1.5 grid size-6 shrink-0 place-items-center rounded-full text-accent-text transition-colors hover:bg-accent/15"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** How long typing pauses before the list follows it. */
const SEARCH_DEBOUNCE_MS = 350;

/**
 * Search that follows the typing.
 *
 * The list updates once typing pauses, and at once on Enter; the × empties it.
 * `value` is the search in force - usually the URL's - and the box follows it
 * when it changes elsewhere, as when the filter's chip is cleared.
 */
export function SearchBox({
  label = "Search",
  placeholder,
  onSubmit,
  value = "",
}: {
  label?: string;
  placeholder?: string;
  onSubmit: (term: string) => void;
  value?: string;
}) {
  const id = React.useId();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [term, setTerm] = React.useState(value);
  // The last term handed to the list: a pause after typing back to it, or an
  // Enter on it, must not reset the list's pagination for nothing.
  const [sent, setSent] = React.useState(value);
  const submit = React.useRef(onSubmit);
  React.useEffect(() => {
    submit.current = onSubmit;
  });

  // The search in force changed without the box - a chip cleared, Back
  // pressed. Adjusted while rendering, as React recommends, rather than in an
  // effect that would paint the stale term first.
  const [seen, setSeen] = React.useState(value);
  if (seen !== value) {
    setSeen(value);
    setTerm(value);
    setSent(value);
  }

  const send = React.useCallback(
    (next: string) => {
      if (next === sent) return;
      setSent(next);
      submit.current(next);
    },
    [sent],
  );

  React.useEffect(() => {
    const next = term.trim();
    if (next === sent) return;
    const timer = window.setTimeout(() => send(next), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [term, send, sent]);

  return (
    <form
      method="post"
      role="search"
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        send(term.trim());
      }}
    >
      <div className="w-64 max-w-full">
        {/* The magnifier and the placeholder say what it is; the label is for
            screen readers (2026-10-10). */}
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-text-subtle"
            aria-hidden="true"
          />
          <Input
            ref={inputRef}
            id={id}
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && term) {
                e.preventDefault();
                setTerm("");
                send("");
              }
            }}
            placeholder={placeholder ?? label}
            className="rounded-full pr-8 pl-9 [&::-webkit-search-cancel-button]:hidden"
          />
          {term && (
            <button
              type="button"
              aria-label="Clear search"
              title="Clear search"
              onClick={() => {
                setTerm("");
                send("");
                inputRef.current?.focus();
              }}
              className="absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded-full text-text-subtle transition-colors hover:bg-bg-inset hover:text-text"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

/** The search leads the row of filters, wherever a page writes it. */
SearchBox.leadsRow = true;

/**
 * A date filter in the same shape as `FilterSelect`: the label inside, green
 * once set. `value` and `onChange` carry `YYYY-MM-DD`, as the browser's own
 * date field does.
 */
export function FilterDate({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
}) {
  const id = React.useId();
  return (
    <div className={cn(pillClass(Boolean(value)), "pl-1.5")}>
      <label
        htmlFor={id}
        className="flex shrink-0 items-center gap-2 pr-1 text-xs font-medium whitespace-nowrap text-text-subtle"
      >
        <IconDisc icon={CalendarDays} set={Boolean(value)} />
        {label}
      </label>
      <input
        id={id}
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "h-full rounded-r-full bg-transparent pr-3 pl-1 text-sm font-semibold outline-none",
          value ? "text-accent-text" : "text-text-muted",
        )}
      />
    </div>
  );
}

/** Whole days, both ends included; an end that is not set does not narrow. */
export function withinDays(moment: string, from: string, to: string): boolean {
  const day = todayLocal(new Date(moment));
  return (!from || day >= from) && (!to || day <= to);
}
