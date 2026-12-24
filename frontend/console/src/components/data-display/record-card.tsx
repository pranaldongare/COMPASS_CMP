/**
 * One record in a list, as a card (2026-12-24): who or what it is, its facts in
 * columns that line up from card to card, what can be done, and the whole card
 * opens it. Styles and widths: styles/console-list.css.
 *
 * A card has no headings over it, so a fact names itself: the value, and under
 * it, in small, what the value is.
 */
import { ChevronRight, type LucideIcon, UserRound } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Avatar } from "@/components/ui/primitives";
import { formatDate, formatDateTime, formatRelative } from "@/lib/format";

export function RecordCard({
  icon: Icon,
  person,
  title,
  href,
  onOpen,
  flags,
  code,
  line,
  cols,
  end,
  note,
  late,
  children,
}: {
  /** What leads the card: a person's circle, or the picture of its kind. */
  icon?: LucideIcon;
  person?: string | null;
  title: string;
  /** Where the card opens. Neither this nor `onOpen`: it only reads. */
  href?: string;
  onOpen?: () => void;
  /** What sets this one apart, beside its name (`.flag`). */
  flags?: React.ReactNode;
  /** The record's own reference, and what else tells it apart. */
  code?: React.ReactNode;
  line?: React.ReactNode;
  /** The most each fact may take, in rem, in order - and `end` last, if given. */
  cols: number[];
  /** The card's buttons. */
  end?: React.ReactNode;
  /** What must be read in full: across the card, under everything. */
  note?: React.ReactNode;
  late?: boolean;
  children: React.ReactNode;
}) {
  return (
    <article
      className="rec"
      data-late={late || undefined}
      data-reads={href || onOpen ? undefined : ""}
      style={
        {
          "--who": "13rem",
          "--cols": cols.map((width) => `minmax(0, ${width}rem)`).join(" "),
        } as React.CSSProperties
      }
    >
      {Icon ? (
        <span aria-hidden="true" className="rec-disc">
          <Icon />
        </span>
      ) : (
        <Avatar name={person || "?"} />
      )}
      <div className="rec-who">
        <div className="rec-lead">
          {href ? (
            <Link href={href} className="rec-link">
              {title}
            </Link>
          ) : onOpen ? (
            <button type="button" onClick={onOpen} className="rec-link">
              {title}
            </button>
          ) : (
            <span className="rec-link">{title}</span>
          )}
          {flags}
        </div>
        {(code || line) && (
          <p className="rec-line">
            {code && <span className="rec-ref">{code}</span>}
            {line}
          </p>
        )}
      </div>
      <div className="rec-facts">{children}</div>
      {end && <div className="rec-end">{end}</div>}
      {(href || onOpen) && <ChevronRight aria-hidden="true" className="rec-go" />}
      {note && <div className="rec-note">{note}</div>}
    </article>
  );
}

/** One fact: the value, and in small what it is. The card's leading fact also
 *  carries a picture of its kind, or the circle of the `person` it names. */
export function Fact({
  children,
  label,
  icon: Icon,
  person,
}: {
  children: React.ReactNode;
  label: React.ReactNode;
  icon?: LucideIcon;
  person?: string | null;
}) {
  const words = (
    <>
      <p className="rec-main">{children}</p>
      <p className="rec-line">{label}</p>
    </>
  );
  if (!Icon && !person) return <div className="min-w-0">{words}</div>;
  return (
    <div className="rec-kind">
      {person ? (
        <Avatar name={person} className="rec-person" />
      ) : (
        <span aria-hidden="true" className="rec-icon">
          {Icon && <Icon />}
        </span>
      )}
      <div className="min-w-0">{words}</div>
    </div>
  );
}

/** Somebody and their part in the record. Nobody yet is worth seeing too. */
export function PersonFact({
  name,
  label,
  none = "Not assigned",
}: {
  name: string | null | undefined;
  label: React.ReactNode;
  none?: string;
}) {
  return (
    <Fact person={name} icon={UserRound} label={label}>
      {name ?? <span className="rec-none">{none}</span>}
    </Fact>
  );
}

/** A moment: the day and time it has on record, and under it what happened and
 *  how long ago. A date of its own (`dateOnly`) has no time to tell. */
export function WhenFact({
  at,
  label,
  dateOnly = false,
}: {
  at: string | null | undefined;
  /** What happened then; nothing where the card says it already. */
  label?: string;
  dateOnly?: boolean;
}) {
  if (!at)
    return (
      <p className="rec-main rec-none">{label ? `Not ${label.toLowerCase()} yet` : "—"}</p>
    );
  const [day, time] = formatDateTime(at).split(", ");
  return (
    <Fact label={label ? `${label} ${formatRelative(at)}` : formatRelative(at)}>
      <span className="tabular">
        {dateOnly ? formatDate(at) : day}
        {!dateOnly && time && <span className="rec-unit">, {time}</span>}
      </span>
    </Fact>
  );
}

/** Two counts that belong together, in words: "2 purposes", "1 language". */
export function counted(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** A short list of kinds as chips; what does not fit is counted, and the whole
 *  of it is read out and under the pointer. */
export function ChipsFact({
  items,
  show = 2,
  none = "None",
}: {
  items: string[];
  show?: number;
  none?: string;
}) {
  if (items.length === 0) return <span className="rec-none">{none}</span>;
  const rest = items.slice(show);
  return (
    <ul className="rec-chips">
      {items.slice(0, show).map((item) => (
        <li key={item} className="rec-chip">
          {item}
        </li>
      ))}
      {rest.length > 0 && (
        <li className="rec-chip is-more" title={rest.join(", ")}>
          <span aria-hidden="true">+{rest.length}</span>
          <span className="sr-only">{rest.join(", ")}</span>
        </li>
      )}
    </ul>
  );
}

/** A count out of a total, with a bar as long as its share. */
export function CountFact({
  value,
  total,
  label,
}: {
  value: number;
  total: number;
  label: string;
}) {
  const share = total > 0 ? Math.min(1, value / total) : 0;
  return (
    <div className="min-w-0">
      <p className="rec-main tabular">
        {value} of {total} <span className="rec-unit">{label}</span>
      </p>
      <span aria-hidden="true" className="rec-bar">
        {share > 0 && <span style={{ width: `max(${share * 100}%, 4px)` }} />}
      </span>
    </div>
  );
}

/** Where the record stands: its badge, and how far along that is when the
 *  states follow one another. */
export function StateFact({
  children,
  label,
  step,
  steps,
}: {
  children: React.ReactNode;
  /** Whose state it is, where that is not the record's own. */
  label?: string;
  /** This state's place among `steps`, from 0. */
  step?: number;
  steps?: number;
}) {
  return (
    <div className="rec-state">
      <div className="state">{children}</div>
      {label && <p className="rec-line">{label}</p>}
      {steps !== undefined && step !== undefined && step >= 0 && (
        <span
          aria-hidden="true"
          className="rec-steps"
          style={{ "--steps": steps } as React.CSSProperties}
        >
          {Array.from({ length: steps }, (_, i) => (
            <span key={i} data-done={i <= step || undefined} />
          ))}
        </span>
      )}
    </div>
  );
}

/** A whole list of cards that arrives at once; a paged one is `ResourceList`. */
export function RecordList<T>({
  items,
  label,
  keyOf,
  row,
}: {
  items: T[];
  label: string;
  keyOf: (item: T) => string;
  row: (item: T) => React.ReactNode;
}) {
  return (
    <ul aria-label={label} className="record-list">
      {items.map((item) => (
        <li key={keyOf(item)}>{row(item)}</li>
      ))}
    </ul>
  );
}

/** The list on its way. */
export function RecordWait({ rows = 6 }: { rows?: number }) {
  return (
    <div className="record-list" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="record-wait shimmer" />
      ))}
    </div>
  );
}
