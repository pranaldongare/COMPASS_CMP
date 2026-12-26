/**
 * What is waiting for this person, most urgent first. A kind of work, or a mark
 * pressed on a chart beside it, leaves only its own; each row opens the record.
 */
"use client";

import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Database,
  FolderKanban,
  Inbox,
  Link2,
  ListTodo,
  Lock,
  type LucideIcon,
  MapPin,
  Scale,
  ScrollText,
  ShieldAlert,
  UserPlus,
  X,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { type At, ChartPanel, number, PRESS } from "@/components/charts";
import { Avatar, Card, Select } from "@/components/ui/primitives";
import {
  dueWords,
  howMany,
  type Kind,
  queueName,
  type Task,
} from "@/features/dashboard/work";
import { cn, formatDate } from "@/lib/format";

/** As many rows as are shown at first. */
const FEW = 9;

function iconOf(kind: string): LucideIcon {
  const k = kind.toLowerCase();
  if (/breach|incident/.test(k)) return ShieldAlert;
  if (/request|grievance/.test(k)) return Scale;
  if (/ticket/.test(k)) return Inbox;
  if (/template/.test(k)) return ScrollText;
  if (/link/.test(k)) return Link2;
  if (/site/.test(k)) return MapPin;
  if (/processor|collector|suspended/.test(k)) return Building2;
  if (/lockout/.test(k)) return Lock;
  if (/exception|floor|asset/.test(k)) return AlertTriangle;
  if (/language/.test(k)) return ScrollText;
  if (/source/.test(k)) return Database;
  if (/invite/.test(k)) return UserPlus;
  return FolderKanban;
}

const CIRCLE =
  "grid size-8 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-text";

export function WorkPanel({
  kinds,
  kind,
  onKind,
  tasks,
  asked,
  onClear,
  at,
}: {
  kinds: Kind[];
  /** The kind asked for; none is all of them. */
  kind: string | null;
  onKind: (kind: string | null) => void;
  /** Those left by what was asked for, in order. */
  tasks: Task[];
  /** What a chart was pressed for, in words. */
  asked: string[];
  onClear: () => void;
  at: At;
}) {
  const [open, setOpen] = React.useState(false);
  const every = kinds.flatMap((k) => k.tasks);
  const more = kinds.some((k) => k.more);
  const late = howMany(every.filter((t) => t.late));
  const all = `${number(howMany(every))}${more ? "+" : ""}`;
  const chosen = kinds.find((k) => k.key === kind);
  const shown = open ? tasks : tasks.slice(0, FEW);
  const pills = [
    { key: null, name: "All", count: all },
    ...kinds.map((k) => ({
      key: k.key,
      name: k.name,
      count: `${number(howMany(k.tasks))}${k.more ? "+" : ""}`,
    })),
  ];
  return (
    <ChartPanel
      icon={ListTodo}
      title="Your work"
      answer={{
        value: all,
        words: late > 0 ? `to do, ${number(late)} late` : "to do, none late",
      }}
      aside={asked.map((words) => (
        <button
          key={words}
          type="button"
          onClick={onClear}
          aria-label={`Show all again, not only ${words}`}
          className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-accent-border bg-accent-subtle px-3 font-semibold text-accent-text focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none"
        >
          {words}
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ))}
      {...at}
    >
      {kinds.length > 1 && (
        // On a phone so many pills are half a screen: there they are one choice.
        <Select
          aria-label="Kind of work"
          value={kind ?? ""}
          onChange={(event) => {
            onKind(event.target.value || null);
            setOpen(false);
          }}
          className="mt-1 mb-2 font-semibold sm:hidden"
        >
          {pills.map((p) => (
            <option key={p.key ?? "all"} value={p.key ?? ""}>
              {p.name} ({p.count})
            </option>
          ))}
        </Select>
      )}
      {kinds.length > 1 && (
        <div
          role="group"
          aria-label="Kind of work"
          className="mb-2 flex flex-wrap gap-1.5 max-sm:hidden"
        >
          {pills.map((p) => (
            <button
              key={p.key ?? "all"}
              type="button"
              aria-pressed={p.key === kind}
              onClick={() => {
                onKind(p.key);
                setOpen(false);
              }}
              className={cn(
                "h-7 cursor-pointer rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent-border)] focus-visible:outline-none",
                p.key === kind
                  ? "border-accent-border bg-accent-subtle text-accent-text"
                  : "border-border text-text-muted hover:text-text",
              )}
            >
              {p.name} <span className="tabular font-bold">{p.count}</span>
            </button>
          ))}
        </div>
      )}
      {tasks.length === 0 ? (
        <p className="my-auto py-6 text-center text-sm text-text-subtle">None of these.</p>
      ) : (
        <ul data-testid="work" className="@container -mx-2">
          {shown.map((t) => (
            <Row key={t.id} task={t} />
          ))}
        </ul>
      )}
      {(tasks.length > FEW || chosen?.href) && (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-xs font-semibold text-accent-text">
          {tasks.length > FEW ? (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              className={cn("rounded-full px-2 py-1", PRESS)}
            >
              {open ? "Show fewer" : `${number(tasks.length - FEW)} more`}
            </button>
          ) : (
            <span />
          )}
          {chosen?.href && (
            <Link
              href={chosen.href}
              className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1", PRESS)}
            >
              Open the list
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </ChartPanel>
  );
}

function Row({ task: t }: { task: Task }) {
  const due = dueWords(t);
  const soon = t.late || (t.days !== null && t.days <= 7);
  const line = (
    <>
      {t.person ? (
        <Avatar name={t.name} className="bg-accent-subtle text-accent-text" />
      ) : (
        <span aria-hidden="true" className={CIRCLE}>
          {React.createElement(iconOf(t.kind), { className: "size-4" })}
        </span>
      )}
      <span
        className={cn("min-w-0", !t.todo && !t.code && "@lg:col-span-2 @2xl:col-span-3")}
      >
        <span className="block leading-snug font-medium text-text">{t.name}</span>
        {/* Beside the name where there is a column for it. */}
        {(t.todo || t.code) && (
          <span className="block text-xs text-text-muted @lg:hidden">
            {t.todo || t.code}
          </span>
        )}
      </span>
      {(t.todo || t.code) && (
        <span
          className={cn(
            "hidden min-w-0 leading-snug text-text-muted @lg:block",
            !t.code && "@2xl:col-span-2",
          )}
        >
          {t.todo}
        </span>
      )}
      {t.code && (
        <span className="tabular hidden text-xs text-text-subtle @2xl:block">{t.code}</span>
      )}
      <span className="flex justify-end">
        {t.count !== null ? (
          <span className="tabular rounded-full bg-accent-subtle px-2.5 py-0.5 text-xs font-bold text-accent-text">
            {number(t.count)}
          </span>
        ) : due ? (
          <span
            title={t.due ? `Due ${formatDate(t.due)}` : undefined}
            className={cn(
              "tabular rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
              t.late
                ? "bg-[var(--btn)] text-[var(--btn-on)]"
                : soon
                  ? "bg-accent-subtle text-accent-text"
                  : "text-text-muted",
            )}
          >
            {due}
          </span>
        ) : null}
      </span>
      <ChevronRight
        className={cn(
          "size-4 text-text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text",
          !t.href && "invisible",
        )}
        aria-hidden="true"
      />
    </>
  );
  const row =
    "group grid min-h-12 grid-cols-[2rem_minmax(0,1fr)_auto_1rem] items-center gap-3 rounded-xl px-2 py-1.5 text-xs @lg:grid-cols-[2rem_minmax(0,1.15fr)_minmax(0,1fr)_auto_1rem] @2xl:grid-cols-[2rem_minmax(0,1.3fr)_minmax(0,1fr)_7.5rem_6rem_1rem]";
  return (
    <li className="border-b border-border/60 last:border-b-0">
      {t.href ? (
        <Link href={t.href} className={cn(row, "transition-colors", PRESS)}>
          {line}
        </Link>
      ) : (
        <div className={row}>{line}</div>
      )}
    </li>
  );
}

/** Nothing is waiting: said in one line, with what was looked at. */
export function AllClear({ checked }: { checked: string[] }) {
  return (
    <Card
      className="chart-in flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl px-5 py-4"
      style={{ "--place": 4 } as React.CSSProperties}
    >
      <p className="flex items-center gap-3 text-sm font-semibold text-accent-text">
        <span aria-hidden="true" className={CIRCLE}>
          <CheckCircle2 className="size-4" />
        </span>
        Nothing is waiting for you
      </p>
      <ul className="flex flex-wrap gap-1.5 lg:ml-auto">
        {checked.map((name) => (
          <li
            key={name}
            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border px-3 text-xs text-text-muted"
          >
            {queueName(name)}
            <span className="tabular font-bold text-text">0</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
