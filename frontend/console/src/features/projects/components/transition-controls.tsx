/**
 * Project transition controls.
 *
 * Rendered entirely from `GET /projects/{uuid}/transitions`. The frontend does
 * not know the transition table, which is the point: the alternative is a second
 * copy of the state machine that drifts from the backend, and drift here means
 * showing someone a button that fails on click.
 *
 * Three behaviours worth keeping:
 *
 * - A **blocked** transition renders as a disabled button *with its reason*.
 *   Hiding it leaves the user unable to work out what to fix. Where the reason
 *   is something the reader can go and do, it carries a link to the screen that
 *   does it — a reason without a route is only half an answer.
 * - A transition that **requires a reason** opens a pop-up with a
 *   mandatory note. Returning a project to draft without saying why makes the
 *   history useless to whoever reads it next.
 * - A transition that **publishes the notice** says so before it runs, because
 *   publication freezes the text permanently.
 *
 * The project page renders it once, at the top, as the one next move. It used
 * to be repeated at the foot with every other action on the page, which made
 * the page's primary action two places at once (UX review 2026-10-05). Ids
 * stay per instance all the same, so a second copy elsewhere stays valid.
 */
"use client";

import { ArrowRight, Milestone, TriangleAlert } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Section } from "@/components/layout/record-body";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Alert, Button, Field, Skeleton, Textarea } from "@/components/ui/primitives";
import { type Question, useConfirm } from "@/components/ui/confirm";
import { statusLabel } from "@/components/ui/status";
import { useTransition, useTransitions } from "@/features/projects";
import { ProjectPath } from "@/features/projects/components/project-path";
import type { ProjectStatus, StatusHistoryEntry, TransitionOption } from "@/types";
import { useToast } from "@/providers";

/**
 * A button names what it does; a badge names where things stand. The buttons
 * here used to read "Approved" or "In Draft" - the state, not the act (UX
 * review 2026-10-05). The resulting state is said beside each one.
 */
const PROJECT_ACTIONS: Record<string, string> = {
  pending_approval: "Submit for approval",
  approved: "Approve project",
  in_draft: "Return to draft",
  closed: "Close project",
};

/** The one-click moves that are asked about first, and what each one does. */
const ASKED_FIRST: Partial<Record<string, Question>> = {
  pending_approval: {
    title: "Submit this project for approval?",
    consequence:
      "Every DPO is emailed that it is waiting for a decision. It cannot be edited while it waits: the DPO approves it, or returns it to draft with a reason.",
    confirmLabel: "Submit for approval",
  },
  closed: {
    title: "Close this project?",
    consequence:
      "Closing is final: a closed project cannot be reopened. Its consent links stop working at once, so nobody can give consent on it any more, and the project's owner is emailed.",
    confirmLabel: "Close project",
    tone: "danger",
  },
};

/** Back, or the end: never the button that leads. */
const BESIDE = new Set<string>(["in_draft", "closed"]);

/** Over what still stands in the way of each move. */
const NEEDED: Record<string, string> = {
  pending_approval: "Needed before it can be submitted",
  approved: "Needed before it can be approved",
  in_draft: "Needed before it can go back to draft",
  closed: "Needed before it can be closed",
};

function actionFor(to: string): string {
  return PROJECT_ACTIONS[to] ?? `Move to ${statusLabel("project", to)}`;
}

/** `blockers` falls back to `blocked_by`, so an older server still renders. */
function needsOf(option: TransitionOption): string[] {
  if (option.blockers?.length) return option.blockers;
  return option.blocked_by ? [option.blocked_by] : [];
}

/** Where a blocker is cleared, when that is somewhere else. Matched on the server's
 *  own wording rather than re-deriving the rule here - the frontend does not know the
 *  transition table, and guessing when to offer this would be a second copy of it. */
function wayOut(need: string, noticeUuid?: string | null) {
  if (/approval with a proof/i.test(need))
    return { href: "#approvals", label: "Open approvals" };
  if (!noticeUuid) return null;
  if (/activated/i.test(need))
    return { href: `/notices/${noticeUuid}`, label: "Open the notice" };
  if (/legally approved/i.test(need))
    return { href: `/notices/${noticeUuid}`, label: "Approve the notice" };
  return null;
}

export function TransitionControls({
  projectUuid,
  currentStatus,
  noticeUuid,
  history,
  heading = "What happens next",
}: {
  projectUuid: string;
  currentStatus: ProjectStatus;
  /** The notice this project's approval will publish, when there is one.
   *
   *  Only used to route the reader out of a blocker they can clear: approving
   *  the project is refused until the notice text is legally approved, and that
   *  is done on the notice, not here. */
  noticeUuid?: string | null;
  /** The project's status history: when each step was reached, and by whom. */
  history?: StatusHistoryEntry[];
  heading?: string;
}) {
  const toast = useToast();
  // Unique per instance, so two on one page never share a description.
  const idBase = React.useId();
  const { data, isLoading, error } = useTransitions(projectUuid);
  const transition = useTransition(projectUuid);

  const [pending, setPending] = React.useState<TransitionOption | null>(null);
  const [reason, setReason] = React.useState("");
  const [reasonError, setReasonError] = React.useState<string | null>(null);
  // A move made on one click is asked about first where it writes to people
  // or cannot be undone (2026-11-12). The moves that need a reason, or publish
  // the notice, already open a panel that says what they do.
  const asking = useConfirm();

  const available = data?.available ?? [];
  const blocked = available
    .map((option) => ({ to: option.to, needs: needsOf(option) }))
    .filter((option) => option.needs.length > 0);

  async function run(option: TransitionOption, note: string) {
    try {
      const result = await transition.mutateAsync({
        to: option.to,
        reason: note.trim() || undefined,
      });
      toast.success(
        `Moved to ${statusLabel("project", result.to)}`,
        option.publishes_notice
          ? "The notice has been published and its text is now frozen."
          : undefined,
      );
      setPending(null);
      setReason("");
    } catch (err) {
      // The server is the authority on whether a transition is permitted; if it
      // refuses, show its sentence rather than paraphrasing.
      const message =
        err && typeof err === "object" && "userMessage" in err
          ? (err as { userMessage: () => string }).userMessage()
          : "The transition failed.";
      toast.error("Could not move this project", message);
    }
  }

  async function onClick(option: TransitionOption) {
    if (!option.allowed) return;
    if (option.reason_required || option.publishes_notice) {
      setPending(option);
      setReason("");
      setReasonError(null);
      return;
    }
    const question = ASKED_FIRST[option.to];
    if (question && !(await asking.ask(question))) return;
    void run(option, "");
  }

  return (
    <Section
      icon={Milestone}
      title={heading}
      actions={
        isLoading ? (
          <Skeleton className="h-8 w-32" />
        ) : available.length > 0 ? (
          // The way on is the filled one, last; back, or an end, stands before it.
          [
            ...available.filter((option) => BESIDE.has(option.to)),
            ...available.filter((option) => !BESIDE.has(option.to)),
          ].map((option) => (
            <Button
              key={option.to}
              variant={option.allowed && !BESIDE.has(option.to) ? "primary" : "secondary"}
              size="sm"
              disabled={!option.allowed}
              onClick={() => void onClick(option)}
              // The disabled reason is announced, not only shown.
              aria-describedby={
                needsOf(option).length ? `${idBase}-blocked-${option.to}` : undefined
              }
              title={option.blocked_by}
            >
              {actionFor(option.to)}
              {!BESIDE.has(option.to) && <ArrowRight className="size-4" />}
            </Button>
          ))
        ) : error ? null : (
          <p className="text-xs text-text-muted">
            {currentStatus === "closed"
              ? "A closed project cannot be reopened."
              : "Nothing for your role to do here."}
          </p>
        )
      }
    >
      <ProjectPath status={data?.current ?? currentStatus} history={history} />

      {/* Every unmet requirement, not only the first. Clearing one to discover the
          next reads as the system finding new objections, when the list was
          always there. */}
      {blocked.map(({ to, needs }) => (
        <div key={to} id={`${idBase}-blocked-${to}`} className="path-needs">
          <p>{NEEDED[to] ?? "Still needed first"}</p>
          <ul>
            {needs.map((need) => {
              const way = wayOut(need, noticeUuid);
              return (
                <li key={need}>
                  <TriangleAlert aria-hidden="true" />
                  <span>{need}</span>
                  {way && (
                    <Link href={way.href}>
                      {way.label}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <Dialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        {pending && (
          <DialogContent title={actionFor(pending.to)}>
            <div className="space-y-4">
              {pending.publishes_notice && (
                <Alert tone="warning">
                  <p>
                    This publishes the project&apos;s notice. Its text and hash are frozen
                    at that moment and cannot be edited afterwards - a correction requires a
                    new version. The data subjects who consent from now on are consenting to
                    exactly this text.
                  </p>
                </Alert>
              )}
              <Field
                label={pending.reason_required ? "Reason" : "Note (optional)"}
                error={reasonError ?? undefined}
                required={pending.reason_required}
                hint={
                  pending.reason_required
                    ? "Whoever reads the history next needs to understand why this went back."
                    : undefined
                }
              >
                {(props) => (
                  <Textarea
                    {...props}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    placeholder={
                      pending.reason_required
                        ? "e.g. The site list is incomplete - Lab B is missing."
                        : ""
                    }
                  />
                )}
              </Field>
            </div>
            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => {
                  setPending(null);
                  setReasonError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={transition.isPending}
                onClick={() => {
                  if (pending.reason_required && !reason.trim()) {
                    setReasonError("A reason is required for this transition.");
                    return;
                  }
                  void run(pending, reason);
                }}
              >
                {actionFor(pending.to)}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
      {asking.dialog}
    </Section>
  );
}
