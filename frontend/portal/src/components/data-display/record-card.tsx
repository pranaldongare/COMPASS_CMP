/**
 * One record in a list that folds. Closed, it is one line: what it is, its
 * reference, its facts in columns that line up from card to card, and what can be
 * done. Pressed anywhere, it opens in place and shows the whole record as names and
 * values (`details`), so a list is read and compared without leaving it. The
 * record's own page is behind its name, and behind the open icon at the right end.
 * The staff console's card. Styles: styles/portal-list.css.
 *
 * The line has no headings over it, so a value that is not plain by itself has a
 * short word before it (`lead`). What a fact is in full (`label`) is always read
 * out.
 */
"use client";

import { ChevronDown, ExternalLink, type LucideIcon } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { fitLine, leastOf, type Room, roomAt } from "@/components/data-display/record-fit";
import { softBreak } from "@/components/ui/soft-break";
import { formatDateTime, formatRelative } from "@/lib/format";

/** A name and its value in the open part. Nothing to show is said too, so the
 *  columns hold. `wide` is for a sentence: it takes the whole width, and no line at
 *  all where there is none. */
export type Detail = readonly [name: string, value: React.ReactNode, wide?: "wide"];

export function RecordCard({
  icon: Icon,
  mark,
  title,
  nameWidth,
  href,
  openLabel = "Open",
  code,
  codeWidth = 0,
  flags,
  line,
  lineWidth = 0,
  lineLeast,
  cols,
  yields,
  end,
  endWidth = 0,
  details,
  note,
  late,
  children,
}: {
  icon: LucideIcon;
  /** What a phone has in the circle instead: the initials, where every row would
   *  have the same icon. */
  mark?: string;
  title: string;
  /** The room its name keeps, in rem; more on a wide screen. */
  nameWidth: number;
  /** The record's own page. Without one it only reads. */
  href?: string;
  /** What its open icon says: "Open consent". */
  openLabel?: string;
  code?: React.ReactNode;
  /** The reference's own column, in rem: given wherever a list has one. */
  codeWidth?: number;
  /** What else tells it apart, in a column of its own: first what sets this one
   *  apart (`.flag`), then as much of the words as there is room for. */
  flags?: React.ReactNode;
  line?: React.ReactNode;
  lineWidth?: Room;
  /** What it is worth showing in, where that is not three fifths of it: a whole
   *  address, for one. */
  lineLeast?: number;
  /** The most each fact may take, in order. */
  cols: Room[];
  /** Which facts leave a narrow line first (record-fit.ts). */
  yields?: number[];
  /** The line's buttons, and the room they always have. */
  end?: React.ReactNode;
  endWidth?: number;
  details: Detail[];
  /** What the open part shows under the details, across it. */
  note?: React.ReactNode;
  /** Its time has run out: marked down its side. */
  late?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  const facts = React.Children.toArray(children);
  const state = facts
    .map((f) => React.isValidElement(f) && f.type === StateFact)
    .lastIndexOf(true);
  const from = fitLine({
    name: nameWidth,
    code: codeWidth,
    line: lineWidth,
    lineLeast,
    facts: cols,
    end: endWidth,
    state,
    yields,
  });
  return (
    <article className="rec" data-late={late || undefined} data-open={open || undefined}>
      <div
        className="rec-row"
        style={
          {
            "--name": `${nameWidth}rem`,
            "--code": `${codeWidth}rem`,
            "--line": `${roomAt(lineWidth, 0)}rem`,
            "--line-least": `${leastOf(roomAt(lineWidth, 0), lineLeast)}rem`,
            "--line-wide": `${roomAt(lineWidth, 1)}rem`,
            "--end": `${endWidth}rem`,
          } as React.CSSProperties
        }
      >
        <span aria-hidden="true" className="rec-disc">
          <Icon />
          {mark && <span className="rec-mark">{mark}</span>}
        </span>
        <div className="rec-who">
          <div className="rec-lead">
            {href ? (
              <Link href={href} className="rec-link" title={title}>
                {title}
              </Link>
            ) : (
              <span className="rec-link" title={title}>
                {title}
              </span>
            )}
          </div>
          {codeWidth > 0 && (
            <div className="rec-line">
              <span className="rec-ref" data-from={from.code}>
                {code}
              </span>
              {lineWidth !== 0 && (
                <span className="rec-more" data-from={from.line}>
                  {flags}
                  {line && <span className="rec-text">{softBreak(line)}</span>}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="rec-facts">
          {facts.map((fact, i) => (
            <div
              key={i}
              className="rec-cell"
              data-from={from.facts[i]}
              data-state={i === state || undefined}
              style={
                {
                  "--w": `${roomAt(cols[i] ?? 8, 0)}rem`,
                  "--w-wide": `${roomAt(cols[i] ?? 8, 1)}rem`,
                } as React.CSSProperties
              }
            >
              {fact}
            </div>
          ))}
        </div>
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
          {href && (
            <Link
              href={href}
              className="rec-open"
              title={openLabel}
              aria-label={`${openLabel}: ${title}`}
            >
              <ExternalLink aria-hidden="true" />
            </Link>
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
          {/* A phone's line has the arrow alone; the way into the record is here. */}
          {href && (
            <Link href={href} className="rec-go">
              {openLabel}
            </Link>
          )}
        </div>
      )}
    </article>
  );
}

/** A moment in the open part: when, and how long ago. */
export function When({ at }: { at: string | null | undefined }) {
  if (!at) return <span className="rec-none">Not yet</span>;
  return (
    <span className="tabular">
      {formatDateTime(at)} <span className="rec-unit">{formatRelative(at)}</span>
    </span>
  );
}

/** One fact on the line. The leading one also carries a picture of its kind. */
export function Fact({
  children,
  label,
  lead,
  icon: Icon,
}: {
  children: React.ReactNode;
  label: React.ReactNode;
  /** The word before the value, where the value alone does not say what it is. */
  lead?: string;
  icon?: LucideIcon;
}) {
  const words = (
    <div className="rec-fact">
      {lead && (
        <span aria-hidden="true" className="rec-word">
          {lead}
        </span>
      )}
      <p className="rec-main">{children}</p>
      <p className="rec-line">{label}</p>
    </div>
  );
  if (!Icon) return words;
  return (
    <div className="rec-kind">
      <span aria-hidden="true" className="rec-icon">
        <Icon />
      </span>
      {words}
    </div>
  );
}

/** A moment on the line: what happened, and the day; the time where there is room. */
export function WhenFact({ at, label }: { at: string; label: string }) {
  const [day, time] = formatDateTime(at).split(", ");
  return (
    <Fact lead={label} label={`${label} ${formatRelative(at)}`}>
      <span className="tabular">
        {day}
        {time && <span className="rec-unit rec-time">, {time}</span>}
      </span>
    </Fact>
  );
}

/** A count out of a total, in words: "1 of 2 purposes". */
export function CountFact({
  value,
  total,
  one,
}: {
  value: number;
  total: number;
  one: string;
}) {
  return (
    <p className="rec-main tabular">
      {value} of {total} <span className="rec-unit">{total === 1 ? one : `${one}s`}</span>
    </p>
  );
}

/** Where the record stands. */
export function StateFact({ children }: { children: React.ReactNode }) {
  return (
    <div className="rec-state">
      <div className="state">{children}</div>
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
