/**
 * The step indicator.
 *
 * Shown because the flow has four steps, and somebody halfway through a consent
 * form on a phone at a collection site needs to know how much is left. A person
 * who cannot see how far they have to go is a person who abandons the form —
 * and an abandoned consent form is a collection that did not happen.
 */
"use client";

import { Check, FileText, type LucideIcon, ShieldCheck, UserRound } from "lucide-react";

export type Step =
  | "loading"
  | "invalid"
  /** The link could not be checked - an outage, not a bad link. */
  | "unavailable"
  | "identify"
  | "verify"
  /** Signed in by her organisation, with no account yet: confirm a mobile. */
  | "sso-mobile"
  | "age"
  /** Her code was accepted and spent; the notice is on its way. */
  | "opening"
  | "notice"
  | "done";

/**
 * Only the four steps a person walks. `loading` and `invalid` are states the
 * flow can be in, not places it goes, and showing them as stops on a journey
 * would be a lie about the journey.
 */
export const STEP_LABELS: Array<{ key: Step; label: string; icon: LucideIcon }> = [
  { key: "identify", label: "Your details", icon: UserRound },
  { key: "verify", label: "Confirm", icon: ShieldCheck },
  { key: "notice", label: "The notice", icon: FileText },
  { key: "done", label: "Done", icon: Check },
];

export function Steps({ current }: { current: Step }) {
  // Asking her to confirm her age is part of confirming who she is, not a stop of
  // its own: most people never see it.
  const shown =
    current === "age" || current === "sso-mobile"
      ? "verify"
      : current === "opening"
        ? "notice"
        : current;
  const index = STEP_LABELS.findIndex((s) => s.key === shown);
  return (
    <ol aria-label="Progress" className="steps is-row">
      {STEP_LABELS.map(({ key, label, icon: Icon }, i) => {
        // The last one is reached by finishing: nothing is left to do on it.
        const state =
          i < index || shown === "done" ? "done" : i === index ? "current" : "todo";
        return (
          <li
            key={key}
            className="step"
            data-state={state}
            aria-current={i === index ? "step" : undefined}
          >
            <span aria-hidden="true" className="step-dot">
              {state === "done" ? <Check /> : <Icon />}
            </span>
            <b>{label}</b>
            <span className="sr-only">
              {state === "done" ? "done" : state === "current" ? "now" : "to do"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
