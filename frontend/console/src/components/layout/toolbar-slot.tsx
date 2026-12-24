/**
 * Where a list's filters are, so the page's buttons can stand beside them
 * (2026-12-24): search, filters and "Register a project" in one row.
 *
 * The header and the filters are siblings in every page, and each page would
 * otherwise have to hand its buttons from one to the other. The filter bar
 * offers a place at its end; `PageHeader` puts its actions there when there is
 * one, and keeps them beside the title when there is not.
 */
"use client";

import * as React from "react";

const Slot = React.createContext<HTMLElement | null>(null);
const SetSlot = React.createContext<((el: HTMLElement | null) => void) | null>(null);

export function ToolbarSlotProvider({ children }: { children: React.ReactNode }) {
  const [el, setEl] = React.useState<HTMLElement | null>(null);
  return (
    <SetSlot.Provider value={setEl}>
      <Slot.Provider value={el}>{children}</Slot.Provider>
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
