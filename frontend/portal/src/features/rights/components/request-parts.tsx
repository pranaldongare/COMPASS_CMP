/**
 * The parts of one request, as the person entitled to it sees them: her answer,
 * where it stands, what she asked, and what it refers to.
 *
 * Shared by her own page (`RequestRecord`) and a nominee's (`RequestDetail`): a
 * nominee under section 14 is the person exercising the right, so what they are
 * shown of a request they raised is what she is shown of hers. Two copies would
 * drift, and the one that drifted would be the nominee's.
 *
 * The office's working is not here: the clock's internal checkpoints and the staff
 * flow, the verification notes and the holders' tickets - the holders themselves are
 * in the answer. Everything recorded about it is one click away.
 */
"use client";

import {
  ArrowRight,
  Check,
  Download,
  Fingerprint,
  FolderSearch,
  Inbox,
  type LucideIcon,
  MailCheck,
  Minus,
  Paperclip,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { useReturnFocus } from "@/components/data-display/return-focus";
import { FormError, useApiForm } from "@/components/forms";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Alert, Button, Field, Mono, Textarea } from "@/components/ui/primitives";
import { downloadMyResponseFile } from "@/features/rights/api";
import {
  OUTCOME_COPY,
  RequestStatusBadge,
  RequestTypeBadge,
} from "@/features/rights/components/copy";
import { useDispute } from "@/features/rights/mutations";
import { excerpt } from "@/features/rights/relate";
import {
  disputeSchema,
  type DisputeForm as DisputeFormValues,
  type DisputeValues,
} from "@/features/rights/schemas";
import { ApiError } from "@/lib/errors";
import { formatBytes, formatDate, saveBlob } from "@/lib/format";
import { useToast } from "@/providers";
import type { MyRequest } from "@/types";

/* ------------------------------------------------------------- the steps */

export type StepState = "done" | "current" | "todo" | "skipped";

export interface Step {
  label: string;
  note?: string;
  state: StepState;
  /** A date that has passed without the step. */
  late?: boolean;
}

/** Outcomes that end a request before her data is gathered. */
const EARLY: readonly string[] = ["refused", "not_verified", "reclassified_withdrawal"];

/** Where a request stands, in four steps in her words. */
export function progressSteps(r: MyRequest): Step[] {
  const closed = r.status === "closed";
  const verified = r.verification_status === "verified";
  const unconfirmed = r.verification_status === "failed" || r.outcome === "not_verified";
  const grievance = r.request_type === "grievance";
  const ended = closed && EARLY.includes(r.outcome ?? "");

  const you: Step = verified
    ? { label: "We confirmed it was you", state: "done" }
    : unconfirmed
      ? { label: "We could not confirm it was you", state: "skipped" }
      : {
          label: "Confirm it was you",
          note: "with the code sent to the contact we hold",
          state: "current",
        };

  const started = r.status !== "received" || closed;
  const middle: Step = ended
    ? { label: grievance ? "Looked into" : "Data gathered", state: "skipped" }
    : closed
      ? { label: grievance ? "We looked into it" : "We gathered your data", state: "done" }
      : started
        ? {
            label: grievance ? "We are looking into it" : "We are gathering your data",
            note:
              r.status === "awaiting_holders"
                ? "from the teams that hold it"
                : r.status === "collating"
                  ? "preparing your answer"
                  : undefined,
            state: "current",
          }
        : {
            label: grievance ? "We look into it" : "We gather your data",
            note: verified ? "starting shortly" : undefined,
            state: verified ? "current" : "todo",
          };

  const answered = r.responded_at ?? r.closed_at;
  const answer: Step = closed
    ? {
        label: grievance ? "Decided" : "Answered",
        note: answered ? formatDate(answered) : undefined,
        state: "done",
      }
    : {
        label: grievance ? "Our decision" : "Your answer",
        note: r.clock.overdue
          ? `was due ${formatDate(r.due_at)}`
          : `by ${formatDate(r.due_at)}`,
        state: "todo",
        late: r.clock.overdue,
      };

  return [
    { label: "Received", note: formatDate(r.received_at), state: "done" },
    you,
    middle,
    answer,
  ];
}

/** What each of the four is, in a picture: received, you, the work, the answer. */
const STEP_ICONS: LucideIcon[] = [Inbox, Fingerprint, FolderSearch, MailCheck];

export function Progress({ request: r }: { request: MyRequest }) {
  const steps = progressSteps(r);
  return (
    <ol aria-label="Where it is" className="steps">
      {steps.map((s, i) => {
        const Icon =
          s.state === "done" ? Check : s.state === "skipped" ? Minus : STEP_ICONS[i]!;
        return (
          <li
            key={s.label}
            aria-current={s.state === "current" ? "step" : undefined}
            className="step"
            data-state={s.state}
            data-late={s.late || undefined}
          >
            <span className="step-dot" aria-hidden="true">
              <Icon />
            </span>
            <b>{s.label}</b>
            {s.note && <span>{s.note}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------- its answer */

/** What she was told, whichever way it went. */
export const answerOf = (r: MyRequest) =>
  r.status === "closed" ? (r.response_text ?? r.refusal_reason) : null;

export const answeredAt = (r: MyRequest) => r.responded_at ?? r.closed_at;

/** The answer in full, the files released with it, and where to go from here. */
export function Answer({ request: r }: { request: MyRequest }) {
  const toast = useToast();
  const [fetching, setFetching] = React.useState<string | null>(null);

  async function download(fileUuid: string, name: string) {
    setFetching(fileUuid);
    try {
      const file = await downloadMyResponseFile(r.request_uuid, fileUuid);
      saveBlob(file.blob, file.filename || name);
    } catch (err) {
      toast.error(
        "Could not download",
        err instanceof ApiError ? err.userMessage() : undefined,
      );
    } finally {
      setFetching(null);
    }
  }

  return (
    <>
      <p className="max-w-[80ch] text-sm whitespace-pre-wrap">{answerOf(r)}</p>
      {r.remedy_text && (
        <p className="mt-2 max-w-[80ch] text-sm">
          <span className="font-medium">Remedy: </span>
          {r.remedy_text}
        </p>
      )}
      {r.response_files.length > 0 && (
        <ul className="file-list" aria-label="Files">
          {r.response_files.map((f) => (
            <li key={f.file_uuid} className="file-line">
              <Paperclip aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate" title={f.file_name}>
                {f.file_name}
              </span>
              <span className="text-xs text-text-muted">{formatBytes(f.size_bytes)}</span>
              {r.download_available ? (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={fetching === f.file_uuid}
                  onClick={() => void download(f.file_uuid, f.file_name)}
                >
                  <Download aria-hidden="true" />
                  Download
                </Button>
              ) : (
                <span className="text-xs text-text-subtle">download window closed</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {r.response_files.length > 0 && r.download_available && r.download_expires_at && (
        <p className="mt-2 text-xs text-text-muted">
          Available until {formatDate(r.download_expires_at)}. Keep a copy.
        </p>
      )}
      <p className="mt-4 text-xs text-text-subtle">
        Still not satisfied? You can complain to the Data Protection Board of India. The
        link is in every notice you were given.
      </p>
    </>
  );
}

/** Until it is known to be from her, nothing runs: said above everything. */
export function Unconfirmed({ request: r }: { request: MyRequest }) {
  if (r.verification_status !== "pending") return null;
  return (
    <Alert tone="warning">
      <p className="text-sm">
        We have not yet confirmed this came from you. Check the contact we hold for a code,
        or the Privacy Office will be in touch.
      </p>
    </Alert>
  );
}

/* --------------------------------------------------------- what she asked */

export function Asked({ request: r }: { request: MyRequest }) {
  return (
    <>
      {r.consent_uuid && (
        <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <ShieldCheck className="size-4 text-accent-text" aria-hidden="true" />
          <span className="font-medium">About one consent only:</span>
          <Link
            href={`/my-consents?consent=${r.consent_uuid}`}
            className="text-accent-text hover:underline"
          >
            {[
              r.consent_project,
              r.consent_notice_code &&
                `${r.consent_notice_code} v${r.consent_notice_version ?? ""}`,
            ]
              .filter(Boolean)
              .join(" · ")}
            {r.consent_at && ` · given ${formatDate(r.consent_at)}`}
          </Link>
        </p>
      )}
      <p className="max-w-[80ch] text-sm whitespace-pre-wrap">{r.request_text}</p>
      {(r.attachments ?? []).length > 0 && (
        <ul className="file-list" aria-label="Documents you sent">
          {r.attachments.map((a) => (
            <li key={a.attachment_uuid} className="file-line">
              <Paperclip aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate" title={a.file_name}>
                {a.file_name}
              </span>
              <span className="text-xs text-text-muted">{formatBytes(a.size_bytes)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* ----------------------------------------------------- what it refers to */

/** Another request of hers that this one points at, or that points at this one: a
 *  grievance and what it disputes, a re-run and the grievance that ordered it. With
 *  the answer that one was given, so this reads on its own; one click opens it. */
export function Linked({ request: r, href }: { request: MyRequest; href: string }) {
  const answer = excerpt(answerOf(r));
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <div className="min-w-0 flex-1 basis-72">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <Mono>{r.reference}</Mono>
          <RequestTypeBadge type={r.request_type} />
          <RequestStatusBadge status={r.status} outcome={r.outcome} voice="self" />
          {r.responded_at && (
            <span className="text-xs text-text-muted">
              answered {formatDate(r.responded_at)}
            </span>
          )}
        </p>
        <p className="mt-2 max-w-[80ch] text-sm text-text-muted">
          {answer ? (
            <>
              <span className="font-medium text-text">
                {r.outcome ? `${OUTCOME_COPY[r.outcome].label}: ` : "The answer: "}
              </span>
              {answer}
            </>
          ) : (
            "No answer has been given."
          )}
        </p>
      </div>
      <Button asChild variant="secondary" size="sm">
        <Link href={href}>
          See {r.reference}
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------- disputing */

/** A dispute is a new request in her name (s.13), linked to this one. */
export function DisputeDialog({
  request: r,
  onClose,
}: {
  request: MyRequest;
  onClose: () => void;
}) {
  useReturnFocus();
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        title={`Dispute ${r.reference}`}
        description="A grievance under section 13. Say what was wrong with the handling - late, incomplete, sent the wrong way, or the outcome itself."
      >
        <DisputeForm request={r} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function DisputeForm({ request, onDone }: { request: MyRequest; onDone: () => void }) {
  const toast = useToast();
  const dispute = useDispute(request.request_uuid);
  const form = useApiForm<DisputeValues, DisputeFormValues>(disputeSchema, {
    text: "",
    about_dpo: false,
  });

  const submit = form.submit(async (values) => {
    const created = await dispute.mutateAsync(values);
    toast.success(
      `Grievance recorded as ${created.reference}`,
      "It is linked to the original request.",
    );
    onDone();
  });

  return (
    <form method="post" onSubmit={submit} noValidate>
      <FormError message={form.formError} />
      <div className="space-y-4">
        <Field label="What was wrong" required error={form.formState.errors.text?.message}>
          {(p) => <Textarea {...p} rows={5} {...form.register("text")} />}
        </Field>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4 rounded border-border-strong accent-[var(--accent)]"
            {...form.register("about_dpo")}
          />
          <span>
            This is about the Data Protection Officer&apos;s own decisions.
            <span className="block text-xs text-text-subtle">
              It will be reviewed by somebody independent of the DPO.
            </span>
          </span>
        </label>
      </div>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={dispute.isPending}>
          Raise the grievance
        </Button>
      </DialogFooter>
    </form>
  );
}
