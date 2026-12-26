/**
 * The row above a list: search, its filters, then the page's own buttons.
 *
 * One row, always (2026-12-24). The filters that do not fit go behind "More
 * filters", which opens them on a line of their own; one of them being set
 * opens it from the start and is counted on the button, so a list is never
 * narrowed by something out of sight.
 *
 * What fits is measured, not guessed from the screen's width: a filter is as
 * wide as its value, and the buttons differ from page to page. The staff console's.
 */
"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import * as React from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/format";
import { PHONE } from "@/lib/use-phone";

/** Below this the search has the row to itself. */
const NARROW = 560;
/** Room for the button that opens the rest. */
const MORE = 136;

type Item = React.ReactElement<{
  value?: unknown;
  checked?: boolean;
  allLabel?: string | null;
}>;

const leads = (item: Item) =>
  typeof item.type !== "string" && Boolean((item.type as { leadsRow?: boolean }).leadsRow);

/** Set by the reader: a filter that always has a value is not counted. */
const isSet = ({ props }: Item) =>
  props.allLabel !== null && (Boolean(props.value) || Boolean(props.checked));

/** How many filters fit beside the search and the page's buttons. */
function fitting(bar: HTMLElement): number {
  const tools = [...bar.children].filter(
    (el): el is HTMLElement => el instanceof HTMLElement,
  );
  const chips = tools.filter((el) => el.dataset.tool === "filter");
  const away = chips.filter((el) => el.hidden);
  for (const el of away) el.hidden = false;
  const gap = parseFloat(getComputedStyle(bar).columnGap) || 0;
  const widths = chips.map((el) => el.offsetWidth + gap);
  for (const el of away) el.hidden = true;

  const width = bar.clientWidth;
  // Not laid out (a hidden tab, a test): everything stays.
  if (width === 0) return chips.length;
  // On a phone every filter is behind the one round button.
  if (window.matchMedia?.(PHONE).matches) return 0;
  let room = width + gap;
  for (const el of tools) {
    if (el.dataset.tool === "search" && width >= NARROW) {
      room -= (parseFloat(getComputedStyle(el).minWidth) || el.offsetWidth) + gap;
    } else if (el.dataset.tool === "extra" || el.dataset.tool === "actions") {
      if (el.offsetWidth > 0) room -= el.offsetWidth + gap;
    }
  }
  if (widths.reduce((sum, w) => sum + w, 0) <= room) return chips.length;
  room -= MORE + gap;
  let n = 0;
  while (n < widths.length && widths[n] <= room) room -= widths[n++];
  return n;
}

export function FilterBar({
  children,
  actions,
}: {
  children: React.ReactNode;
  /** The page's own buttons, at the end of the row. */
  actions?: React.ReactNode;
}) {
  const bar = React.useRef<HTMLDivElement>(null);
  const id = React.useId();
  const items = React.Children.toArray(children).filter(React.isValidElement) as Item[];
  const search = items.find(leads) ?? items.find((i) => i === items[0] && i.type === "div");
  // A plain element among the filters is the page's own ("Clear filters").
  // So is a button: it is never put away with them.
  const own = items.filter(
    (i) => i !== search && (typeof i.type === "string" || i.type === Button),
  );
  const filters = items.filter((i) => i !== search && !own.includes(i));

  const [fit, setFit] = React.useState(filters.length);
  const [opened, setOpened] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    const el = bar.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => {
      const next = fitting(el);
      // Before the paint, so a row is never seen breaking into two first.
      flushSync(() => setFit(next));
    });
    watch.observe(el);
    for (const child of el.children) watch.observe(child);
    return () => watch.disconnect();
  }, [items.length]);

  const near = filters.slice(0, fit);
  const rest = filters.slice(fit);
  const setAway = rest.filter(isSet).length;
  const open = opened ?? setAway > 0;

  return (
    <div
      ref={bar}
      className="list-tools mb-4 flex flex-wrap items-center gap-2.5"
      role="group"
      aria-label="Filters"
    >
      {search && (
        <div key="search" data-tool="search" className="tool-search">
          {search}
        </div>
      )}
      {near.map((item) => (
        <div key={item.key} data-tool="filter" className="tool">
          {item}
        </div>
      ))}
      {own.map((item) => (
        <div key={item.key} data-tool="extra" className="tool">
          {item}
        </div>
      ))}
      {rest.length > 0 && (
        <button
          key="more"
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-rest`}
          onClick={() => setOpened(!open)}
          className={cn("more-filters", setAway > 0 && "is-set")}
        >
          <SlidersHorizontal aria-hidden="true" />
          <span className="more-words">{near.length > 0 ? "More filters" : "Filters"}</span>
          {setAway > 0 && <span className="more-count">{setAway}</span>}
          <ChevronDown
            aria-hidden="true"
            className={cn("transition-transform", open && "rotate-180")}
          />
        </button>
      )}
      {actions && (
        <div key="actions" data-tool="actions" className="tool-actions">
          {actions}
        </div>
      )}
      {rest.length > 0 && open && (
        <span key="break" id={`${id}-rest`} className="tool-break" />
      )}
      {rest.map((item) => (
        <div key={item.key} data-tool="filter" className="tool" hidden={!open}>
          {item}
        </div>
      ))}
    </div>
  );
}
