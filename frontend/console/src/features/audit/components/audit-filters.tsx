/**
 * The questions the audit trail can be asked, as controls.
 *
 * Every filter here maps to one query parameter on `GET /audit`, and the same
 * parameters drive the summary and the CSV export, so what the panel says is
 * exactly what the table, the numbers and the file contain.
 *
 * "About" is the one that matters most and used to be missing: a data
 * principal, a member of staff, a consent record, a processor, a data source,
 * a project, a notice, a site or a rights request, found by typing a few
 * letters of its name. The server's lookup says which filter each answer
 * feeds (subject, actor or entity), so the panel never guesses.
 *
 * The vocabulary - which tables, which events, which pickers - comes from the
 * server, not a list typed here. The last such list was eight tables behind.
 */
"use client";

import { UserRound } from "lucide-react";
import * as React from "react";

import {
  FilterBar,
  FilterDate,
  FilterSelect,
  SearchBox,
} from "@/components/data-display/resource-list";
import { statusLabel } from "@/components/ui/status";
import { useAuditLookup } from "@/features/audit/queries";
import { humanise } from "@/lib/format";
import type { AuditLookupHit, AuditVocabulary } from "@/types";
import { todayLocal } from "@/lib/dates";

/** Everything the page carries in its URL. Strings, because that is what a
 *  query string is; empty means "not set". */
export interface AuditFilterState {
  q: string;
  event_group: string;
  event_type: string;
  entity_type: string;
  actor_role: string;
  from: string;
  to: string;
  subject: string;
  actor: string;
  entity: string;
  /** The name of the picked person or record, for the chip. Display only. */
  label: string;
}

export const EMPTY_FILTERS: AuditFilterState = {
  q: "",
  event_group: "",
  event_type: "",
  entity_type: "",
  actor_role: "",
  from: "",
  to: "",
  subject: "",
  actor: "",
  entity: "",
  label: "",
};

export const FILTER_KEYS = Object.keys(EMPTY_FILTERS) as (keyof AuditFilterState)[];

/** The roles an actor can be asked for by. */
export const AUDIT_ROLES = [
  "dpo",
  "admin",
  "legal",
  "hr_user",
  "dco",
  "dco_admin",
  "rco",
  "rnd_user",
  "data_subject",
  "breach_holder",
  "management",
];

/** The API parameters for a state: dates widened to whole days, display-only
 *  keys dropped, empties dropped. */
export function toApiParams(f: AuditFilterState): Record<string, string> {
  const out: Record<string, string> = {};
  if (f.q) out.q = f.q;
  if (f.event_type) out.event_type = f.event_type;
  else if (f.event_group) out.event_group = f.event_group;
  if (f.actor_role) out.actor_role = f.actor_role;
  if (f.subject) out.subject = f.subject;
  if (f.actor) out.actor = f.actor;
  if (f.entity_type) out.entity_type = f.entity_type;
  if (f.entity && f.entity_type) out.entity = f.entity;
  // A day is India's day, as it is in the counts by day, not Greenwich's.
  if (f.from) out.from = `${f.from}T00:00:00+05:30`;
  if (f.to) out.to = `${f.to}T23:59:59+05:30`;
  return out;
}

export function AuditFilters({
  value,
  vocabulary,
  onChange,
}: {
  value: AuditFilterState;
  vocabulary: AuditVocabulary | undefined;
  onChange: (next: Partial<AuditFilterState>) => void;
}) {
  const eventTypes = (vocabulary?.event_types ?? []).filter(
    (e) => !value.event_group || e.group === value.event_group,
  );

  return (
    <FilterBar>
      <SearchBox
        label="Search the trail"
        placeholder="Reference, purpose, reason or name"
        value={value.q}
        onSubmit={(q) => onChange({ q })}
        instant={false}
      />
      <FilterSelect
        label="Area"
        value={value.event_group}
        onChange={(v) => onChange({ event_group: v, event_type: "" })}
        options={vocabulary?.event_groups ?? []}
        allLabel="Every area"
      />
      <FilterSelect
        label="Event"
        value={value.event_type}
        onChange={(v) => {
          const group = eventTypes.find((t) => t.value === v)?.group;
          onChange({ event_type: v, event_group: group ?? value.event_group });
        }}
        options={eventTypes.map((t) => ({
          value: t.value,
          label: value.event_group ? t.label : `${t.group_label}: ${t.label}`,
        }))}
        allLabel={value.event_group ? "Every event in this area" : "Every event"}
      />
      <AboutPicker vocabulary={vocabulary} onPick={onChange} />
      <FilterSelect
        label="Record type"
        value={value.entity_type}
        onChange={(v) => onChange({ entity_type: v, entity: "", label: "" })}
        options={vocabulary?.entity_types ?? []}
        allLabel="Every table"
      />
      <FilterSelect
        label="Actor role"
        value={value.actor_role}
        onChange={(v) => onChange({ actor_role: v })}
        options={AUDIT_ROLES.map((r) => ({ value: r, label: statusLabel("role", r) }))}
        allLabel="Any role"
      />
      <FilterDate
        label="From"
        value={value.from}
        max={value.to || todayLocal()}
        onChange={(v) => onChange({ from: v })}
      />
      <FilterDate
        label="To"
        value={value.to}
        min={value.from || undefined}
        max={todayLocal()}
        onChange={(v) => onChange({ to: v })}
      />
    </FilterBar>
  );
}

/**
 * Find a person or a record by name and filter on it.
 *
 * One kind at a time, a few letters, a short list. Picking an answer sets the
 * filter the server said it feeds and clears the other two, because "about
 * this consent record" and "about this person" are different questions and
 * stacking them silently answers neither.
 */
function AboutPicker({
  vocabulary,
  onPick,
}: {
  vocabulary: AuditVocabulary | undefined;
  onPick: (next: Partial<AuditFilterState>) => void;
}) {
  const kinds = vocabulary?.lookups ?? [];
  const [kind, setKind] = React.useState("");
  const [typed, setTyped] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const listId = React.useId();

  React.useEffect(() => {
    const handle = setTimeout(() => setDebounced(typed.trim()), 250);
    return () => clearTimeout(handle);
  }, [typed]);

  const effectiveKind = kind || kinds[0]?.kind || "";
  const lookup = useAuditLookup(effectiveKind, debounced, open && debounced.length > 0);

  function pick(hit: AuditLookupHit) {
    const cleared = {
      subject: "",
      actor: "",
      entity: "",
      entity_type: "",
      label: hit.label,
    };
    if (hit.filter === "subject") onPick({ ...cleared, subject: hit.uuid });
    else if (hit.filter === "actor") onPick({ ...cleared, actor: hit.uuid });
    else onPick({ ...cleared, entity: hit.uuid, entity_type: hit.entity_type });
    setTyped("");
    setOpen(false);
  }

  const aboutAPerson = effectiveKind === "data_subject" || effectiveKind === "staff";

  const nameLabel = aboutAPerson ? "Name, email or mobile" : "Name";
  const kindId = `${listId}-kind`;

  return (
    <div className="about-pill relative inline-flex h-9 items-center rounded-full border border-border bg-surface pl-1.5">
      <label
        htmlFor={kindId}
        className="flex shrink-0 cursor-pointer items-center gap-2 pr-1 text-xs font-medium whitespace-nowrap text-text-subtle"
      >
        <span
          aria-hidden="true"
          className="grid size-6 shrink-0 place-items-center rounded-full text-accent-text"
        >
          <UserRound className="size-3.5" />
        </span>
        About
      </label>
      <select
        id={kindId}
        value={effectiveKind}
        onChange={(e) => setKind(e.target.value)}
        className="select-chevron h-full cursor-pointer appearance-none bg-transparent pr-9 pl-1 text-sm font-semibold text-text outline-none"
      >
        {kinds.map((k) => (
          <option key={k.kind} value={k.kind}>
            {k.label}
          </option>
        ))}
      </select>
      <div className="h-full border-l border-border">
        {/* A person's name is sealed, and is searched through the hashed
            runs beside it: part of a name finds them, from three characters
            up. A contact has no runs - it is matched whole, through its own
            hash - so the label names both. */}
        <input
          aria-label={nameLabel}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          className="h-full w-48 rounded-r-full bg-transparent px-3 text-sm outline-none placeholder:text-text-subtle"
          value={typed}
          placeholder={nameLabel}
          onChange={(e) => {
            setTyped(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {open && debounced && (
          <ul
            id={listId}
            role="listbox"
            className="absolute top-full left-0 z-20 mt-1 max-h-72 w-96 max-w-full overflow-auto rounded-lg border border-border bg-surface p-1 shadow-[var(--shadow-md)]"
          >
            {lookup.isLoading && (
              <li className="px-2 py-1.5 text-sm text-text-subtle">Looking…</li>
            )}
            {lookup.data?.length === 0 && (
              <li className="px-2 py-1.5 text-sm text-text-subtle">
                Nothing by that name.
              </li>
            )}
            {(lookup.data ?? []).map((hit) => (
              <li key={hit.uuid} role="option" aria-selected={false}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(hit)}
                  className="flex w-full flex-col items-start rounded-md px-2 py-1.5 text-left hover:bg-bg-inset"
                >
                  <span className="text-sm">{hit.label}</span>
                  {hit.hint && <span className="text-xs text-text-subtle">{hit.hint}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** The chips: which filters are on, in words a person would use. */
export function describeFilters(
  f: AuditFilterState,
  vocabulary: AuditVocabulary | undefined,
  clear: (keys: (keyof AuditFilterState)[]) => void,
): { label: string; value: string; onClear: () => void }[] {
  const chips: { label: string; value: string; onClear: () => void }[] = [];
  const nounOf = (t: string) =>
    vocabulary?.entity_types.find((e) => e.value === t)?.label ?? humanise(t);
  if (f.q) chips.push({ label: "Search", value: f.q, onClear: () => clear(["q"]) });
  if (f.subject)
    chips.push({
      label: "Data principal",
      value: f.label || f.subject.slice(0, 8),
      onClear: () => clear(["subject", "label"]),
    });
  if (f.actor)
    chips.push({
      label: "Actor",
      value: f.label || f.actor.slice(0, 8),
      onClear: () => clear(["actor", "label"]),
    });
  if (f.entity && f.entity_type) {
    // A breach, a request, a project: the trail reads what belongs to the
    // record too - its tickets, its sites, its notices - and the chip says so.
    const whole = vocabulary?.entity_types.find(
      (e) => e.value === f.entity_type,
    )?.with_parts;
    chips.push({
      label: nounOf(f.entity_type),
      value: `${f.label || f.entity.slice(0, 8)}${whole ? " and everything on it" : ""}`,
      onClear: () => clear(["entity", "entity_type", "label"]),
    });
  } else if (f.entity_type)
    chips.push({
      label: "Record type",
      value: nounOf(f.entity_type),
      onClear: () => clear(["entity_type"]),
    });
  if (f.event_type)
    chips.push({
      label: "Event",
      value:
        vocabulary?.event_types.find((e) => e.value === f.event_type)?.label ??
        f.event_type,
      onClear: () => clear(["event_type"]),
    });
  else if (f.event_group)
    chips.push({
      label: "Area",
      value:
        vocabulary?.event_groups.find((g) => g.value === f.event_group)?.label ??
        f.event_group,
      onClear: () => clear(["event_group"]),
    });
  if (f.actor_role)
    chips.push({
      label: "Actor role",
      value: statusLabel("role", f.actor_role),
      onClear: () => clear(["actor_role"]),
    });
  if (f.from) chips.push({ label: "From", value: f.from, onClear: () => clear(["from"]) });
  if (f.to) chips.push({ label: "To", value: f.to, onClear: () => clear(["to"]) });
  return chips;
}
