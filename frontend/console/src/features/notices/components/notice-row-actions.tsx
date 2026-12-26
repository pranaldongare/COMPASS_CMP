/**
 * A notice's controls on its project's list (testing, 2026-12-11).
 *
 * The notice could only be changed from its own page, and never deleted or
 * replaced from anywhere, which read as "once chosen it is stuck". Here, by
 * the state it is in:
 *
 * - a draft is edited or deleted - it has reached nobody;
 * - a published notice gets a new version: a draft with the same code, which
 *   replaces it when published. It is never edited or deleted itself, because
 *   a data principal was shown that text.
 */
"use client";

import { FilePlus2, Pencil, PencilLine, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";

import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/primitives";
import { NoticeForm } from "@/features/notices/components/notice-form";
import { useDeleteNotice, useStartNoticeVersion } from "@/features/notices/mutations";
import { ApiError } from "@/lib/errors";
import { useToast } from "@/providers";
import type { Notice } from "@/types";

const DRAFT = new Set(["draft", "approved"]);

function message(err: unknown): string {
  return err instanceof ApiError ? err.userMessage() : "Try again.";
}

export function NoticeRowActions({
  notice,
  projectUuid,
  canEdit,
  canAuthor,
  draftOpen,
  onDeleted,
}: {
  notice: Notice;
  projectUuid: string;
  /** Changing a draft's links and contact is the Privacy Office's. */
  canEdit: boolean;
  /** Deleting a draft and starting a version: whoever may bring a notice. */
  canAuthor: boolean;
  /** Another version of this code is already being drafted. */
  draftOpen: boolean;
  /** Where to go once the notice is gone, from its own page. */
  onDeleted?: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const confirm = useConfirm();
  const remove = useDeleteNotice(projectUuid);
  const start = useStartNoticeVersion(projectUuid);
  const [editing, setEditing] = React.useState(false);

  const isDraft = DRAFT.has(notice.status);
  const isPublished = notice.status === "published";
  const label = `${notice.notice_code} v${notice.version}`;

  async function onDelete() {
    const ok = await confirm.ask({
      title: `Delete ${label}?`,
      consequence:
        "The draft, its text and its purposes list go. It has not been published, so nobody has seen it. This cannot be undone.",
      confirmLabel: "Delete draft",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await remove.mutateAsync(notice.notice_uuid);
      toast.success("Draft deleted", label);
      onDeleted?.();
    } catch (err) {
      toast.error("Could not delete the draft", message(err));
    }
  }

  async function onNewVersion() {
    const ok = await confirm.ask({
      title: `Start version ${notice.version + 1} of ${notice.notice_code}?`,
      consequence:
        "A draft copy of this notice, with its text and purposes, to change. The published version stays in force until the new one is published, which then replaces it and moves its live links.",
      confirmLabel: "Start new version",
    });
    if (!ok) return;
    try {
      const made = await start.mutateAsync(notice.notice_uuid);
      toast.success(
        `Version ${made.version} started`,
        "Make your changes, then publish it.",
      );
      router.push(`/notices/${made.notice_uuid}`);
    } catch (err) {
      toast.error("Could not start a new version", message(err));
    }
  }

  return (
    <>
      {isDraft && canEdit && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setEditing(true)}
          aria-label={`Edit ${label}`}
        >
          <Pencil className="size-4" />
          Edit
        </Button>
      )}
      {isDraft && canAuthor && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void onDelete()}
          loading={remove.isPending}
          aria-label={`Delete ${label}`}
        >
          <Trash2 className="size-4" />
          Delete
        </Button>
      )}
      {isPublished && canAuthor && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void onNewVersion()}
          loading={start.isPending}
          disabled={draftOpen}
          title={
            draftOpen
              ? "A new version is already being drafted - open it below."
              : undefined
          }
        >
          <FilePlus2 className="size-4" />
          New version
        </Button>
      )}
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent
          icon={PencilLine}
          title={`Edit ${label}`}
          description="Drafts only."
          size="lg"
        >
          {editing && <NoticeForm notice={notice} onDone={() => setEditing(false)} />}
        </DialogContent>
      </Dialog>
      {confirm.dialog}
    </>
  );
}
