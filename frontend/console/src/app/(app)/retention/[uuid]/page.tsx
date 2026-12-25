/**
 * One retention review (ADR 0047): who is in it, who was asked, what they
 * answered - and the officer's three moves on each answer: accept it, send it
 * back saying what is missing, or set an action aside as not needed. The
 * review closes once every action is accepted or set aside.
 *
 * People are shown by their numbers, never their names: what is decided here
 * is about the cohort, and the record of each consent is a click away.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  ArrowLeft,
  BadgeCheck,
  BellRing,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Database,
  Download,
  FolderKanban,
  Hourglass,
  ListTodo,
  Lock,
  RefreshCw,
  Target,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import {
  FactOf,
  Facts,
  Nothing,
  Quote,
  Row,
  Rows,
  Section,
} from "@/components/layout/record-body";
import { PageHeader } from "@/components/layout/app-shell";
import { RecordHeader } from "@/components/layout/record-header";
import { useConfirm } from "@/components/ui/confirm";
import { Th } from "@/components/data-display/column-head";
import {
  Alert,
  Badge,
  Button,
  Field,
  Skeleton,
  Table,
  Td,
  Textarea,
  Tr,
} from "@/components/ui/primitives";
import {
  ACTION_LABEL,
  KIND_LABEL,
  OUTCOME_LABEL,
  STATUS_LABEL,
  acceptAction,
  actionNotNeeded,
  actionTone,
  closeReview,
  downloadEvidence,
  downloadCertificate,
  getReview,
  retentionKeys,
  said,
  sendBackAction,
  type RetentionAction,
  type RetentionReviewDetail,
} from "@/features/retention/api";
import { formatDate, formatDateTime, saveBlob } from "@/lib/format";
import { useToast } from "@/providers";

const CHANNEL: Record<RetentionAction["channel"], string> = {
  console: "In the console",
  link: "By email link",
  automatic: "By the platform",
  none: "Nobody to ask",
};

function ActionRow({
  review,
  action,
}: {
  review: RetentionReviewDetail;
  action: RetentionAction;
}) {
  const toast = useToast();
  const client = useQueryClient();
  const confirm = useConfirm();
  const [back, setBack] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const done = () => void client.invalidateQueries({ queryKey: retentionKeys.all });
  const fail = (err: unknown) => setProblem(said(err, "Not done. Try again in a moment."));

  const accept = useMutation({
    mutationFn: () => acceptAction(review.review_uuid, action.action_uuid),
    onSuccess: () => {
      done();
      toast.success("Answer accepted");
    },
    onError: fail,
  });
  const sendBack = useMutation({
    mutationFn: (reason: string) =>
      sendBackAction(review.review_uuid, action.action_uuid, reason),
    onSuccess: () => {
      setBack(null);
      done();
      toast.success("Sent back", `${action.label} is told what is missing.`);
    },
    onError: fail,
  });
  const aside = useMutation({
    mutationFn: () => actionNotNeeded(review.review_uuid, action.action_uuid),
    onSuccess: () => {
      done();
      toast.success("Set aside");
    },
    onError: fail,
  });

  async function onAccept() {
    const invites =
      review.kind === "validity" && action.kind === "owner" && action.reconsent;
    if (
      invites &&
      !(await confirm.ask({
        title: "Accept, and invite them again?",
        consequence: `Each of the ${review.people} people in this review is sent the project's consent link. This cannot be taken back.`,
        confirmLabel: "Accept and invite",
      }))
    )
      return;
    accept.mutate();
  }

  const open = action.status === "open" || action.status === "sent_back";
  const answer = action.outcome
    ? `${
        review.kind === "validity"
          ? action.reconsent
            ? "Invite them to consent again"
            : "Do not invite them again"
          : OUTCOME_LABEL[action.outcome]
      }${action.keep_until ? `, until ${formatDate(action.keep_until)}` : ""}`
    : "Not yet";
  // Only what there is to say under the row.
  const more =
    action.reason ||
    action.evidence_hash ||
    action.sent_back_reason ||
    action.accepted_at ||
    back !== null ||
    problem;
  return (
    <Row
      icon={action.kind === "owner" ? UserRound : Database}
      title={action.label}
      line={`${action.kind === "owner" ? "Answers for the project" : "Holds the data"} · ${CHANNEL[action.channel]}${
        action.assignee_name ? ` · ${action.assignee_name}` : ""
      }`}
      facts={[
        { label: "Answer by", value: formatDate(action.due_at) },
        {
          label: "Answered",
          value: action.answered_at
            ? `${formatDateTime(action.answered_at)}${
                action.answered_by_name ? ` by ${action.answered_by_name}` : " by link"
              }`
            : "Not yet",
        },
        { label: "Answer", value: answer },
      ]}
      status={
        <Badge tone={actionTone(action.status, action.overdue)} dot>
          {action.overdue && open ? "Overdue" : ACTION_LABEL[action.status]}
        </Badge>
      }
      actions={
        review.status !== "closed" &&
        back === null && (
          <>
            {action.status === "answered" && (
              <>
                <Button size="sm" onClick={onAccept} disabled={accept.isPending}>
                  {accept.isPending ? "Accepting…" : "Accept"}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setBack("")}>
                  Send back
                </Button>
              </>
            )}
            {open && (
              <Button
                size="sm"
                variant="secondary"
                disabled={aside.isPending}
                onClick={async () => {
                  if (
                    await confirm.ask({
                      title: "Set this action aside?",
                      consequence: `${action.label} will not be asked again for this review.`,
                      confirmLabel: "Set aside",
                      tone: "danger",
                    })
                  )
                    aside.mutate();
                }}
              >
                Not needed
              </Button>
            )}
          </>
        )
      }
    >
      {(more || confirm.dialog) && (
        <>
          {action.reason && <Quote>{action.reason}</Quote>}
          {action.sent_back_reason && (
            <p className="mt-2">Sent back because: {action.sent_back_reason}</p>
          )}
          {action.evidence_hash && (
            <p className="mt-2">
              Proof:{" "}
              <button
                type="button"
                className="font-semibold text-accent-text hover:underline"
                title={`SHA-256 ${action.evidence_hash}`}
                onClick={async () => {
                  try {
                    const got = await downloadEvidence(
                      review.review_uuid,
                      action.action_uuid,
                    );
                    saveBlob(got.blob, got.filename);
                  } catch (err) {
                    setProblem(said(err, "The proof could not be downloaded."));
                  }
                }}
              >
                {action.evidence_name ?? "Download"}
              </button>
            </p>
          )}
          {action.accepted_at && (
            <p className="mt-2">
              Accepted {formatDateTime(action.accepted_at)}
              {action.accepted_by_name ? ` by ${action.accepted_by_name}` : ""}
            </p>
          )}
          {back !== null && (
            <form
              method="post"
              noValidate
              className="mt-3 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (back.trim()) sendBack.mutate(back.trim());
              }}
            >
              <Field label="What is missing" required>
                {(props) => (
                  <Textarea
                    {...props}
                    rows={3}
                    maxLength={2000}
                    value={back}
                    onChange={(e) => setBack(e.target.value)}
                  />
                )}
              </Field>
              <div className="flex gap-2">
                <Button type="submit" disabled={!back.trim() || sendBack.isPending}>
                  {sendBack.isPending ? "Sending…" : "Send it back"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setBack(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
          {problem && <Alert tone="danger">{problem}</Alert>}
          {confirm.dialog}
        </>
      )}
    </Row>
  );
}

function Close({ review }: { review: RetentionReviewDetail }) {
  const toast = useToast();
  const client = useQueryClient();
  const [note, setNote] = React.useState("");
  const [problem, setProblem] = React.useState<string | null>(null);
  const close = useMutation({
    mutationFn: () => closeReview(review.review_uuid, note.trim() || null),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: retentionKeys.all });
      toast.success("Review closed");
    },
    onError: (err) => setProblem(said(err, "Not closed. Try again in a moment.")),
  });
  const waiting = review.actions_list.filter(
    (a) => a.status !== "accepted" && a.status !== "not_needed",
  ).length;
  return (
    <Section icon={CheckCircle2} title="Close the review">
      <div className="space-y-3">
        {waiting > 0 || review.actions_list.length === 0 ? (
          <p className="text-sm text-text-muted">
            {review.actions_list.length === 0
              ? "Nobody has been asked yet."
              : `${waiting} action${waiting === 1 ? " is" : "s are"} not settled yet.`}
          </p>
        ) : (
          <>
            <Field label="Note (optional)">
              {(props) => (
                <Textarea
                  {...props}
                  rows={2}
                  maxLength={2000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              )}
            </Field>
            <Button onClick={() => close.mutate()} disabled={close.isPending}>
              {close.isPending ? "Closing…" : "Close the review"}
            </Button>
          </>
        )}
        {problem && <Alert tone="danger">{problem}</Alert>}
      </div>
    </Section>
  );
}

function Certificate({ review }: { review: RetentionReviewDetail }) {
  const toast = useToast();
  const [busy, setBusy] = React.useState<"pdf" | "csv" | null>(null);
  async function get(format: "pdf" | "csv") {
    setBusy(format);
    try {
      const got = await downloadCertificate(review.review_uuid, format);
      saveBlob(got.blob, got.filename);
    } catch (err) {
      toast.error("Not downloaded", said(err, "Try again in a moment."));
    } finally {
      setBusy(null);
    }
  }
  return (
    <Section icon={BadgeCheck} title="Certificate">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => get("pdf")} disabled={busy !== null}>
            <Download className="size-4" aria-hidden="true" />
            {busy === "pdf" ? "Making…" : "PDF"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => get("csv")}
            disabled={busy !== null}
          >
            <Download className="size-4" aria-hidden="true" />
            {busy === "csv" ? "Making…" : "CSV"}
          </Button>
        </div>
      </div>
    </Section>
  );
}

export default function RetentionReviewPage() {
  const { uuid } = useParams<{ uuid: string }>();
  const found = useQuery({
    queryKey: retentionKeys.review(uuid),
    queryFn: () => getReview(uuid),
  });
  const r = found.data;
  return (
    <>
      <PageHeader
        heading={!r}
        title={r ? r.reference : "Retention review"}
        breadcrumb={
          <Link
            href="/retention"
            className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Retention
          </Link>
        }
      />
      {found.isLoading ? (
        <Skeleton className="h-96" />
      ) : found.error || !r ? (
        <Alert tone="danger">{said(found.error, "The review could not be loaded.")}</Alert>
      ) : (
        <>
          <RecordHeader
            icon={Hourglass}
            title={r.reference}
            meta={
              <>
                <span className="text-2xs font-semibold text-accent-text">
                  Retention review
                </span>
                <Badge tone={r.status === "closed" ? "success" : "accent"} dot>
                  {STATUS_LABEL[r.status]}
                </Badge>
                <span>{KIND_LABEL[r.kind]}</span>
              </>
            }
            lead={{
              label: r.people_list.length === 1 ? "Person" : "People",
              value: r.people_list.length,
            }}
            facts={[
              {
                label: r.is_activity ? "HR activity" : "Project",
                value: r.project_name,
                icon: FolderKanban,
              },
              { label: "Purpose", value: r.purpose_name, icon: Target },
              {
                label: "Falls due",
                value: r.first_due_at ? formatDate(r.first_due_at) : "No date",
                icon: CalendarClock,
              },
              {
                label: "Answers open",
                value: `${r.actions_open} of ${r.actions}`,
                icon: ListTodo,
              },
            ]}
          />
          <div className="rb-body">
            <Section icon={ListTodo} title="Who is asked" open>
              {r.actions_list.length === 0 ? (
                <Nothing icon={ListTodo}>
                  {r.kind === "validity" && r.project_status !== "approved"
                    ? "The project is not active, so nobody is asked to invite these people again."
                    : "The people responsible are asked when the review falls due."}
                </Nothing>
              ) : (
                <Rows facts={3}>
                  {r.actions_list.map((a) => (
                    <ActionRow key={a.action_uuid} review={r} action={a} />
                  ))}
                </Rows>
              )}
            </Section>

            <div className="rb-two">
              {/* The purpose, the project and the date are in the head's card. */}
              <Section icon={Hourglass} title="The review">
                <Facts>
                  <FactOf icon={Target} label="Purpose code">
                    {r.purpose_code}
                  </FactOf>
                  <FactOf icon={BellRing} label="People told before erasure">
                    {r.notify_before_erasure ? "Yes" : "No"}
                  </FactOf>
                  {r.last_due_at && r.last_due_at !== r.first_due_at && (
                    <FactOf icon={CalendarClock} label="Last falls due">
                      {formatDate(r.last_due_at)}
                    </FactOf>
                  )}
                  {r.validity_days != null && (
                    <FactOf icon={CalendarDays} label="Consent lasts">
                      {r.validity_days} days
                    </FactOf>
                  )}
                  {r.retention_days != null && (
                    <FactOf icon={Archive} label="Kept after it ends">
                      {r.retention_days} days
                    </FactOf>
                  )}
                  {r.held > 0 && (
                    <FactOf icon={Lock} label="On legal hold">
                      {r.held}
                    </FactOf>
                  )}
                  {r.renewed > 0 && (
                    <FactOf icon={RefreshCw} label="Consented again">
                      {r.renewed}
                    </FactOf>
                  )}
                  {r.closed_at && (
                    <FactOf icon={CheckCircle2} label="Closed" wide>
                      {formatDateTime(r.closed_at)}
                      {r.closed_by_name ? ` by ${r.closed_by_name}` : ""}
                      {r.close_note ? `. ${r.close_note}` : ""}
                    </FactOf>
                  )}
                </Facts>
              </Section>
              {r.status !== "closed" ? <Close review={r} /> : <Certificate review={r} />}
            </div>

            <Section icon={Users} title="People" open>
              <Table>
                <thead>
                  <tr>
                    <Th>Person</Th>
                    <Th>Consent</Th>
                    <Th>Ended by</Th>
                    <Th>Due</Th>
                    <Th>State</Th>
                  </tr>
                </thead>
                <tbody>
                  {r.people_list.map((p) => (
                    <Tr key={`${p.consent_uuid}`}>
                      <Td className="font-mono text-xs">P-{p.person_no}</Td>
                      <Td>
                        <Link
                          href={`/consents/${p.consent_uuid}`}
                          className="font-mono text-xs text-accent-text hover:underline"
                        >
                          C-{p.consent_no}
                        </Link>
                      </Td>
                      <Td>{p.ended_by === "withdrawal" ? "Withdrawal" : "Validity"}</Td>
                      <Td>{formatDate(p.due_at)}</Td>
                      <Td>
                        {p.state === "held" ? (
                          <Badge tone="warning">Legal hold</Badge>
                        ) : p.state === "renewed" ? (
                          <Badge tone="success">Consented again</Badge>
                        ) : (
                          <Badge>In the review</Badge>
                        )}
                        {p.notified_at && (
                          <span className="block text-xs text-text-muted">
                            Told {formatDate(p.notified_at)}
                          </span>
                        )}
                        {p.invited_at && (
                          <span className="block text-xs text-text-muted">
                            Invited {formatDate(p.invited_at)}
                          </span>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Section>
          </div>
        </>
      )}
    </>
  );
}
