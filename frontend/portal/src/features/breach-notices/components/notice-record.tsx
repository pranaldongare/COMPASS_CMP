/** One breach notice in full, in the look of her other records' own pages, and what
 *  else she was told about the same breach. */
"use client";

import { CalendarDays, FileText, Hash, Layers, ShieldAlert } from "lucide-react";
import Link from "next/link";

import { RecordHeader } from "@/components/layout/record-header";
import { RecordSection } from "@/components/layout/record-section";
import { Alert } from "@/components/ui/primitives";
import { NoticeBody } from "@/features/breach-notices/components/notice-body";
import { noticeKey, versionName } from "@/features/breach-notices/notices";
import { formatDateTime } from "@/lib/format";
import type { MyBreachNotice } from "@/types";

export function NoticeRecord({
  notice: n,
  same,
  hrefOf,
}: {
  notice: MyBreachNotice;
  /** All she was told about this breach, newest first, this one among them. */
  same: MyBreachNotice[];
  hrefOf: (key: string) => string;
}) {
  const latest = same[0];
  const replaced = latest.version > n.version;
  const others = same.filter((o) => o.version !== n.version);
  return (
    <div>
      <RecordHeader
        icon={ShieldAlert}
        title="Personal data breach"
        meta={
          others.length > 0 && (
            <span className="flag">{replaced ? "Earlier notice" : "Latest notice"}</span>
          )
        }
        facts={[
          { label: "Reference", value: n.reference, icon: Hash, whole: true },
          {
            label: "Sent",
            value: formatDateTime(n.delivered_at),
            icon: CalendarDays,
            whole: true,
          },
          { label: "Version", value: versionName(n), icon: Layers },
        ]}
      />
      <div className="mt-5 space-y-4">
        {replaced && (
          <Alert tone="info">
            <p className="text-sm">
              The facts have changed since.{" "}
              <Link
                href={hrefOf(noticeKey(latest))}
                className="text-accent-text underline underline-offset-2"
              >
                Read the latest notice
              </Link>
            </p>
          </Alert>
        )}
        <RecordSection title="What we told you">
          <NoticeBody notice={n} />
        </RecordSection>
        {others.length > 0 && (
          <RecordSection title="Other notices about this breach">
            <ul className="file-list">
              {others.map((o) => (
                <li key={o.notice_uuid} className="file-line">
                  <FileText aria-hidden="true" />
                  <Link
                    href={hrefOf(noticeKey(o))}
                    className="font-semibold text-accent-text hover:underline"
                  >
                    {versionName(o)}
                  </Link>
                  <span className="text-xs text-text-muted">
                    Sent {formatDateTime(o.delivered_at)}
                  </span>
                </li>
              ))}
            </ul>
          </RecordSection>
        )}
      </div>
    </div>
  );
}
