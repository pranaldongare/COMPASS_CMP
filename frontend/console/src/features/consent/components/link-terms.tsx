/**
 * A consent link's expiry and use limit, changed in place (0077, 2026-11-30).
 *
 * The URL stays the same: the poster, the message already sent, keep
 * working. A link that has run out is renewed this way. A revoked link never
 * comes back - revoking is for a link that must stop. The limit cannot fall
 * below the uses already made. Every change needs a reason and is kept, with
 * the terms before and after.
 */
"use client";

import { useQuery } from "@tanstack/react-query";
import * as React from "react";

import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Alert, Button, Field, Input, Textarea } from "@/components/ui/primitives";
import { listLinkChanges } from "@/features/consent/api";
import { useChangeLinkTerms } from "@/features/consent/mutations";
import { formatDateTime } from "@/lib/format";
import { useToast } from "@/providers";
import type { ConsentLink } from "@/types";

/** A `datetime-local` value for a moment, in the browser's own time. */
export function localInput(iso: string | Date): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function said(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "userMessage" in err
    ? (err as { userMessage: () => string }).userMessage()
    : fallback;
}

export function LinkTermsDialog({
  link,
  onClose,
}: {
  link: ConsentLink | null;
  onClose: () => void;
}) {
  if (!link) return null;
  return <LinkTermsBody key={link.link_uuid} link={link} onClose={onClose} />;
}

function LinkTermsBody({ link, onClose }: { link: ConsentLink; onClose: () => void }) {
  const toast = useToast();
  const change = useChangeLinkTerms();
  const renewing = link.status === "expired";
  const [expires, setExpires] = React.useState(renewing ? "" : localInput(link.expires_at));
  const [limit, setLimit] = React.useState(
    link.max_uses === null ? "" : String(link.max_uses),
  );
  const [reason, setReason] = React.useState("");
  const [problem, setProblem] = React.useState<string | null>(null);
  const history = useQuery({
    queryKey: ["link-changes", link.link_uuid],
    queryFn: () => listLinkChanges(link.link_uuid),
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setProblem(null);
    if (!expires) return setProblem("Choose when the link should stop working.");
    if (new Date(expires).getTime() <= Date.now())
      return setProblem("Choose a date and time in the future.");
    const uses = limit.trim() === "" ? null : Number(limit);
    if (uses !== null && (!Number.isInteger(uses) || uses < 1))
      return setProblem("The use limit is a whole number, or empty for no limit.");
    if (uses !== null && uses < link.use_count)
      return setProblem(
        `The link has been used ${link.use_count} times: the limit cannot be lower.`,
      );
    if (!reason.trim()) return setProblem("Say why the link's terms change.");
    try {
      await change.mutateAsync({
        uuid: link.link_uuid,
        body: {
          expires_at: new Date(expires).toISOString(),
          max_uses: uses,
          reason: reason.trim(),
        },
      });
      toast.success(
        renewing ? "Link renewed" : "Link updated",
        "The same URL keeps working until the new date.",
      );
      onClose();
    } catch (err) {
      setProblem(said(err, "Not changed. Try again in a moment."));
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={
          renewing
            ? `Renew the link for ${link.site_label}`
            : `Change the link for ${link.site_label}`
        }
        description="The URL stays the same: whoever already has it can keep using it."
      >
        <form method="post" noValidate onSubmit={submit} className="space-y-4">
          {renewing && (
            <Alert tone="info" title="This link has run out">
              It ran out on {formatDateTime(link.expires_at)}. Renewing it brings the same
              URL back, until the date you choose.
            </Alert>
          )}
          <Field
            label="Works until"
            hint="Later or sooner than now. There is no default and no maximum."
            required
          >
            {(p) => (
              <Input
                {...p}
                type="datetime-local"
                min={localInput(new Date())}
                value={expires}
                onChange={(e) => setExpires(e.target.value)}
              />
            )}
          </Field>
          <Field
            label="Maximum uses"
            hint={`Empty for no limit. Used ${link.use_count} time(s) so far.`}
          >
            {(p) => (
              <Input
                {...p}
                type="number"
                inputMode="numeric"
                min={Math.max(1, link.use_count)}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
              />
            )}
          </Field>
          <Field
            label="Reason"
            hint="Kept with the change, and shown to whoever reads the link's history."
            required
          >
            {(p) => (
              <Textarea
                {...p}
                rows={2}
                maxLength={2000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
          </Field>
          {problem && <Alert tone="danger">{problem}</Alert>}
          {history.data && history.data.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-text-muted">
                Earlier changes ({history.data.length})
              </summary>
              <ul className="mt-2 space-y-2">
                {history.data.map((c) => (
                  <li key={c.change_uuid} className="rounded-md border border-border p-2">
                    <p className="text-xs text-text-muted">
                      {formatDateTime(c.changed_at)}
                      {c.changed_by_name ? ` · ${c.changed_by_name}` : ""}
                      {c.renewed ? " · renewed" : ""}
                    </p>
                    <p>
                      Until {formatDateTime(c.expires_before)} →{" "}
                      {formatDateTime(c.expires_after)}
                      {c.max_uses_before !== c.max_uses_after &&
                        ` · limit ${c.max_uses_before ?? "none"} → ${c.max_uses_after ?? "none"}`}
                    </p>
                    <p className="text-text-muted">{c.reason}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={change.isPending}>
              {renewing ? "Renew the link" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
