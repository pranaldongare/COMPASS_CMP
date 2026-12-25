/**
 * Notice templates as a section of their own (0052).
 *
 * The Legal PoC's: their templates, each under one of the office's
 * categories. The DPO reaches theirs from Notices, and goes back there; this
 * page serves either office, each reading only its own (ADR 0032).
 */
"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/layout/app-shell";
import {
  NewTemplateButton,
  TemplatesPanel,
} from "@/features/notice-templates/components/templates-panel";
import { useAuth } from "@/providers";

export default function NoticeTemplatesPage() {
  const fromNotices = useAuth().me?.role === "dpo";
  return (
    <>
      <PageHeader
        breadcrumb={
          fromNotices && (
            <Link href="/notices">
              <ArrowLeft aria-hidden="true" />
              Notices
            </Link>
          )
        }
        title="Notice templates"
        description="The notices your office writes ahead of the work that will use them. Retired, never deleted."
        actions={<NewTemplateButton />}
      />
      <TemplatesPanel />
    </>
  );
}
