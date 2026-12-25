/**
 * Attaching purposes to a notice.
 *
 * Rule 3(b) requires a notice to itemise what is collected and why, and a
 * purpose is how that is expressed — so a notice with none cannot be
 * published, and the checklist says so.
 *
 * One action, "Attach". It adds the chosen purpose and leaves the dialog open
 * with the list updated, because a notice often needs several; the dialog's
 * own close (×, or Escape) ends it. A separate "Done" beside "Attach" read as
 * two ways to finish, one of which saved nothing.
 */
"use client";

import * as React from "react";
import { Target, Trash2 } from "lucide-react";
import { FormError } from "@/components/forms";
import { FormGrid, SwitchRow } from "@/components/forms/layout";
import { DialogFooter, useDialogSaved } from "@/components/ui/dialog";
import { Button, Field, Select } from "@/components/ui/primitives";
import { useAttachPurpose, useDetachPurpose } from "@/features/notices";
import { useNoticePurposes } from "@/features/notices";
import { usePurposes } from "@/features/registry";
import { useToast } from "@/providers";

export function NoticePurposesForm({ noticeUuid }: { noticeUuid: string }) {
  const toast = useToast();
  const saved = useDialogSaved();
  const attached = useNoticePurposes(noticeUuid);
  const { data: available } = usePurposes({ status: "active", limit: 100 });
  const attach = useAttachPurpose(noticeUuid);
  const detach = useDetachPurpose(noticeUuid);

  const [chosen, setChosen] = React.useState("");
  const [mandatory, setMandatory] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const attachedUuids = new Set((attached.data ?? []).map((p) => p.purpose_uuid));
  const selectable = (available?.items ?? []).filter(
    (p) => !attachedUuids.has(p.purpose_uuid),
  );

  async function add() {
    if (!chosen) {
      setError("Choose a purpose to attach.");
      return;
    }
    setError(null);
    try {
      await attach.mutateAsync({
        purpose_uuid: chosen,
        display_order: attached.data?.length ?? 0,
        is_mandatory: mandatory,
      });
      toast.success("Purpose attached");
      setChosen("");
      setMandatory(false);
      // Attached is saved; the window stays open for the next one.
      saved();
      await attached.refetch();
    } catch (err) {
      setError(
        err && typeof err === "object" && "userMessage" in err
          ? (err as { userMessage: () => string }).userMessage()
          : "Could not attach that purpose.",
      );
    }
  }

  async function remove(uuid: string, name: string) {
    try {
      await detach.mutateAsync(uuid);
      toast.success("Purpose removed", name);
      await attached.refetch();
    } catch (err) {
      setError(
        err && typeof err === "object" && "userMessage" in err
          ? (err as { userMessage: () => string }).userMessage()
          : "Could not remove that purpose.",
      );
    }
  }

  return (
    <div>
      <FormError message={error} />

      <ul className="kept">
        {(attached.data ?? []).length === 0 && (
          <li className="kept-none">No purposes attached.</li>
        )}
        {(attached.data ?? []).map((p) => (
          <li key={p.purpose_uuid}>
            <span aria-hidden="true" className="form-disc is-small">
              <Target />
            </span>
            <div className="choice-words">
              <p className="choice-name">{p.name}</p>
              <p className="choice-note">
                {p.purpose_code}
                {p.is_mandatory && " · cannot be refused"}
              </p>
            </div>
            <Button
              variant="subtle"
              size="sm"
              loading={detach.isPending}
              onClick={() => remove(p.purpose_uuid, p.name)}
            >
              <Trash2 className="size-4" />
              Remove
            </Button>
          </li>
        ))}
      </ul>

      <FormGrid className="mt-5">
        <Field label="Attach a purpose" wide>
          {(p) => (
            <Select {...p} value={chosen} onChange={(e) => setChosen(e.target.value)}>
              <option value="">Choose an active purpose…</option>
              {selectable.map((purpose) => (
                <option key={purpose.purpose_uuid} value={purpose.purpose_uuid}>
                  {purpose.name} · {purpose.purpose_code}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <SwitchRow
          title="Cannot be refused"
          checked={mandatory}
          onChange={(e) => setMandatory(e.target.checked)}
        />
      </FormGrid>

      <DialogFooter>
        <Button
          variant="primary"
          loading={attach.isPending}
          disabled={!chosen}
          onClick={add}
        >
          Attach
        </Button>
      </DialogFooter>
    </div>
  );
}
