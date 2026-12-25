/**
 * Notifications.
 *
 * Derived from the audit trail rather than stored in a table of their own. There
 * is no notifications table among the 22, and deriving the feed means it can
 * never disagree with the record it is describing - a notification claiming
 * something happened that the audit trail does not show would be worse than no
 * notification at all.
 */
"use client";

import { PageHeader } from "@/components/layout/app-shell";
import { UpdateList } from "@/features/notifications/components/update-list";

export default function NotificationsPage() {
  return (
    <>
      <PageHeader
        title="Updates"
        description="What has happened that concerns you, taken from the audit trail itself."
      />
      <UpdateList />
    </>
  );
}
