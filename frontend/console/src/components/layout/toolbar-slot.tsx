/**
 * Where a list's filters are, so the page's buttons can stand beside them
 * (2026-12-24): search, filters and "Register a project" in one row.
 *
 * The header and the filters are siblings in every page, and each page would
 * otherwise have to hand its buttons from one to the other. The filter bar
 * offers a place at its end; `PageHeader` puts its actions there when there is
 * one, and keeps them beside the title when there is not.
 *
 * The other way round, a list says how many it holds beside the page's name:
 * the header offers a place there, and the list fills it.
 */
"use client";

import * as React from "react";
import { createPortal } from "react-dom";

const Slot = React.createContext<HTMLElement | null>(null);
const SetSlot = React.createContext<((el: HTMLElement | null) => void) | null>(null);
const Count = React.createContext<HTMLElement | null>(null);
const SetCount = React.createContext<((el: HTMLElement | null) => void) | null>(null);

export function ToolbarSlotProvider({ children }: { children: React.ReactNode }) {
  const [el, setEl] = React.useState<HTMLElement | null>(null);
  const [count, setCount] = React.useState<HTMLElement | null>(null);
  return (
    <SetSlot.Provider value={setEl}>
      <SetCount.Provider value={setCount}>
        <Slot.Provider value={el}>
          <Count.Provider value={count}>{children}</Count.Provider>
        </Slot.Provider>
      </SetCount.Provider>
    </SetSlot.Provider>
  );
}

/** The place beside the filters, when the page has filters. */
export function useToolbarSlot(): HTMLElement | null {
  return React.useContext(Slot);
}

/** The place itself: the last thing in the filter bar. */
export function ToolbarSlot() {
  const set = React.useContext(SetSlot);
  return <div ref={set} data-tool="actions" className="tool-actions" />;
}

/** The place beside a page's name; nothing is seen of it until it is filled. */
export function TitleCountSlot() {
  const set = React.useContext(SetCount);
  return <span ref={set} className="title-count" />;
}

/** How many a page's list holds, as filtered, put beside the page's name. */
export function TitleCount({ total }: { total: number | null | undefined }) {
  const el = React.useContext(Count);
  if (!el || total == null) return null;
  return createPortal(
    <>
      {total.toLocaleString("en-IN")}
      <span className="sr-only"> in this list</span>
    </>,
    el,
  );
}
