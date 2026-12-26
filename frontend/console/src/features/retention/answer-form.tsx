/**
 * The answer to a retention action (ADR 0047), as the one asked gives it.
 *
 * A validity review asks one thing of its owner: should these people be
 * invited to consent again? (Only while the project is active; the invitation
 * goes once the officer accepts the answer.) A retention review asks what was
 * done with the data: erased, anonymised (with the reason it could not be
 * erased), kept (with the reason and the date it will be looked at again),
 * or not held at all.
 *
 * A file may go with it - a deletion log, a screenshot, a letter - as proof;
 * the page sends the file first, then the answer.
 */
"use client";

import { Archive, CircleSlash, Eraser, VenetianMask, type LucideIcon } from "lucide-react";
import * as React from "react";

import { FileInput } from "@/components/forms";
import { Choice, ChoiceGroup } from "@/components/forms/layout";
import { DialogFooter } from "@/components/ui/dialog";
import { Alert, Button, Field, Input, Textarea } from "@/components/ui/primitives";
import type { Outcome, RetentionAnswer, ReviewKind } from "@/features/retention/types";

const CHOICES: { value: Outcome; label: string; hint: string; icon: LucideIcon }[] = [
  {
    value: "erased",
    label: "Erased",
    hint: "Deleted everywhere, backups included.",
    icon: Eraser,
  },
  {
    value: "anonymised",
    label: "Anonymised",
    hint: "Nobody can be identified from what is left.",
    icon: VenetianMask,
  },
  {
    value: "kept",
    label: "Kept",
    hint: "A law or a claim needs it kept.",
    icon: Archive,
  },
  {
    value: "not_held",
    label: "Not held",
    hint: "We hold none of these people's data.",
    icon: CircleSlash,
  },
];

export function AnswerForm({
  kind,
  pending,
  problem,
  onAnswer,
}: {
  kind: ReviewKind;
  pending: boolean;
  problem: string | null;
  onAnswer: (body: RetentionAnswer, proof: File | null) => void;
}) {
  const [outcome, setOutcome] = React.useState<Outcome | null>(null);
  const [reconsent, setReconsent] = React.useState<boolean | null>(null);
  const [reason, setReason] = React.useState("");
  const [until, setUntil] = React.useState("");
  const [proof, setProof] = React.useState<File | null>(null);
  const [local, setLocal] = React.useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setLocal(null);
    if (kind === "validity") {
      if (reconsent === null) {
        setLocal("Choose whether to invite these people to consent again.");
        return;
      }
      onAnswer({ reconsent, reason: reason.trim() || null }, proof);
      return;
    }
    if (!outcome) {
      setLocal("Choose what was done.");
      return;
    }
    if ((outcome === "anonymised" || outcome === "kept") && !reason.trim()) {
      setLocal("Say why. Anonymising instead of erasing, and keeping, each need a reason.");
      return;
    }
    if (outcome === "kept" && !until) {
      setLocal("Give the date it will be looked at again.");
      return;
    }
    onAnswer(
      {
        outcome,
        reason: reason.trim() || null,
        keep_until: outcome === "kept" ? until : null,
      },
      proof,
    );
  }

  const needsReason = outcome === "anonymised" || outcome === "kept";
  return (
    <form method="post" noValidate onSubmit={submit} className="form-stack">
      {kind === "validity" ? (
        <ChoiceGroup
          label="Should these people be asked to consent again?"
          required
          columns={2}
        >
          <Choice
            name="reconsent"
            title="Yes, invite them"
            note="Each person gets the project's consent link."
            checked={reconsent === true}
            onChange={() => setReconsent(true)}
          />
          <Choice
            name="reconsent"
            title="No"
            note="Let the consents run out."
            checked={reconsent === false}
            onChange={() => setReconsent(false)}
          />
        </ChoiceGroup>
      ) : (
        <ChoiceGroup label="What was done with the data?" required columns={2}>
          {CHOICES.map((c) => (
            <Choice
              key={c.value}
              name="outcome"
              icon={c.icon}
              title={c.label}
              note={c.hint}
              checked={outcome === c.value}
              onChange={() => setOutcome(c.value)}
            />
          ))}
        </ChoiceGroup>
      )}
      <Field
        label={needsReason ? "Reason" : "Note"}
        required={needsReason}
        hint={
          needsReason
            ? "Kept on the record and shown to the Privacy Office."
            : "Optional. Anything the Privacy Office should know."
        }
      >
        {(props) => (
          <Textarea
            {...props}
            rows={3}
            maxLength={2000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </Field>
      {outcome === "kept" && kind === "retention" && (
        <Field label="Look at it again on" required>
          {(props) => (
            <Input
              {...props}
              type="date"
              value={until}
              onChange={(e) => setUntil(e.target.value)}
            />
          )}
        </Field>
      )}
      {kind === "retention" && (
        <FileInput
          label="Proof"
          hint="Optional. A deletion log, a screenshot or a letter: PDF, PNG, JPG, CSV or text, up to 25 MB."
          accept=".pdf,.png,.jpg,.jpeg,.csv,.txt"
          maxBytes={25 * 1024 * 1024}
          file={proof}
          onChange={setProof}
        />
      )}
      {(local || problem) && <Alert tone="danger">{local ?? problem}</Alert>}
      <DialogFooter>
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Sending…" : "Send the answer"}
        </Button>
      </DialogFooter>
    </form>
  );
}
