/**
 * A list and the chosen one beside it, as My consents and My requests are.
 *
 * Each item is a card of its own with a round icon, and the chosen one is pale blue.
 * The record opens at the right in a card whose head is the staff console's
 * record head made small (2026-12-25): the picture band, the name, its state, and
 * what can be done. On a phone the two take turns, with a way back. The look is
 * in styles/portal-pages.css.
 */
"use client";

import { ArrowLeft, type LucideIcon } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/format";

export function PickLayout({
  open,
  list,
  children,
}: {
  /** One was chosen: on a phone it takes the list's place. */
  open: boolean;
  list: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div className={cn(open && "hidden lg:block")}>{list}</div>
      {children}
    </div>
  );
}

export function PickItem({
  icon: Icon,
  name,
  note,
  end,
  more,
  selected,
  onChoose,
}: {
  icon: LucideIcon;
  name: React.ReactNode;
  note?: React.ReactNode;
  /** At the right: its state. */
  end?: React.ReactNode;
  /** What needs her, under the rest. */
  more?: React.ReactNode;
  selected: boolean;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={selected ? "true" : undefined}
      onClick={onChoose}
      className="pick"
    >
      <span aria-hidden="true" className="pick-disc">
        <Icon />
      </span>
      <span className="pick-name">{name}</span>
      {/* Always there: the note under it keeps to its own line. */}
      <span className="pick-end">{end}</span>
      {note && <span className="pick-note">{note}</span>}
      {more && <span className="pick-more">{more}</span>}
    </button>
  );
}

/** The card the chosen one opens in. */
export function Chosen({
  id,
  open,
  back,
  onBack,
  children,
}: {
  id: string;
  open: boolean;
  back: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <div id={id} className={cn("scroll-mt-20", !open && "hidden lg:block")}>
      <Button variant="ghost" size="sm" className="mb-2 lg:hidden" onClick={onBack}>
        <ArrowLeft className="size-4" />
        {back}
      </Button>
      <div className="chosen chart-in">{children}</div>
    </div>
  );
}

export function ChosenHead({
  icon: Icon,
  title,
  note,
  state,
  actions,
}: {
  icon: LucideIcon;
  title: React.ReactNode;
  note?: React.ReactNode;
  state?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="chosen-head picture-band">
      <span aria-hidden="true" className="chosen-disc">
        <Icon />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h2>{title}</h2>
          {state}
        </div>
        {note && <p className="mt-0.5 text-xs text-text-muted">{note}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export interface FactLine {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
}

/** What is known of a record in short, each with its round icon. */
export function FactGrid({ facts }: { facts: FactLine[] }) {
  return (
    <dl className="fact-grid">
      {facts.map(({ icon: Icon, label, value }) => (
        <div key={label} className="fact-item">
          <span aria-hidden="true" className="fact-disc">
            <Icon />
          </span>
          <div className="min-w-0">
            <dt>{label}</dt>
            <dd title={typeof value === "string" ? value : undefined}>{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

/** A part of the record, by name. */
export function Part({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <p className="part-name">
        <Icon aria-hidden="true" />
        {title}
      </p>
      {children}
    </section>
  );
}
