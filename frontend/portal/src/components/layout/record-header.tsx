/**
 * The head of a record's page, the staff console's: at the left the
 * picture of its kind with what can be done under it; at the right its name, its
 * state, and a card with the one figure that says how it stands beside its facts.
 * The page's h1 is here; the way back above it is the page header's.
 *
 * On a phone it is one column: the picture, the name, the buttons, the card.
 */
import Link from "next/link";
import * as React from "react";

import { Card } from "@/components/ui/primitives";
import { cn } from "@/lib/format";

export interface RecordFact {
  label: string;
  value: React.ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  /** Where the rows behind the figure are, when there is somewhere. */
  href?: string;
  /** To be read in whole - an address, a number: it wraps, and has a phone's width. */
  whole?: boolean;
}

/** The figure a reader comes for: "89 days left", "0 of 1 Languages approved". */
export interface RecordLead {
  label: string;
  /** Left out, it is the share as a percentage. */
  value?: React.ReactNode;
  /** 0 to 1, where it is part of a whole: drawn as a bar. */
  share?: number;
  href?: string;
}

export function RecordHeader({
  icon,
  title,
  meta,
  actions,
  lead,
  facts = [],
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  /** The status badge and the record's reference line. */
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  lead?: RecordLead;
  facts?: RecordFact[];
}) {
  // Two columns beside the figure; more of them, or none beside it, take three.
  const three = facts.length > 4 || !lead;
  return (
    <header className="record-head chart-in">
      <div aria-hidden="true" className="record-picture picture-band">
        {React.createElement(icon, { className: "size-14", strokeWidth: 1.5 })}
      </div>
      <div className="record-name">
        <h1 className="page-title">{title}</h1>
        {meta && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-muted">
            {meta}
          </div>
        )}
      </div>
      {actions && (
        <div className="record-acts" data-testid="page-actions">
          {actions}
        </div>
      )}
      {(lead || facts.length > 0) && (
        <Card className="record-facts flex flex-wrap items-center gap-x-9 gap-y-5 rounded-2xl px-6 py-5 max-sm:px-4">
          {lead && <Lead {...lead} />}
          <dl
            className={cn(
              "grid min-w-0 flex-1 basis-72 grid-cols-2 gap-x-5 gap-y-4",
              three ? "xl:grid-cols-3" : "2xl:grid-cols-4",
            )}
          >
            {facts.map((fact) => (
              <FactItem key={fact.label} {...fact} />
            ))}
          </dl>
        </Card>
      )}
    </header>
  );
}

function Lead({ label, value, share, href }: RecordLead) {
  const part = share === undefined ? undefined : Math.min(1, Math.max(0, share));
  const body = (
    <>
      <span className="tabular block text-[1.75rem] leading-none font-bold tracking-tight text-text">
        {value ?? `${Math.round((part ?? 0) * 100)}%`}
      </span>
      <span className="mt-1.5 block text-xs text-text-muted">{label}</span>
      {part !== undefined && (
        <span
          aria-hidden="true"
          className="mx-auto mt-2.5 block h-1.5 w-24 overflow-hidden rounded-full bg-bg-inset"
        >
          <span
            className="block h-full rounded-full bg-[var(--btn)]"
            style={{ width: `${part * 100}%` }}
          />
        </span>
      )}
    </>
  );
  const box = "min-w-32 text-center max-sm:w-full";
  return href ? (
    <Going href={href} className={cn(box, "record-go")}>
      {body}
    </Going>
  ) : (
    <div className={box}>{body}</div>
  );
}

function FactItem({ label, value, icon, href, whole }: RecordFact) {
  // Cut to one line, unless asked not to be; the whole value under the pointer.
  const title = typeof value === "string" ? value : undefined;
  return (
    <div className={cn("flex min-w-0 items-center gap-3", whole && "max-sm:col-span-full")}>
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-text"
      >
        {React.createElement(icon, { className: "size-4" })}
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-text-muted">{label}</dt>
        <dd
          className={cn(
            "tabular text-sm font-semibold text-text",
            whole ? "wrap-anywhere" : "truncate",
          )}
          title={title}
        >
          {href ? (
            <Going href={href} className="record-go">
              {value}
            </Going>
          ) : (
            value
          )}
        </dd>
      </div>
    </div>
  );
}

/** A place on this page ("#notices") is a plain anchor, so the page's tabs follow
 *  the address as they do for any fragment. */
function Going({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  return href.startsWith("#") ? (
    <a href={href} className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
