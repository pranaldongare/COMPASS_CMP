/**
 * What stands under a record's head and tabs (2026-12-25, the user's order): the
 * look of the head's own card, carried on. No heavy band over a card, no box in a
 * box: a heading with its round icon, and values as the head shows them, a small
 * name over each.
 *
 * Two kinds of section. A card holds facts, words or a chart. A list (`open`)
 * stands on the page, and each of its rows is a card of its own, as on the
 * registers. Styles: styles/console-record.css.
 */
import { ArrowRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Avatar } from "@/components/ui/primitives";
import { cn } from "@/lib/format";

export function Section({
  id,
  icon: Icon,
  title,
  actions,
  open = false,
  className,
  children,
}: {
  /** Named, so an address can open the page on it. */
  id?: string;
  icon: LucideIcon;
  title: string;
  /** At the right end of the heading: a button, a menu, a way on. */
  actions?: React.ReactNode;
  /** A list: its rows are the cards. */
  open?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const heading = React.useId();
  return (
    <section
      id={id}
      aria-labelledby={heading}
      className={cn("rb-section", open ? "is-open" : "bg-surface", className)}
    >
      <div className="rb-head">
        <span aria-hidden="true" className="rb-disc">
          <Icon />
        </span>
        <h2 id={heading}>{title}</h2>
        {actions && <div className="rb-acts">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** The way from a section to the list it is a part of. */
export function SectionLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className="rb-way">
      {children}
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}

/** Nothing here yet, on one card, with what to do about it. */
export function Nothing({
  icon: Icon,
  children,
  action,
}: {
  icon?: LucideIcon;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="rb-nothing">
      {Icon && (
        <span aria-hidden="true" className="rb-disc is-large">
          <Icon />
        </span>
      )}
      <p>{children}</p>
      {action}
    </div>
  );
}

/* ==================================================================== rows */

export interface RowFact {
  label: string;
  value: React.ReactNode;
}

/** The rows of a list. Every row has the same `facts`, so they stand in columns. */
export function Rows({
  facts = 0,
  even = false,
  children,
}: {
  /** How many facts a row has. */
  facts?: number;
  /** Keep the room for a state and buttons where no row has them, so this list's
   *  columns stand under those of the list above. */
  even?: boolean;
  children: React.ReactNode;
}) {
  return (
    <ul
      className={cn("rb-rows", even && "is-even")}
      style={
        {
          "--facts": facts > 0 ? `repeat(${facts}, minmax(0, 1fr))` : undefined,
        } as React.CSSProperties
      }
    >
      {children}
    </ul>
  );
}

export function Row({
  icon: Icon,
  person,
  title,
  href,
  line,
  facts = [],
  status,
  actions,
  children,
}: {
  icon?: LucideIcon;
  /** Somebody's initials in place of the icon. */
  person?: string;
  title: React.ReactNode;
  /** The record's own page: then the whole row opens it. */
  href?: string;
  /** What else tells it apart, under its name. */
  line?: React.ReactNode;
  facts?: RowFact[];
  status?: React.ReactNode;
  actions?: React.ReactNode;
  /** More of it, across the row. */
  children?: React.ReactNode;
}) {
  return (
    <li className={cn("rb-row", href && "is-link")}>
      {person ? (
        <Avatar name={person} className="rb-person" />
      ) : (
        <span aria-hidden="true" className="rb-disc">
          {Icon && <Icon />}
        </span>
      )}
      <div className="rb-name">
        {href ? (
          <Link href={href} className="rb-title">
            {title}
          </Link>
        ) : (
          <p className="rb-title">{title}</p>
        )}
        {line && <div className="rb-line">{line}</div>}
      </div>
      {facts.length > 0 && (
        <dl className="rb-facts">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd title={typeof fact.value === "string" ? fact.value : undefined}>
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className="rb-state">{status}</div>
      <div className="rb-do">{actions}</div>
      {children && <div className="rb-more">{children}</div>}
    </li>
  );
}

/* =================================================================== facts */

/** Names and values in even columns, as in the head's card. */
export function Facts({
  columns = 2,
  children,
}: {
  columns?: 1 | 2 | 3 | 4;
  children: React.ReactNode;
}) {
  return (
    <dl className="rb-grid" data-columns={columns}>
      {children}
    </dl>
  );
}

export function FactOf({
  icon: Icon,
  label,
  wide = false,
  text = false,
  children,
}: {
  icon?: LucideIcon;
  label: string;
  /** A long value: it takes the whole width. */
  wide?: boolean;
  /** Sentences to read, not a value to look up. */
  text?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("rb-fact", wide && "is-wide", text && "is-text")}>
      {Icon && (
        <span aria-hidden="true" className="rb-disc">
          <Icon />
        </span>
      )}
      <div>
        <dt>{label}</dt>
        <dd>{children}</dd>
      </div>
    </div>
  );
}

/** Numbers side by side on one card, each opening what it counts. */
export function Strip({
  items,
}: {
  items: { icon: LucideIcon; label: string; value: React.ReactNode; href?: string }[];
}) {
  return (
    <ul className="rb-strip bg-surface">
      {items.map(({ icon: Icon, label, value, href }) => {
        const body = (
          <>
            <span aria-hidden="true" className="rb-disc">
              <Icon />
            </span>
            <span className="rb-pair">
              <span>{label}</span> <span className="tabular">{value}</span>
            </span>
            {href && <ArrowRight aria-hidden="true" className="rb-go" />}
          </>
        );
        return (
          <li key={label}>
            {href?.startsWith("#") ? (
              <a href={href}>{body}</a>
            ) : href ? (
              <Link href={href}>{body}</Link>
            ) : (
              <div>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ==================================================================== time */

/** What happened, the latest first, along one line. */
export function Timeline({ children }: { children: React.ReactNode }) {
  return <ol className="rb-time">{children}</ol>;
}

export function Moment({
  icon: Icon,
  title,
  by,
  at,
  children,
}: {
  icon: LucideIcon;
  title: React.ReactNode;
  /** Who did it, and as what. */
  by?: React.ReactNode;
  at?: React.ReactNode;
  /** Their words, or what came of it. */
  children?: React.ReactNode;
}) {
  return (
    <li>
      <span aria-hidden="true" className="rb-disc">
        <Icon />
      </span>
      <div className="rb-said">
        <div className="rb-title">{title}</div>
        {by && <div className="rb-line">{by}</div>}
        {children}
      </div>
      {at && <div className="rb-at tabular">{at}</div>}
    </li>
  );
}

/** Somebody's own words, in a moment or a row. */
export function Quote({ children }: { children: React.ReactNode }) {
  return <p className="rb-quote">{children}</p>;
}
