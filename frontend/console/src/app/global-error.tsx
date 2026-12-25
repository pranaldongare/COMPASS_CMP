"use client";

/**
 * The root layout itself failed, so this replaces it - with its own <html>
 * and <body>, and the styles imported here because the layout that imports
 * them is the thing that broke. Nothing above it is left either: no session,
 * no queries, so it shows the one page that asks for neither.
 */
import "./globals.css";
import "@/styles/console-fonts";

import * as React from "react";

import { Error500 } from "@/components/errors/500";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  React.useEffect(() => console.error("Root layout error", error), [error]);
  return (
    <html lang="en">
      <body>
        <title>Something went wrong</title>
        <Error500 whole reference={error.digest} onRetry={retry} />
      </body>
    </html>
  );
}
