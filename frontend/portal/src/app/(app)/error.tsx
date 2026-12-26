"use client";

/** A page inside the signed-in area failed: the shell stays, the page says so. */
import * as React from "react";

import { ErrorFor } from "@/components/errors";

export default function AppError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  // An error tracker hooks in here in a deployment; the console in development.
  React.useEffect(() => console.error("Route error", error), [error]);
  return <ErrorFor error={error} onRetry={retry} />;
}
