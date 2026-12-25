/**
 * Correcting a collection site's name and location (testing, 2026-12-11).
 *
 * Only the two things a site holds itself. Its data source, and so its owner,
 * is changed with "Change source" — a different decision, made by a different
 * person, and kept on its own control so neither is changed by accident.
 */
"use client";

import { Ban, MapPin, Pencil } from "lucide-react";
import * as React from "react";
import { z } from "zod";

import { FormError, useApiForm } from "@/components/forms";
import { FormGrid } from "@/components/forms/layout";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { RowActions, type RowAction } from "@/components/ui/overlay";
import { Button, Field, Input } from "@/components/ui/primitives";
import { useDeactivateSite, useUpdateSite } from "@/features/projects/mutations";
import { ApiError } from "@/lib/errors";
import { useToast } from "@/providers";
import type { SiteWithOwner } from "@/types";

const editSiteSchema = z.object({
  site_label: z.string().trim().min(1, "Give the site a name").max(160),
  location: z.string().trim().max(200),
});

export function EditSiteForm({
  site,
  onDone,
}: {
  site: SiteWithOwner;
  onDone: () => void;
}) {
  const toast = useToast();
  const update = useUpdateSite(site.site_uuid);
  const form = useApiForm(editSiteSchema, {
    site_label: site.site_label,
    location: site.location ?? "",
  });

  const onSubmit = form.submit(async (values) => {
    await update.mutateAsync({
      site_label: values.site_label,
      location: values.location || null,
    });
    toast.success("Site updated", values.site_label);
    onDone();
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate>
      <FormError message={form.formError} />
      <FormGrid>
        <Field label="Site name" error={form.formState.errors.site_label?.message} required>
          {(p) => <Input {...p} {...form.register("site_label")} />}
        </Field>
        <Field
          label="Location"
          hint="Shown in the notice's recipient list."
          error={form.formState.errors.location?.message}
        >
          {(p) => (
            <Input {...p} {...form.register("location")} placeholder="Pune, Maharashtra" />
          )}
        </Field>
      </FormGrid>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={update.isPending}>
          Save site
        </Button>
      </DialogFooter>
    </form>
  );
}

/** The row's two controls on the site itself: correct it, or close it. With `more`
 *  - what else the project's page can do with a site - all of them are in one menu. */
export function SiteRowActions({
  site,
  canEdit,
  canDeactivate,
  more,
}: {
  site: SiteWithOwner;
  canEdit: boolean;
  canDeactivate: boolean;
  more?: RowAction[];
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const deactivate = useDeactivateSite();
  const [editing, setEditing] = React.useState(false);

  if (site.status !== "active" || (!canEdit && !canDeactivate && !more?.length))
    return null;

  async function close() {
    const links = site.active_links ?? 0;
    const ok = await confirm.ask({
      title: `Deactivate ${site.site_label}?`,
      consequence:
        (links > 0 ? `Its ${links} live consent link(s) stop working at once. ` : "") +
        "Collection stops at this site; other sites on the project are not affected. Consent already given here is kept. This cannot be undone - add the site again to resume.",
      confirmLabel: "Deactivate site",
      tone: "danger",
    });
    if (!ok) return;
    try {
      const done = await deactivate.mutateAsync(site.site_uuid);
      toast.success("Site deactivated", done.message ?? undefined);
    } catch (err) {
      toast.error(
        "Could not deactivate the site",
        err instanceof ApiError ? err.userMessage() : "Try again.",
      );
    }
  }

  return (
    <>
      {more && (
        <RowActions
          label={`Actions for ${site.site_label}`}
          actions={[
            ...(canEdit
              ? [{ label: "Edit site", icon: Pencil, onSelect: () => setEditing(true) }]
              : []),
            ...more,
            ...(canDeactivate
              ? [
                  {
                    label: "Deactivate",
                    icon: Ban,
                    destructive: true,
                    disabled: deactivate.isPending,
                    onSelect: () => void close(),
                  },
                ]
              : []),
          ]}
        />
      )}
      {!more && canEdit && (
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          <Pencil className="size-4" />
          Edit site
        </Button>
      )}
      {!more && canDeactivate && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void close()}
          loading={deactivate.isPending}
        >
          <Ban className="size-4" />
          Deactivate
        </Button>
      )}
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent icon={MapPin} title="Edit collection site">
          {editing && <EditSiteForm site={site} onDone={() => setEditing(false)} />}
        </DialogContent>
      </Dialog>
      {confirm.dialog}
    </>
  );
}
