/**
 * Layout for every authenticated page.
 *
 * `RequireAuth` renders nothing until the session resolves, so a protected page
 * never flashes its contents before redirecting. A flash of a project list is a
 * disclosure, however brief.
 *
 * `RequireSection` is the second gate, and answers a different question:
 * authenticated *as whom*. The sidebar only offers what a role may use, which
 * held until something outside the sidebar produced a URL — a notification
 * linking a data principal to `/users` did exactly that. Neither gate is a
 * security boundary; the permission matrix on the server is. These stop the
 * product showing somebody a console that will refuse them.
 */
"use client";

import * as React from "react";

import { ErrorFor } from "@/components/errors";
import { AppShell } from "@/components/layout/app-shell";
import { useTintOnPage } from "@/components/layout/tint";
import { RequireAge, RequireSection, SessionWarning } from "@/components/security";
import { Skeleton } from "@/components/ui/primitives";
import { RequireAuth } from "@/providers";
import "@/styles/portal-fonts";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  useTintOnPage();
  return (
    <RequireAuth
      fallback={<ShellSkeleton />}
      failed={(error) => <ErrorFor whole error={error} />}
    >
      {/* The shell still renders — the nav, the account menu, the way back —
          because somebody who followed a wrong link needs somewhere to go.
          What does not render is the section. */}
      <AppShell>
        <RequireSection>
          {/* Third: an account whose age is unknown is asked to confirm it is
              over 18 before anything else, bar withdrawing and making a
              request (S2-01, 0078). */}
          <RequireAge>
            {/* Pages read the query string (a named request, a view), and a
                page reading `useSearchParams` needs a boundary above it. */}
            <React.Suspense fallback={null}>{children}</React.Suspense>
          </RequireAge>
        </RequireSection>
      </AppShell>
      {/* Outside the shell so it survives a page-level error boundary: a
          session about to end is exactly when somebody needs to be told. */}
      <SessionWarning />
    </RequireAuth>
  );
}

/** Mirrors the real shell's geometry so nothing jumps when it resolves:
 *  the sidebar down the left, the page beside it, and on a phone or a
 *  tablet the places of its bars. */
function ShellSkeleton() {
  return (
    <div className="portal-frame flex min-h-dvh">
      <div className="device-nav" />
      <div className="portal-rail hidden w-[13.25rem] shrink-0 space-y-2 px-2.5 pt-4 lg:block">
        <div className="rail-wait mb-6 h-9 w-40 rounded-full" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="rail-wait h-9 w-full rounded-full" />
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="portal-bar flex h-14 items-center gap-3 border-b px-4 md:hidden">
          <Skeleton className="h-8 w-32 rounded-lg" />
          <Skeleton className="ml-auto size-9 rounded-full" />
        </div>
        <div className="space-y-4 px-4 pt-5">
          <Skeleton className="h-8 w-56" />
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
