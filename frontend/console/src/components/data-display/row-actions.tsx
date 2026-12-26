/**
 * What a row can do (2026-12-24, the user's reference): the two actions people
 * reach for - View and Edit - as small buttons on the row, and the ⋯ menu with
 * everything beside them when there is more than those. A card (`onCard`) opens
 * by itself, so there View stays in the menu, and its line is kept short: the
 * picture alone on a laptop, with its word on hover.
 */
import Link from "next/link";
import * as React from "react";

import { RowActions as RowMenu, type RowAction } from "@/components/ui/overlay";

const ON_THE_ROW = ["View", "Edit"];
const ON_A_CARD = ["Edit"];

export function RowActions({
  label,
  actions,
  compact = false,
  onCard = false,
}: {
  label: string;
  actions: RowAction[];
  /** On a full list: the pictures alone on a laptop, each with its word on hover. */
  compact?: boolean;
  /** On a card that opens the record itself (record-card.tsx). */
  onCard?: boolean;
}) {
  const shown = actions.filter(Boolean);
  const onRow = onCard ? ON_A_CARD : ON_THE_ROW;
  const quick = shown.filter((a) => onRow.includes(a.label) && !a.disabled);
  const more = shown.some((a) => !quick.includes(a) && !(onCard && a.label === "View"));
  return (
    <span className="inline-flex items-center justify-end gap-1.5">
      {quick.map((action) => {
        const body = (
          <>
            {action.icon &&
              React.createElement(action.icon, { className: "size-3.5 shrink-0" })}
            {action.label}
          </>
        );
        return action.href ? (
          <Link
            key={action.label}
            href={action.href}
            className={compact || onCard ? "row-btn is-compact" : "row-btn"}
            title={action.label}
          >
            {body}
          </Link>
        ) : (
          <button
            key={action.label}
            type="button"
            onClick={action.onSelect}
            className={compact || onCard ? "row-btn is-compact" : "row-btn"}
            title={action.label}
          >
            {body}
          </button>
        );
      })}
      {more && <RowMenu label={label} actions={shown} />}
    </span>
  );
}
