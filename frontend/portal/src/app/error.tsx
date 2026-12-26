"use client";

/** The shell itself, or a page outside it, failed: the whole window says so. */
import * as React from "react";

import { ErrorFor } from "@/components/errors";
import { useTintOnPage } from "@/components/layout/tint";

export default function RootError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useTintOnPage();
  React.useEffect(() => console.error("Route error", error), [error]);
  return <ErrorFor whole error={error} onRetry={retry} />;
}
