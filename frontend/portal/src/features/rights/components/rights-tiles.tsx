/**
 * The rights a nominee may be given, a tile to each: ticked in the form that names
 * them, and shown the same way once they are named, so what was chosen is what is
 * read back. The ones that were not given are said to be not given.
 */
"use client";

import { Check, X } from "lucide-react";

import { REQUEST_ICON, REQUEST_TYPE_COPY } from "@/features/rights/components/copy";
import type { RightsRequestType } from "@/types";
import { RIGHTS_REQUEST_TYPES_TAKEN } from "@/types";

type Given = (typeof RIGHTS_REQUEST_TYPES_TAKEN)[number];

/** In a few words: to the person whose rights they are, or to their nominee. */
const LETS: Record<"you" | "them", Record<RightsRequestType, string>> = {
  you: {
    access: "Ask what data we hold about you",
    correction: "Ask us to correct your data",
    erasure: "Ask us to erase your data",
    grievance: "Complain to us on your behalf",
  },
  them: {
    access: "Ask what data we hold about them",
    correction: "Ask us to correct their data",
    erasure: "Ask us to erase their data",
    grievance: "Complain to us on their behalf",
  },
};

/** Every right that can be given; and one given under an earlier form is still there
 *  to see. */
const every = (given: RightsRequestType[]) => [
  ...new Set([...RIGHTS_REQUEST_TYPES_TAKEN, ...given]),
];
export const rightsCount = (given: RightsRequestType[]) => every(given).length;

/** By name on one line, the way a consent lists its purposes. */
export function RightsChips({ rights }: { rights: RightsRequestType[] }) {
  return (
    <ul aria-label="Rights" className="rec-chips flex-wrap">
      {every(rights).map((type) => {
        const given = rights.includes(type);
        return (
          <li key={type} className="rec-chip" data-no={!given || undefined}>
            {given ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
            <span className="sr-only">{given ? "Given: " : "Not given: "}</span>
            {REQUEST_TYPE_COPY[type].label}
          </li>
        );
      })}
    </ul>
  );
}

export function RightsPicker({
  value,
  onChange,
  errorId,
}: {
  value: string[];
  onChange: (next: Given[]) => void;
  /** The error under them, while there is one. */
  errorId?: string;
}) {
  return (
    <div className="thirds">
      {RIGHTS_REQUEST_TYPES_TAKEN.map((type) => (
        <label key={type} className="tick-box right-tile">
          <Words type={type} of="you" />
          <input
            type="checkbox"
            className="tick"
            checked={value.includes(type)}
            onChange={(e) =>
              // In the order they are shown, whichever was ticked last.
              onChange(
                RIGHTS_REQUEST_TYPES_TAKEN.filter((t) =>
                  t === type ? e.target.checked : value.includes(t),
                ),
              )
            }
            aria-invalid={errorId ? true : undefined}
            aria-describedby={errorId}
          />
        </label>
      ))}
    </div>
  );
}

export function RightsGiven({
  rights,
  of,
}: {
  rights: RightsRequestType[];
  /** Whose rights they are, to the one reading. */
  of: "you" | "them";
}) {
  return (
    <ul className="thirds">
      {every(rights).map((type) => {
        const given = rights.includes(type);
        return (
          <li key={type} className="right-tile" data-given={given}>
            <Words type={type} of={of} />
            {given ? (
              <span className="right-mark">
                <Check aria-hidden="true" />
                <span className="sr-only">Allowed</span>
              </span>
            ) : (
              <span className="tick-note">Not given</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Words({ type, of }: { type: RightsRequestType; of: "you" | "them" }) {
  const Icon = REQUEST_ICON[type];
  return (
    <>
      <span aria-hidden="true" className="fact-disc">
        <Icon />
      </span>
      <span className="right-words">
        <span className="right-name">{REQUEST_TYPE_COPY[type].label}</span>
        <span className="tick-note">{LETS[of][type]}</span>
      </span>
    </>
  );
}
