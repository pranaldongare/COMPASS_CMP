/** 500: the page, or the server's answer to it, failed. */
"use client";

import { RotateCw, Wrench } from "lucide-react";
import * as React from "react";

import { Home } from "@/components/errors/actions";
import { ErrorFrame, Zero, ZeroFill, type ErrorPlace } from "@/components/errors/frame";
import { Button } from "@/components/ui/primitives";

/** The crack: one edge for both halves, so they would close again. */
const CRACK = "66,-20 50,34 72,66 48,98 68,128 54,180";

export function Error500({
  onRetry,
  reference,
  said = "It is on our side. What you saved is safe.",
  outdated = false,
  ...place
}: ErrorPlace & {
  onRetry: () => void;
  reference?: string;
  /** What happened, where the server said. */
  said?: string;
  /** A release went out while this window was open, and its files are gone. */
  outdated?: boolean;
}) {
  const id = React.useId();
  return (
    <ErrorFrame
      code="500"
      title={outdated ? "A new version is ready" : "Something went wrong"}
      reference={outdated ? undefined : reference}
      zero={
        <Zero chip={<Wrench />}>
          <defs>
            <ZeroFill id={`${id}f`} />
            <clipPath id={`${id}l`}>
              <polygon points={`-40,-20 ${CRACK} -40,180`} />
            </clipPath>
            <clipPath id={`${id}r`}>
              <polygon points={`160,-20 ${CRACK} 160,180`} />
            </clipPath>
          </defs>
          {["l", "r"].map((half) => (
            <g key={half} className="err-half" data-half={half}>
              <ellipse
                cx="60"
                cy="80"
                rx="43"
                ry="63"
                stroke={`url(#${id}f)`}
                strokeWidth="30"
                clipPath={`url(#${id}${half})`}
              />
            </g>
          ))}
        </Zero>
      }
      actions={
        <>
          <Button variant="primary" onClick={onRetry}>
            <RotateCw aria-hidden="true" />
            {outdated ? "Load it now" : "Try again"}
          </Button>
          {!outdated && <Home />}
        </>
      }
      {...place}
    >
      {outdated ? "This window still has the old one." : said}
    </ErrorFrame>
  );
}
