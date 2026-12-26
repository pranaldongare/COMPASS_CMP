/**
 * The categories an HR PoC runs activities in (0052), set by the
 * administrator on the account's page, as a DCO's processors are.
 *
 * The whole set: a category left unticked is taken away. A retired category
 * already assigned stays offered, so saving the rest does not drop it.
 */
"use client";

import * as React from "react";

import { PickList } from "@/components/forms/layout";
import { DialogFooter } from "@/components/ui/dialog";
import { Alert, Button, Skeleton } from "@/components/ui/primitives";
import { useSetUserCategories } from "@/features/hr-categories/mutations";
import { useHrCategories } from "@/features/hr-categories/queries";
import { useToast } from "@/providers";
import type { User } from "@/types";

function messageOf(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "userMessage" in err
    ? (err as { userMessage: () => string }).userMessage()
    : fallback;
}

export function UserCategoriesForm({ user, onDone }: { user: User; onDone: () => void }) {
  const toast = useToast();
  const save = useSetUserCategories(user.uuid);
  const categories = useHrCategories();
  const held = new Set((user.categories ?? []).map((c) => c.category_uuid));
  const [chosen, setChosen] = React.useState<string[]>([...held]);
  const offered = (categories.data ?? []).filter(
    (c) => c.status === "active" || held.has(c.category_uuid),
  );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await save.mutateAsync(chosen);
      toast.success(
        "Categories saved",
        chosen.length
          ? `${user.full_name} now runs activities in ${chosen.length} categor${chosen.length === 1 ? "y" : "ies"}.`
          : `${user.full_name} is assigned to no category and sees none.`,
      );
      onDone();
    } catch (err) {
      toast.error("Not saved", messageOf(err, "The server refused."));
    }
  }

  return (
    <form method="post" onSubmit={submit} noValidate>
      {categories.isLoading ? (
        <Skeleton className="h-32" />
      ) : categories.error ? (
        <Alert tone="danger">{categories.error.userMessage()}</Alert>
      ) : offered.length === 0 ? (
        <Alert tone="info">The Legal PoC has not written a category yet.</Alert>
      ) : (
        <PickList
          label="Categories"
          hint="They see these and the activities run under them, and no others."
          find="Find a category"
          items={offered.map((c) => ({
            value: c.category_uuid,
            label: c.name,
            words: c.category_code,
            note: `${c.category_code}${c.status === "retired" ? " · retired" : ""}`,
          }))}
          value={chosen}
          onChange={setChosen}
        />
      )}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          Save categories
        </Button>
      </DialogFooter>
    </form>
  );
}
