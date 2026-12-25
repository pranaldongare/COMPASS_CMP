/**
 * One record in a list that folds (2026-12-25). Closed, it is one line: who or
 * what it is, its reference, its facts in columns that line up from card to
 * card, and what can be done. Pressed anywhere, it opens in place and shows the
 * whole record as names and values (`details`), so a list is read and compared
 * without leaving it. The record's own page is behind its name, and behind the
 * open icon at the right end. Styles: styles/console-list.css.
 *
 * Every line keeps one order, and every item in it a column of its own: the
 * name, the reference, what else tells it apart, its facts, its status, its
 * date, its buttons.
 *
 * The line has no headings over it, so a value that is not plain by itself has a
 * short word before it (`lead`). What a fact is in full (`label`) is always read
 * out; on the line it is seen only where it is more than a caption (`both`).
 */
"use client";

import { ChevronDown, ExternalLink, type LucideIcon, UserRound } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Avatar } from "@/components/ui/primitives";
import { formatDate, formatDateTime, formatRelative } from "@/lib/format";

/** A name and its value in the open part. Nothing to show is said too, so the
 *  columns hold. `wide` is for a sentence: it takes the whole width, and
 *  no line at all where there is none. */
export type Detail = readonly [name: string, value: React.ReactNode, wide?: "wide"];

/** Room in rem: on a laptop, and on a wide screen. 0 is not shown there. */
type Room = number | [laptop: number, wide: number];

export function RecordCard({
  icon: Icon,
  person,
  title,
  nameWidth = person === undefined ? 14.25 : 8.5,
  href,
  onOpen,
  openLabel = "Open",
  flags,
  code,
  codeWidth = 0,
  line,
  lineWidth = 0,
  cols,
  end,
  endWidth = 0,
  details,
  note,
  late,
  children,
}: {
  /** What leads the line: a person's circle, or the picture of its kind. */
  icon?: LucideIcon;
  person?: string | null;
  title: string;
  /** The room its name keeps, in rem; more on a wide screen. */
  nameWidth?: number;
  /** The record's own page, or what opens it here. Neither: it only reads. */
  href?: string;
  onOpen?: () => void;
  /** What its open icon says: "Open notice". */
  openLabel?: string;
  /** What sets this one apart (`.flag`): first in the line's column, or beside
   *  the name in a list without one. */
  flags?: React.ReactNode;
  code?: React.ReactNode;
  /** The reference's own column, in rem: given wherever a list has one. */
  codeWidth?: number;
  /** What else tells it apart, in a column of its own. */
  line?: React.ReactNode;
  lineWidth?: Room;
  /** The most each fact may take, in order. */
  cols: Room[];
  /** The line's buttons, and the room they always have. */
  end?: React.ReactNode;
  endWidth?: number;
  details: Detail[];
  /** What the open part shows under the details, across it. */
  note?: React.ReactNode;
  late?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  const room = [codeWidth, lineWidth, ...cols];
  const lined = at(lineWidth, 0) > 0;
  return (
    <article className="rec" data-late={late || undefined} data-open={open || undefined}>
      <div
        className="rec-row"
        style={
          {
            "--code": `${codeWidth}rem`,
            "--end": `${endWidth}rem`,
            "--cols": columns(nameWidth, room, endWidth, 0),
            "--cols-wide": columns(nameWidth, room, endWidth, 1),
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
            {!lined && flags}
          </div>
          {(codeWidth > 0 || lineWidth !== 0) && (
            <div className="rec-line">
              {codeWidth > 0 && <span className="rec-ref">{code}</span>}
              {lineWidth !== 0 && (
                <span className="rec-more" data-wide={!lined || undefined}>
                  {lined && flags}
                  {line && <span className="rec-text">{line}</span>}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="rec-facts">{children}</div>
        {endWidth > 0 && <div className="rec-end">{end}</div>}
        <div className="rec-tail">
          {/* Stretched over the whole line in CSS; a link or a button on the
              line stands above it. */}
          <button
            type="button"
            className="rec-toggle"
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            aria-label={`Details of ${title}`}
            onClick={() => setOpen(!open)}
          >
            <ChevronDown aria-hidden="true" />
          </button>
          {href ? (
            <Link
              href={href}
              className="rec-open"
              title={openLabel}
              aria-label={`${openLabel}: ${title}`}
            >
              <ExternalLink aria-hidden="true" />
            </Link>
          ) : (
            onOpen && (
              <button
                type="button"
                onClick={onOpen}
                className="rec-open"
                title={openLabel}
                aria-label={`${openLabel}: ${title}`}
              >
                <ExternalLink aria-hidden="true" />
              </button>
            )
          )}
        </div>
      </div>
      {open && (
        <div id={id} className="rec-panel">
          <dl className="rec-details">
            {details.map(([name, value, wide]) => {
              const empty = value === null || value === undefined || value === "";
              if (empty && wide) return null;
              return (
                <div key={name} className={wide && "is-wide"}>
                  <dt>{name}</dt>
                  <dd>{empty ? <span className="rec-none">None</span> : value}</dd>
                </div>
              );
            })}
          </dl>
          {note && <div className="rec-note">{note}</div>}
        </div>
      )}
    </article>
  );
}

function at(width: Room, screen: 0 | 1): number {
  return typeof width === "number" ? width : width[screen];
}

/** The tracks of one line. The name stands in one with the mark before it, and it
 *  and the buttons never give way; room that is left goes between them all
 *  (console-list.css). */
function columns(name: number, room: Room[], end: number, screen: 0 | 1): string {
  const named = (rem: number) => `calc(var(--mark) + var(--gap) + ${rem}rem)`;
  return [
    screen === 0 ? named(name) : `minmax(${named(name)}, ${named(name + 8)})`,
    ...room
      .map((width) => at(width, screen))
      .filter((width) => width > 0)
      .map((width) => `minmax(0, ${width}rem)`),
    ...(end > 0 ? [`${end}rem`] : []),
    "var(--tail)",
  ].join(" ");
}

/** A moment in the open part: when, and how long ago. */
export function When({
  at,
  dateOnly = false,
}: {
  at: string | null | undefined;
  dateOnly?: boolean;
}) {
  if (!at) return <span className="rec-none">Not yet</span>;
  return (
    <span className="tabular">
      {dateOnly ? formatDate(at) : formatDateTime(at)}{" "}
      <span className="rec-unit">{formatRelative(at)}</span>
    </span>
  );
}

/** One fact on the line. The leading one also carries a picture of its kind, or
 *  the circle of the `person` it names. */
export function Fact({
  children,
  label,
  lead,
  both = false,
  wide = false,
  icon: Icon,
  person,
}: {
  children: React.ReactNode;
  label: React.ReactNode;
  /** The word before the value, where the value alone does not say what it is. */
  lead?: string;
  /** The label tells something too: it is seen beside the value, always or only
   *  on a wide screen. */
  both?: boolean | "wide";
  /** Only where there is room for it: on a wide screen. */
  wide?: boolean;
  icon?: LucideIcon;
  person?: string | null;
}) {
  const words = (
    <div className="rec-fact" data-both={both || undefined} data-wide={wide || undefined}>
      {lead && (
        <span aria-hidden="true" className="rec-word">
          {lead}
        </span>
      )}
      <p className="rec-main">{children}</p>
      <p className="rec-line">{label}</p>
    </div>
  );
  if (!Icon && !person) return words;
  return (
    <div className="rec-kind">
      {person ? (
        <Avatar name={person} className="rec-person" />
      ) : (
        <span aria-hidden="true" className="rec-icon">
          {Icon && <Icon />}
        </span>
      )}
      {words}
    </div>
  );
}

/** Somebody and their part in the record. Nobody yet is worth seeing too. */
export function PersonFact({
  name,
  label,
  lead,
  both,
  none = "Not assigned",
}: {
  name: string | null | undefined;
  label: React.ReactNode;
  lead?: string;
  both?: boolean | "wide";
  none?: string;
}) {
  return (
    <Fact
      person={name}
      icon={UserRound}
      label={label}
      lead={name ? lead : undefined}
      both={both}
    >
      {name ?? <span className="rec-none">{none}</span>}
    </Fact>
  );
}

/** A moment: what happened, and the day and time it has on record - the time
 *  where there is room, or where nothing says what happened. A date of its own
 *  (`dateOnly`) has no time to tell. */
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
      <p className="rec-main rec-none">
        Not {label ? `${label.toLowerCase()} yet` : "yet"}
      </p>
    );
  const [day, time] = formatDateTime(at).split(", ");
  return (
    <Fact
      lead={label}
      label={label ? `${label} ${formatRelative(at)}` : formatRelative(at)}
    >
      <span className="tabular">
        {dateOnly ? formatDate(at) : day}
        {!dateOnly && time && (
          <span className={label ? "rec-unit rec-time" : "rec-unit"}>, {time}</span>
        )}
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

/** A count out of a total, in words: "1 of 2 purposes". */
export function CountFact({
  value,
  total,
  one,
  many = `${one}s`,
}: {
  value: number;
  total: number;
  one: string;
  many?: string;
}) {
  return (
    <p className="rec-main tabular">
      {value} of {total} <span className="rec-unit">{total === 1 ? one : many}</span>
    </p>
  );
}

/** Where the record stands. */
export function StateFact({
  children,
  label,
}: {
  children: React.ReactNode;
  /** Whose state it is, where that is not the record's own. */
  label?: string;
}) {
  return (
    <div className="rec-state">
      <div className="state">{children}</div>
      {label && <p className="rec-line">{label}</p>}
    </div>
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
