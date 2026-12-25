/**
 * Asked before a withdrawal, of everything or of one purpose: withdrawing is one
 * click to reach, and one more to mean.
 */
"use client";

import * as React from "react";

import { ConfirmDialog } from "@/components/ui/dialog";
import { useWithdraw } from "@/features/my-consents/mutations";
import { ApiError } from "@/lib/errors";
import { useToast } from "@/providers";
import type { MyConsent } from "@/types";

export function WithdrawDialog({
  consent,
  purpose,
  onClose,
  onDone,
}: {
  consent: MyConsent;
  /** One of them. Left out, all that she agreed to. */
  purpose?: { purpose_uuid: string; name: string };
  onClose: () => void;
  /** The record that takes this one's place. */
  onDone?: (consentUuid: string) => void;
}) {
  const toast = useToast();
  const withdraw = useWithdraw(consent.consent_uuid);
  const one = Boolean(purpose) || consent.granted_count === 1;

  // Back to the button that asked, once this is answered.
  const [opener] = React.useState(() => document.activeElement);
  React.useEffect(
    () => () => {
      window.setTimeout(() => {
        if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
      });
    },
    [opener],
  );

  async function send() {
    try {
      const result = await withdraw.mutateAsync(
        purpose ? { purposes: [purpose.purpose_uuid] } : { all: true },
      );
      toast.success(
        "Withdrawal recorded",
        result.stopped.length ? `Stopped: ${result.stopped.join(", ")}.` : undefined,
      );
      onClose();
      onDone?.(result.consent_uuid);
    } catch (err) {
      toast.error(
        "Withdrawal failed",
        err instanceof ApiError ? err.userMessage() : "Could not record the withdrawal.",
      );
    }
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Withdraw “${purpose?.name ?? consent.project_name}”?`}
      consequence={
        <p>
          Processing for {one ? "this purpose" : `all ${consent.granted_count} purposes`}{" "}
          stops. Data already collected is not deleted; to have it erased, make a rights
          request.
        </p>
      }
      confirmLabel="Withdraw"
      loading={withdraw.isPending}
      onConfirm={() => void send()}
    />
  );
}
