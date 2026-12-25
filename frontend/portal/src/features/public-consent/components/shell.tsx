/**
 * The frame every step renders inside: the page every other link opens to, with
 * the project's name over it.
 *
 * Kept separate from the steps so the branding, the language of the heading and
 * the footer are decided once. A consent screen that changes shape between
 * steps reads as three different websites.
 */
"use client";

import { FileCheck2 } from "lucide-react";
import * as React from "react";

import { PublicFoot, PublicPage } from "@/components/layout/public-page";

export function Shell({
  children,
  projectName,
  siteLabel,
  named = false,
}: {
  children: React.ReactNode;
  projectName?: string;
  siteLabel?: string;
  /** The project is the page's h1; not over a step with one of its own. */
  named?: boolean;
}) {
  return (
    <PublicPage
      icon={FileCheck2}
      title={projectName ?? "Consent"}
      named={named}
      fullBar
      lede={siteLabel ?? "Digital Personal Data Protection Act 2023"}
    >
      {children}
      <PublicFoot>
        <a href="/rights">Your rights under the DPDP Act</a>
      </PublicFoot>
    </PublicPage>
  );
}
