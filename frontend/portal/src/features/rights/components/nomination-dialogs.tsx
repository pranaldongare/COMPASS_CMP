/**
 * The two things done to a nomination, each asked in a dialog: naming somebody, and
 * revoking. One person at a time may act for her, so while somebody is named, adding
 * begins with whether to revoke them.
 */
"use client";

import { UserCheck, UserPlus } from "lucide-react";
import { useReturnFocus } from "@/components/data-display/return-focus";
import { ConfirmDialog, Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/primitives";
import { NominationForm } from "@/features/rights/components/nomination-form";
import { useRevokeNomination } from "@/features/rights/mutations";
import { ApiError } from "@/lib/errors";
import { useToast } from "@/providers";
import type { Nomination } from "@/types";

function useRevoke() {
  const toast = useToast();
  const revoke = useRevokeNomination();
  async function end(n: Nomination): Promise<boolean> {
    try {
      await revoke.mutateAsync(n.nomination_uuid);
      toast.success("Nomination revoked", `${n.nominee_name} can no longer act for you.`);
      return true;
    } catch (err) {
      toast.error(
        "Could not revoke",
        err instanceof ApiError ? err.userMessage() : "Nothing has changed.",
      );
      return false;
    }
  }
  return { end, isPending: revoke.isPending };
}

export function AddNomineeDialog({
  inPlace,
  onClose,
}: {
  /** The one named now, waiting or accepted. */
  inPlace: Nomination | null;
  onClose: () => void;
}) {
  useReturnFocus();
  const revoke = useRevoke();
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      {inPlace ? (
        <DialogContent icon={UserCheck} key="one" title="One nominee at a time" size="sm">
          <p className="text-sm leading-relaxed text-text-muted">
            <span className="font-semibold text-text">{inPlace.nominee_name}</span> is your
            nominee now. To name somebody else, revoke them first. Until the new person
            accepts, nobody can act for you.
          </p>
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            {/* The list then has nobody in place, and this becomes the form. */}
            <Button
              variant="primary"
              loading={revoke.isPending}
              onClick={() => void revoke.end(inPlace)}
            >
              Revoke and continue
            </Button>
          </DialogFooter>
        </DialogContent>
      ) : (
        <DialogContent
          icon={UserPlus}
          key="form"
          title="Add nominee"
          description="They act for you if you die or cannot act. Nothing is in effect until they accept."
          size="lg"
        >
          <NominationForm onDone={onClose} />
        </DialogContent>
      )}
    </Dialog>
  );
}

export function RevokeDialog({
  nomination: n,
  onClose,
}: {
  nomination: Nomination;
  onClose: () => void;
}) {
  useReturnFocus();
  const revoke = useRevoke();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Revoke ${n.nominee_name}?`}
      consequence={
        <p>
          They can no longer act for you, and we tell them so. You can name somebody else at
          any time.
        </p>
      }
      confirmLabel="Revoke"
      loading={revoke.isPending}
      onConfirm={() => void revoke.end(n).then((done) => done && onClose())}
    />
  );
}
