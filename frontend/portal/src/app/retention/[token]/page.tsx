/**
 * The link a processor outside the organisation receives for a retention
 * review (ADR 0047).
 *
 * Consents of people whose data the processor holds have ended, and the time
 * the data may be kept has passed. The processor says here what it did:
 * erased it, anonymised it (with the reason), kept it (with the reason and a
 * date), or holds none. The link alone shows which review it is and where a
 * code will go; the code goes to the address the link was sent to and opens
 * the review here for an hour. Every failure of the link is the same "not
 * valid" screen, as for every link on the portal. No person is named.
 */
"use client";

import {
  CalendarDays,
  FolderKanban,
  Hourglass,
  KeyRound,
  LogOut,
  Target,
  Unlink,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import { ChosenHead, FactGrid } from "@/components/data-display/pick-list";
import { CodePanel, PublicMessage, PublicPage } from "@/components/layout/public-page";
import { Alert, Button, Skeleton } from "@/components/ui/primitives";
import { AnswerForm } from "@/features/retention/answer-form";
import {
  answerRetention,
  getRetentionAction,
  getRetentionLink,
  sendRetentionCode,
  signOutRetention,
  uploadRetentionEvidence,
  verifyRetentionCode,
  type RetentionLink,
  type RetentionLinkAction,
} from "@/features/retention/link-api";
import type { RetentionAnswer } from "@/features/retention/types";
import { ApiError } from "@/lib/errors";
import { formatDate } from "@/lib/format";

type Phase = "loading" | "invalid" | "code" | "open";

const DONE: Record<string, string> = {
  erased: "erased",
  anonymised: "anonymised",
  kept: "kept",
  not_held: "not held",
  reviewed: "reviewed",
};

export default function RetentionLinkPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const [phase, setPhase] = React.useState<Phase>("loading");
  const [link, setLink] = React.useState<RetentionLink | null>(null);
  const [detail, setDetail] = React.useState<RetentionLinkAction | null>(null);

  const openAction = React.useCallback(async () => {
    try {
      setDetail(await getRetentionAction(token));
      setPhase("open");
    } catch (err) {
      setPhase(err instanceof ApiError && err.status === 401 ? "code" : "invalid");
    }
  }, [token]);

  React.useEffect(() => {
    if (!token) return;
    getRetentionLink(token)
      .then(async (found) => {
        setLink(found);
        if (found.signed_in) await openAction();
        else setPhase("code");
      })
      .catch(() => setPhase("invalid"));
  }, [token, openAction]);

  return (
    <PublicPage
      icon={Hourglass}
      title={link ? `Retention review for ${link.holder_label}` : "A retention review"}
      lede="The time some personal data you hold for us may be kept has passed. The Privacy Office asks what you did with it."
    >
      {phase === "loading" && <Skeleton className="h-64" />}

      {phase === "invalid" && (
        <PublicMessage icon={Unlink} title="This link is not valid">
          <p>
            It may have been replaced, or never existed. Ask the Privacy Office for a new
            link.
          </p>
        </PublicMessage>
      )}

      {phase === "code" && link && (
        <CodeStep token={token} link={link} onOpened={openAction} />
      )}

      {phase === "open" && detail && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                await signOutRetention(token).catch(() => undefined);
                setDetail(null);
                setPhase("code");
              }}
            >
              <LogOut className="size-4" aria-hidden="true" />
              Close the review on this device
            </Button>
          </div>
          <Opened token={token} detail={detail} onChange={setDetail} />
        </div>
      )}
    </PublicPage>
  );
}

function Opened({
  token,
  detail,
  onChange,
}: {
  token: string;
  detail: RetentionLinkAction;
  onChange: (d: RetentionLinkAction) => void;
}) {
  const [pending, setPending] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const { action, review } = detail;
  const open = action.status === "open" || action.status === "sent_back";

  async function answer(body: RetentionAnswer, proof: File | null) {
    setPending(true);
    setProblem(null);
    try {
      if (proof) await uploadRetentionEvidence(token, proof);
      onChange(await answerRetention(token, body));
    } catch (err) {
      setProblem(
        err instanceof ApiError ? err.userMessage() : "Not sent. Try again in a moment.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="chosen chart-in">
      <ChosenHead
        icon={Hourglass}
        title={
          <>
            Review <span className="whitespace-nowrap">{review.reference}</span>
          </>
        }
        note={`Answer by ${formatDate(action.due_at)}`}
      />
      <div className="chosen-body fact-pairs space-y-5 text-sm">
        <FactGrid
          facts={[
            {
              icon: FolderKanban,
              label: review.is_activity ? "Activity" : "Project",
              value: review.project_name,
            },
            { icon: Target, label: "Purpose", value: review.purpose_name },
            { icon: Users, label: "People", value: review.people },
            {
              icon: CalendarDays,
              label: "Data due to go",
              value: `${formatDate(review.first_due_at)}${
                review.last_due_at && review.last_due_at !== review.first_due_at
                  ? ` – ${formatDate(review.last_due_at)}`
                  : ""
              }`,
            },
          ]}
        />
        <p className="text-text-muted">
          Which people are in the review is in the export you received for this project, by
          their consent IDs. Answer for all of the data you hold for them under this
          purpose.
        </p>
        {action.status === "sent_back" && action.sent_back_reason && (
          <Alert tone="warning" title="Your earlier answer was sent back">
            {action.sent_back_reason}
          </Alert>
        )}
        {open ? (
          <AnswerForm
            kind={review.kind}
            pending={pending}
            problem={problem}
            onAnswer={answer}
          />
        ) : (
          <Alert tone="success" title="Thank you">
            {action.outcome
              ? `You answered: ${DONE[action.outcome] ?? action.outcome}. `
              : "Your answer is with the Privacy Office. "}
            {action.status === "answered"
              ? "The Privacy Office will accept it, or tell you what is missing."
              : "Nothing more is needed."}
          </Alert>
        )}
      </div>
    </section>
  );
}

function CodeStep({
  token,
  link,
  onOpened,
}: {
  token: string;
  link: RetentionLink;
  onOpened: () => Promise<void>;
}) {
  const [sent, setSent] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function send() {
    setPending(true);
    setError(null);
    try {
      const result = await sendRetentionCode(token);
      setSent(result.message ?? "A code is on its way.");
    } catch (err) {
      setError(err instanceof ApiError ? err.userMessage() : "Could not send a code.");
    } finally {
      setPending(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return;
    setPending(true);
    setError(null);
    try {
      await verifyRetentionCode(token, code);
      await onOpened();
    } catch (err) {
      setError(err instanceof ApiError ? err.userMessage() : "That code did not work.");
    } finally {
      setPending(false);
    }
  }

  return (
    <CodePanel
      icon={KeyRound}
      title={
        <>
          Review <span className="whitespace-nowrap">{link.reference}</span>
        </>
      }
      note={`Answer by ${formatDate(link.due_at)}`}
      sent={sent}
      error={error}
      code={code}
      onCode={setCode}
      onSend={send}
      onOpen={verify}
      open="Open the review"
      sending={pending && !sent}
      opening={pending && Boolean(sent)}
      foot={
        <Link href="/help#retention-link" className="underline underline-offset-2">
          How answering a retention review works
        </Link>
      }
    >
      The review opens once you prove you read the address it was sent to. We send a
      six-digit code to{" "}
      <span className="font-semibold">{link.code_goes_to ?? "that address"}</span>; it opens
      the review on this device for an hour.
    </CodePanel>
  );
}
