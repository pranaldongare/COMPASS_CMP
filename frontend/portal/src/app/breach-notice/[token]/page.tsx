/**
 * A breach notice by its link, for somebody with no account (2026-11-20).
 *
 * A person a personal data breach may affect, and who has no account here, is
 * sent a text with a link to this page rather than the whole notice: a notice
 * can run to thousands of characters, and a text cannot. The link alone shows
 * the breach's reference and, masked, the mobile a code will go to. The code,
 * sent by text to the number on the breach's list - never one typed here -
 * opens the notice, so the link has to be read on that phone.
 *
 * Every failure of the link - wrong, cut short, for a notice since replaced -
 * is the same "not valid" screen, as for every link here. Nothing is kept:
 * the notice and the code are in this page's memory only, and are gone when
 * it closes or the person closes the notice.
 */
"use client";

import {
  CircleHelp,
  KeyRound,
  ListChecks,
  type LucideIcon,
  ShieldAlert,
  Unlink,
  UserRound,
  Wrench,
  X,
} from "lucide-react";
import { useParams } from "next/navigation";
import * as React from "react";

import { ChosenHead } from "@/components/data-display/pick-list";
import { CodePanel, PublicMessage, PublicPage } from "@/components/layout/public-page";
import { Button, Skeleton } from "@/components/ui/primitives";
import {
  NOTICE_SECTIONS,
  getNoticeLink,
  isNoticeToken,
  openNotice,
  sendNoticeCode,
  stillSealed,
  type BreachNoticeByLink,
  type BreachNoticeLink,
} from "@/features/breach-notices";
import { ApiError } from "@/lib/errors";
import { formatDate } from "@/lib/format";

/** Beside the notice's sections, in the Rule's order. */
const SECTION_ICONS: LucideIcon[] = [
  ShieldAlert,
  UserRound,
  Wrench,
  ListChecks,
  CircleHelp,
];

type Phase = "loading" | "invalid" | "code" | "open";

export default function BreachNoticeLinkPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const valid = isNoticeToken(token);
  const [phase, setPhase] = React.useState<Phase>("loading");
  const [link, setLink] = React.useState<BreachNoticeLink | null>(null);
  const [notice, setNotice] = React.useState<BreachNoticeByLink | null>(null);

  React.useEffect(() => {
    // A link of the wrong shape is not asked about: it is not valid.
    if (!valid) return;
    getNoticeLink(token)
      .then((found) => {
        setLink(found);
        setPhase("code");
      })
      .catch(() => setPhase("invalid"));
  }, [token, valid]);

  const shown: Phase = valid ? phase : "invalid";

  return (
    <PublicPage
      icon={ShieldAlert}
      title="A personal data breach notice"
      lede="A personal data breach may affect your personal data. This notice says what happened, what it may mean for you, what we are doing about it, what you can do, and whom to ask."
    >
      {shown === "loading" && <Skeleton className="h-48" />}

      {shown === "invalid" && (
        <PublicMessage icon={Unlink} title="This link is not valid">
          <p>
            It may have been cut short when it was copied, or replaced by a newer one. Check
            the text we sent you, or contact the Privacy Office.
          </p>
        </PublicMessage>
      )}

      {shown === "code" && link && (
        <CodeStep
          token={token}
          link={link}
          onOpened={(opened) => {
            setNotice(opened);
            setPhase("open");
          }}
          onInvalid={() => setPhase("invalid")}
        />
      )}

      {shown === "open" && notice && (
        <NoticeView
          notice={notice}
          onClose={() => {
            setNotice(null);
            setPhase("code");
          }}
        />
      )}
    </PublicPage>
  );
}

function CodeStep({
  token,
  link,
  onOpened,
  onInvalid,
}: {
  token: string;
  link: BreachNoticeLink;
  onOpened: (notice: BreachNoticeByLink) => void;
  onInvalid: () => void;
}) {
  const [sent, setSent] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [pending, setPending] = React.useState<"send" | "open" | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function send() {
    setPending("send");
    setError(null);
    try {
      const result = await sendNoticeCode(token);
      setSent(result.message ?? "A code is on its way.");
      setCode("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return onInvalid();
      setError(err instanceof ApiError ? err.userMessage() : "We could not send a code.");
    } finally {
      setPending(null);
    }
  }

  async function open(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return;
    setPending("open");
    setError(null);
    try {
      const opened = await openNotice(token, code);
      if (stillSealed(opened)) {
        setError(
          "The notice could not be shown just now. Try again in a few minutes, or contact the Privacy Office.",
        );
        return;
      }
      onOpened(opened);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return onInvalid();
      setError(err instanceof ApiError ? err.userMessage() : "That code did not work.");
    } finally {
      setPending(null);
    }
  }

  return (
    <CodePanel
      icon={KeyRound}
      title={
        <>
          Breach <span className="whitespace-nowrap">{link.reference}</span>
        </>
      }
      sent={
        sent && (
          <>
            {sent} It expires in ten minutes, or after five wrong tries; then send a new
            one.
          </>
        )
      }
      error={error}
      code={code}
      onCode={setCode}
      onSend={send}
      onOpen={open}
      open="Open the notice"
      sending={pending === "send"}
      opening={pending === "open"}
    >
      The notice is shown once you enter a code we send by text. We will send a six-digit
      code to <span className="font-semibold">{link.code_goes_to}</span>, the mobile we sent
      this link to.
    </CodePanel>
  );
}

function NoticeView({
  notice,
  onClose,
}: {
  notice: BreachNoticeByLink;
  onClose: () => void;
}) {
  return (
    <div className="space-y-4">
      <section className="chosen chart-in">
        <ChosenHead
          icon={ShieldAlert}
          title={
            <>
              Breach <span className="whitespace-nowrap">{notice.reference}</span>
              {notice.version > 1 && ` - update ${notice.version - 1}`}
            </>
          }
          note={notice.approved_at && `Issued ${formatDate(notice.approved_at)}`}
        />
        <div className="chosen-body grid gap-5">
          {NOTICE_SECTIONS.map((s, i) => {
            const Icon = SECTION_ICONS[i] ?? CircleHelp;
            return (
              <section key={s.key} aria-labelledby={`notice-${s.key}`} className="told">
                <span aria-hidden="true" className="fact-disc">
                  <Icon />
                </span>
                <div className="min-w-0">
                  {/* Under the card's title, which is the page's second level. */}
                  <h3 id={`notice-${s.key}`}>{s.heading}</h3>
                  <p className="mt-1 max-w-prose text-sm leading-relaxed whitespace-pre-wrap">
                    {notice[s.key]}
                  </p>
                </div>
              </section>
            );
          })}
        </div>
      </section>
      <p className="text-xs text-text-subtle">
        Nothing is saved on this device. To read the notice again, open the link in our text
        and ask for a new code.
      </p>
      <Button variant="secondary" size="sm" onClick={onClose}>
        <X className="size-4" aria-hidden="true" />
        Close the notice
      </Button>
    </div>
  );
}
