/**
 * Generating a project's export.
 *
 * Two kinds since 2026-11-11, and the choice is the only one on the form. The
 * project export is one CSV per project that carries the context on every row,
 * so an agent at the collection point does not join two files by hand. The
 * consented list is the file the Data Collection Tool loads, to that tool's
 * fixed data contract: only the people whose consent is fully in force, and
 * only what an agent needs to recognise and tag them.
 *
 * What either contains still varies, but by *who is asking* rather than by
 * anything on this form. A collection owner gets the people who consented at the
 * sites they run; a DPO gets all of them. Offering that as a control would be
 * offering somebody a choice they do not have.
 *
 * The warning is not decoration. Both files carry personal data, and generating
 * either writes one disclosure row per person — the record that makes "who was
 * my data shared with?" answerable, and the reason generating and downloading
 * are separate.
 */
"use client";

import { AlertTriangle, Download, FileSpreadsheet, ListChecks } from "lucide-react";

import { FormError } from "@/components/forms";
import { Choice, ChoiceGroup } from "@/components/forms/layout";
import { DialogFooter } from "@/components/ui/dialog";
import { Alert, Button } from "@/components/ui/primitives";
import { useCreateExport, type ExportCreated, type ExportKind } from "@/features/exchange";
import { useToast } from "@/providers";
import * as React from "react";

const KINDS: { kind: ExportKind; label: string; hint: string }[] = [
  {
    kind: "project_export",
    label: "Project export",
    hint: "Every consent with its notice and site, withdrawals included. For a site's own records.",
  },
  {
    kind: "dct_consented_list",
    label: "Consented list for the Data Collection Tool",
    hint: "The file the DCT loads to tag consented people in each captured file. Valid for a week by default.",
  },
];

/** Who was left off the DCT's list, in words, or nothing if nobody was. */
function leftOut(result: ExportCreated): string {
  const l = result.left_out;
  if (!l) return "";
  const parts = [
    l.withdrawn && `${l.withdrawn} withdrawn`,
    l.partial && `${l.partial} who refused a purpose`,
    l.lapsed && `${l.lapsed} whose consent has lapsed`,
    l.no_name && `${l.no_name} with no name on record`,
  ].filter(Boolean);
  return parts.length ? ` Left off: ${parts.join(", ")}.` : "";
}

export function ExportForm({
  projectUuid,
  onDone,
  dct = true,
}: {
  projectUuid: string;
  onDone: () => void;
  /** Offer the Data Collection Tool's list. Not for HR activities, which no
   *  collection tool tags. */
  dct?: boolean;
}) {
  const toast = useToast();
  const create = useCreateExport(projectUuid);
  const [kind, setKind] = React.useState<ExportKind>("project_export");
  const [error, setError] = React.useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      const result = await create.mutateAsync(kind);
      if (kind === "dct_consented_list") {
        toast.success(
          "Consented list generated",
          `${result.row_count} ${result.row_count === 1 ? "person" : "people"} on it.${leftOut(result)} Download it from the Exports page and load it in the DCT.`,
        );
      } else {
        toast.success(
          "Export generated",
          result.row_count === 0
            ? "Nobody has consented on this project yet, so the file carries the project details only."
            : `${result.row_count} consent(s). Download it from the Exports page — downloading is repeatable.`,
        );
      }
      onDone();
    } catch (err) {
      setError(
        err && typeof err === "object" && "userMessage" in err
          ? (err as { userMessage: () => string }).userMessage()
          : "Could not generate the export.",
      );
    }
  }

  return (
    <form method="post" onSubmit={submit} noValidate>
      <FormError message={error} />

      <div className="space-y-4">
        {dct && (
          <ChoiceGroup label="What to generate" columns={1}>
            {KINDS.map((k) => (
              <Choice
                key={k.kind}
                name="export-kind"
                icon={k.kind === "dct_consented_list" ? ListChecks : FileSpreadsheet}
                title={k.label}
                note={k.hint}
                checked={kind === k.kind}
                onChange={() => {
                  setKind(k.kind);
                  setError(null);
                }}
              />
            ))}
          </ChoiceGroup>
        )}

        {kind === "dct_consented_list" ? (
          <Alert tone="warning">
            <p className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                It holds personal data: names, and the last two digits of each mobile. Generating it
                is recorded as a disclosure for each person and cannot be undone. Delete it from the
                laptops once the collection is accepted.
              </span>
            </p>
          </Alert>
        ) : (
          <Alert tone="warning">
            <p className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                It holds personal data: name, email and mobile of everyone who consented, with
                those who withdrew marked. Generating it is recorded as a disclosure for each
                person and cannot be undone. For another copy,{" "}
                <strong>download the existing export</strong>.
              </span>
            </p>
          </Alert>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={create.isPending}>
          <Download className="size-4" />
          {kind === "dct_consented_list" ? "Generate the consented list" : "Generate the export"}
        </Button>
      </DialogFooter>
    </form>
  );
}
