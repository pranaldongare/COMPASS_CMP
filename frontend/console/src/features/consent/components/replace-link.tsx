/**
 * Replacing a consent link.
 *
 * The links list already had a "New link" button, and it did something subtly
 * wrong: it minted a *second* link for the site and left the first one live. A
 * site then had two working URLs, one of which nobody was tracking — which is
 * exactly the situation the register exists to prevent.
 *
 * Replacing does both halves in one transaction: the old link is revoked, a new
 * one is issued with the same expiry and use limit, and the old row stays in the
 * register with its use count so the trail still says when it stopped working.
 *
 * This is also the answer to "the link is not visible anywhere". It cannot be —
 * the database holds a keyed digest, so the URL is unrecoverable by design — and
 * the honest operation is a fresh link rather than a weaker store.
 */
"use client";

import { AlertTriangle, Check, Copy, RefreshCw } from "lucide-react";
import * as React from "react";

import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Alert, Button, Field, Input, Mono } from "@/components/ui/primitives";
import { localInput } from "@/features/consent/components/link-terms";
import { consentLinkUrl } from "@/features/consent/link-url";
import { useRemintLink } from "@/features/consent/mutations";
import type { RemintedLink } from "@/features/consent/api";
import { formatDateTime } from "@/lib/format";
import { useToast } from "@/providers";
import type { ConsentLink } from "@/types";
import { copyText } from "@/lib/browser";

/**
 * Typed to `ConsentLink` rather than `LinkListRow` because that is all it uses.
 * The narrower type was what kept this dialog on the Links page: the project
 * page has the same links in the shape the API returns them, and had no way to
 * hand one over.
 */
export function ReplaceLinkDialog({
  link,
  onClose,
}: {
  link: ConsentLink | null;
  onClose: () => void;
}) {
  if (!link) return null;
  // Keyed so opening a different link starts from its own state rather than
  // inheriting the previous one's minted URL — which would be a working
  // credential shown against the wrong site.
  return <ReplaceLinkBody key={link.link_uuid} link={link} onClose={onClose} />;
}

function ReplaceLinkBody({ link, onClose }: { link: ConsentLink; onClose: () => void }) {
  const toast = useToast();
  const remint = useRemintLink();
  const [minted, setMinted] = React.useState<RemintedLink | null>(null);
  // New terms for the replacement, or the old link's (2026-11-30).
  const [newTerms, setNewTerms] = React.useState(false);
  const [expires, setExpires] = React.useState(localInput(link.expires_at));
  const [limit, setLimit] = React.useState(
    link.max_uses === null ? "" : String(link.max_uses),
  );
  const [problem, setProblem] = React.useState<string | null>(null);

  async function replace() {
    setProblem(null);
    let terms: { expires_at: string; max_uses: number | null } | null = null;
    if (newTerms) {
      if (!expires || new Date(expires).getTime() <= Date.now()) {
        setProblem("Choose a date and time in the future.");
        return;
      }
      const uses = limit.trim() === "" ? null : Number(limit);
      if (uses !== null && (!Number.isInteger(uses) || uses < 1)) {
        setProblem("The use limit is a whole number, or empty for no limit.");
        return;
      }
      terms = { expires_at: new Date(expires).toISOString(), max_uses: uses };
    }
    try {
      setMinted(
        await remint.mutateAsync(terms ? { uuid: link.link_uuid, terms } : link.link_uuid),
      );
    } catch {
      toast.error("Could not replace this link", "The existing link is unchanged.");
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={minted ? "Copy this now" : `Replace the link for ${link.site_label}?`}
        description={
          minted
            ? undefined
            : "The old link stops working immediately. The new URL is shown once."
        }
      >
        {minted ? (
          <MintedPanel link={minted} onDone={onClose} />
        ) : (
          <div>
            <Alert tone="warning" title="This revokes the current link">
              <p className="leading-relaxed">
                Anyone holding the old URL — a field agent, a printed QR code, a message
                thread — will find it stops resolving. It stays in the register as revoked,
                with its {link.use_count} use(s), so the consents gathered through it still
                point at it.
              </p>
            </Alert>

            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-text-subtle">Site</dt>
              <dd>{link.site_label}</dd>
              <dt className="text-text-subtle">Expires</dt>
              <dd>{formatDateTime(link.expires_at)}</dd>
              <dt className="text-text-subtle">Uses</dt>
              <dd className="tabular">
                {link.use_count}
                {link.max_uses !== null && ` of ${link.max_uses}`}
              </dd>
            </dl>

            <label className="mt-4 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-[var(--accent)]"
                checked={newTerms}
                onChange={(e) => setNewTerms(e.target.checked)}
              />
              Give the new link its own expiry and use limit
            </label>
            {newTerms ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="Works until" required>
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
                <Field label="Maximum uses" hint="Empty for no limit.">
                  {(p) => (
                    <Input
                      {...p}
                      type="number"
                      min={1}
                      value={limit}
                      onChange={(e) => setLimit(e.target.value)}
                    />
                  )}
                </Field>
              </div>
            ) : (
              <p className="mt-2 text-xs text-text-muted">
                Otherwise the new link keeps this one&apos;s expiry and use limit. To keep
                the same URL with a new date instead, use <strong>Change expiry</strong>.
              </p>
            )}
            {problem && (
              <Alert tone="danger" className="mt-3">
                {problem}
              </Alert>
            )}

            <DialogFooter>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="primary" loading={remint.isPending} onClick={replace}>
                <RefreshCw className="size-4" />
                Revoke and replace
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * The one moment the URL exists outside the browser that minted it.
 *
 * There is no close affordance in the corner and no dismiss-on-outside-click:
 * losing this panel loses the link, and the only way out is a button somebody
 * pressed on purpose.
 */
function MintedPanel({ link, onDone }: { link: RemintedLink; onDone: () => void }) {
  const [copied, setCopied] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const url = consentLinkUrl(link.url_path);

  return (
    <div>
      <Alert tone="warning" title="This is the only time you will see this">
        <p className="flex items-start gap-2 leading-relaxed">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{link.warning}</span>
        </p>
      </Alert>

      <div className="mt-4 rounded-md border border-border bg-bg-subtle p-3">
        <Mono className="block text-sm break-all">{url}</Mono>
      </div>

      <Button
        variant="secondary"
        className="mt-3"
        onClick={async () => {
          // The link is on the page above, to select by hand if this fails.
          if (!(await copyText(url))) {
            setFailed(true);
            return;
          }
          setFailed(false);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        {copied ? "Copied" : "Copy link"}
      </Button>
      {failed && (
        <p role="alert" className="mt-2 text-xs text-danger-text">
          Your browser refused to copy. Select the link above and copy it by hand.
        </p>
      )}

      <p className="mt-4 text-xs text-text-muted">
        Give this to the field agent. Anyone holding it can open the notice and consent, so
        treat it as a credential — it is scrubbed from our access logs for the same reason.
      </p>

      <DialogFooter>
        <Button variant="primary" onClick={onDone}>
          Done
        </Button>
      </DialogFooter>
    </div>
  );
}
