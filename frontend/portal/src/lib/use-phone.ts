import * as React from "react";

/** A phone's width, where the portal has a layout of its own (styles/portal-phone.css). */
export const PHONE = "(max-width: 47.99rem)";

function watch(onChange: () => void) {
  const query = window.matchMedia?.(PHONE);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

/** For what only a phone has, so that nothing else reads it or fetches it. What is on
 *  every screen and only looks different is the style sheet's. */
export function usePhone(): boolean {
  return React.useSyncExternalStore(
    watch,
    () => window.matchMedia?.(PHONE).matches ?? false,
    () => false,
  );
}
