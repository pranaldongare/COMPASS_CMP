/**
 * The error pages, and which one a failure gets (2026-12-25).
 *
 *   403  signed in, another role's page or record
 *   404  no such address, no such record
 *   500  the page or the server failed
 *   503  the server does not answer, or this computer is offline
 *
 * `ErrorFor` chooses, from the error a query came back with. It is for a page
 * with nothing to show: one already on screen stays there while a read behind
 * it fails, so an open form is not lost. The route files (`app/error.tsx`,
 * `app/global-error.tsx`, `app/not-found.tsx`) use the same four.
 */
"use client";

import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";

import { Error403 } from "@/components/errors/403";
import { Error404 } from "@/components/errors/404";
import { Error500 } from "@/components/errors/500";
import { Error503 } from "@/components/errors/503";
import type { WayBack } from "@/components/errors/actions";
import type { ErrorPlace } from "@/components/errors/frame";
import { isApiError } from "@/lib/errors";

export { Error403, Error404, Error500, Error503 };

/**
 * Nobody answered: no connection, a gateway saying so, or a 5xx the API did not
 * write itself, which is what the console's own proxy sends when it finds the
 * API gone.
 */
export function isUnavailable(error: unknown): boolean {
  if (!isApiError(error)) return false;
  return (
    [0, 502, 503, 504].includes(error.status) ||
    (error.status >= 500 && error.code === "unexpected_response" && error.requestId === "-")
  );
}

/** A part of the page that a newer release has replaced on the server. */
function isOutdated(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "ChunkLoadError" ||
      /loading (css )?chunk|dynamically imported module|importing a module script/i.test(
        error.message,
      ))
  );
}

export function ErrorFor({
  error,
  what,
  back,
  onRetry,
  ...place
}: ErrorPlace & {
  error: Error & { digest?: string };
  /** The record's kind, where it is a record: "purpose". */
  what?: string;
  back?: WayBack;
  /** Everything on the page is asked for again, unless a page knows better. */
  onRetry?: () => void;
}) {
  const client = useQueryClient();
  const again = onRetry ?? (() => void client.refetchQueries({ type: "active" }));

  if (isUnavailable(error)) return <Error503 onBack={again} {...place} />;
  if (isOutdated(error)) {
    return <Error500 outdated onRetry={() => window.location.reload()} {...place} />;
  }
  if (isApiError(error)) {
    // Signed out: the page is on its way to the sign-in screen.
    if (error.isAuthError) return null;
    if (error.status === 403) return <Error403 what={what} back={back} {...place} />;
    // An id that is not one is refused as invalid: to the reader, not there.
    if (error.status === 404 || (what && error.status === 422)) {
      return <Error404 what={what} back={back} {...place} />;
    }
  }
  const reference = isApiError(error) ? error.requestId : error.digest;
  return (
    <Error500
      onRetry={again}
      reference={reference === "-" ? undefined : reference}
      // Refused for a reason (too many requests, say): the server's own sentence.
      said={isApiError(error) && error.status < 500 ? error.message : undefined}
      {...place}
    />
  );
}
