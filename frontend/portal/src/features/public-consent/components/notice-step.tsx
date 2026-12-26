/**
 * Step three: read the notice and choose.
 *
 * The screen the whole system is built around, and the one where the statutory
 * requirements are the design:
 *
 * - **Nothing is pre-ticked.** s.6(1) requires an affirmative action, and a
 *   pre-ticked box is not one.
 * - **Accept and Decline are equally prominent.** Making refusal harder to find
 *   than agreement is precisely the dark pattern the Act is aimed at.
 * - **`served_at` is not sent back.** The server recorded the serving itself
 *   when it rendered the notice, and that record evidences s.5(1) — that the
 *   notice was given before consent was asked for.
 * - **Every purpose is submitted, including the refused ones.** An absent key
 *   would be indistinguishable from a purpose never shown, and "she refused
 *   this" and "she was never asked" are different facts.
 */
"use client";

import {
  Check,
  FileText,
  Landmark,
  ListChecks,
  Mail,
  Scale,
  Share2,
  Undo2,
  X,
} from "lucide-react";
import * as React from "react";

import { ChosenHead } from "@/components/data-display/pick-list";
import { Alert, Button, Mono } from "@/components/ui/primitives";
import { recordConsent } from "@/features/public-consent/api";
import { ApiError } from "@/lib/errors";
import { shortHash } from "@/lib/format";
import type { LanguageCode, ServedNotice } from "@/types";

import { LanguageSelect } from "@/features/public-consent/components/language-select";
import { langTag } from "@/features/public-consent/components/languages";
import { NoticeText } from "@/features/public-consent/components/notice-text";
import { PurposeChoice } from "@/features/public-consent/components/purpose-choice";
import { writtenLength } from "@/lib/rich-text";

export function NoticeStep({
  token,
  notice,
  languages,
  language,
  onLanguageChange,
  onDone,
  onError,
  onAgeRequired,
}: {
  token: string;
  notice: ServedNotice;
  languages: LanguageCode[];
  language: LanguageCode;
  onLanguageChange: (code: LanguageCode) => void;
  onDone: (uuid: string, declined: boolean) => void;
  onError: (message: string | null) => void;
  /** The server wants the over-18 confirmation before it records anything. */
  onAgeRequired?: () => void;
}) {
  // Nothing pre-ticked: consent must be an affirmative action.
  const [grants, setGrants] = React.useState<Record<string, boolean>>({});
  const [busy, setBusy] = React.useState(false);

  const purposes = notice.purposes;
  const mandatory = purposes.filter((p) => p.is_mandatory);
  const allAnswered = purposes.every((p) => p.purpose_uuid in grants);

  async function submit(decision: "accept" | "decline") {
    setBusy(true);
    onError(null);

    // Declining answers every purpose with a No. Every purpose must carry an
    // explicit answer - silence is not consent, and the API rejects a partial
    // set rather than assuming.
    const payload =
      decision === "decline"
        ? Object.fromEntries(purposes.map((p) => [p.purpose_uuid, false]))
        : Object.fromEntries(
            purposes.map((p) => [p.purpose_uuid, grants[p.purpose_uuid] ?? false]),
          );

    try {
      const result = await recordConsent(token, {
        language_code: notice.language_code,
        grants: payload,
        action_type: "checkbox_click",
      });
      onDone(result.consent_uuid, decision === "decline");
    } catch (err) {
      if (err instanceof ApiError && err.code === "age_required" && onAgeRequired) {
        onAgeRequired();
        return;
      }
      onError(
        err instanceof ApiError ? err.userMessage() : "Your choices could not be recorded.",
      );
    } finally {
      setBusy(false);
    }
  }

  // Side by side on a desk, the short one stays in view while the other is read.
  const few = purposes.length === 1;
  const short = writtenLength(notice.rendered_text) < 1400;

  const facts = [
    { icon: Mail, label: "Data Protection Officer", value: notice.notice.dpo_contact },
    ...(notice.notice.recipients_text
      ? [
          {
            icon: Share2,
            label: "Who else sees your data",
            value: notice.notice.recipients_text,
          },
        ]
      : []),
  ];

  const ways = [
    { icon: Scale, label: "Exercise your rights", href: notice.notice.exercise_rights_url },
    { icon: Undo2, label: "Withdraw consent", href: notice.notice.withdraw_url },
    {
      icon: Landmark,
      label: "Complain to the Data Protection Board",
      href: notice.notice.board_complaint_url,
    },
  ];

  return (
    <div className="notice-grid">
      <section className="chosen chart-in" data-short={short || undefined}>
        <ChosenHead
          icon={FileText}
          title="The notice"
          note={
            <>
              Version {notice.notice.version} · content hash{" "}
              <Mono className="whitespace-nowrap">{shortHash(notice.content_hash)}</Mono>
            </>
          }
          actions={
            languages.length > 1 && (
              <LanguageSelect
                id="lang"
                label="Read this in"
                languages={languages}
                value={language}
                onChange={onLanguageChange}
              />
            )
          }
        />
        <div className="chosen-body">
          <NoticeText text={notice.rendered_text} lang={langTag(notice.language_code)} />

          <dl className="notice-facts">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="told text-sm">
                <span aria-hidden="true" className="fact-disc">
                  <Icon />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs text-text-muted">{label}</dt>
                  <dd className="font-medium break-words">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
        <ul className="notice-links notice-foot">
          {ways.map(({ icon: Icon, label, href }) => (
            <li key={label}>
              <a href={href}>
                <Icon aria-hidden="true" />
                {label}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="chosen chart-in" data-short={few || undefined}>
        <ChosenHead
          icon={ListChecks}
          title="What are you agreeing to?"
          note="Yes or no. You can change your mind at any time."
        />
        <div className="chosen-body">
          <div className="notice-purposes">
            {purposes.map((purpose) => (
              <PurposeChoice
                key={purpose.purpose_uuid}
                purpose={purpose}
                value={grants[purpose.purpose_uuid]}
                onChange={(value) =>
                  setGrants((current) => ({ ...current, [purpose.purpose_uuid]: value }))
                }
              />
            ))}
          </div>

          {mandatory.length > 0 && (
            <Alert tone="warning" className="mt-3">
              {mandatory.length === 1 ? "One purpose" : `${mandatory.length} purposes`} on
              this notice cannot be refused. If you are not willing to agree to
              {mandatory.length === 1 ? " it" : " them"}, decline the whole notice below.
            </Alert>
          )}
        </div>
        {/* Accept and decline are given equal weight on purpose. */}
        <div className="notice-foot">
          <div className="notice-do">
            <Button
              variant="primary"
              loading={busy}
              disabled={!allAnswered}
              onClick={() => void submit("accept")}
            >
              <Check className="size-4" />
              Record my choices
            </Button>
            <Button
              variant="secondary"
              loading={busy}
              onClick={() => void submit("decline")}
            >
              <X className="size-4" />
              Decline everything
            </Button>
          </div>

          {!allAnswered && (
            <p className="mt-2 text-center text-xs text-text-subtle">
              Answer every purpose above, or decline the whole notice.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
