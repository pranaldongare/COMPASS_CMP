/**
 * The console's mark: a shield whose tick runs out through its edge - staff protect
 * what was agreed, and keep the proof of it (2026-12-26, the user's choice). The
 * portal's is a lock with a person for its keyhole, in a file of the same name.
 *
 * White on its own blue tile, the same picture as the browser's tab (app/icon.svg,
 * app/favicon.ico, app/apple-icon.png). Change it there too. Decorative: the
 * product's name is always beside it, or in the label of the link round it.
 */
import * as React from "react";

import { config } from "@/lib/config";
import { cn } from "@/lib/format";

export function BrandTile({ className }: { className?: string }) {
  const cut = React.useId();
  return (
    <span aria-hidden="true" className={cn("brand-tile", className)}>
      <svg viewBox="-12 -12 120 120">
        <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="96" height="96">
          <path fill="#fff" d="M0 0h96v96H0z" />
          <path
            d="M31.5 47.5 43.5 59.5 88 15"
            fill="none"
            stroke="#000"
            strokeWidth="9.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>
        <path
          mask={`url(#${cut})`}
          fill="#fff"
          d="M48 11.5 77 22.6a4 4 0 0 1 2.6 3.7V47c0 18.6-12.2 31.3-30.2 37.6a4.2 4.2 0 0 1-2.8 0C28.6 78.3 16.4 65.6 16.4 47V26.3a4 4 0 0 1 2.6-3.7Z"
        />
      </svg>
    </span>
  );
}

/** The first line at the head of the help manual (features/help, the same in both apps). */
export function ManualName() {
  return <span className="block text-sm leading-tight">{config.appName}</span>;
}
