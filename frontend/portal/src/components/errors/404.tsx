/** 404: nothing at this address, or no such record. */
"use client";

import { Search } from "lucide-react";
import * as React from "react";

import { Back, Home, type WayBack } from "@/components/errors/actions";
import { ErrorFrame, Zero, type ErrorPlace } from "@/components/errors/frame";

export function Error404({
  what,
  back,
  ...place
}: ErrorPlace & {
  /** The record's kind, where it is a record: "request". */
  what?: string;
  back?: WayBack;
}) {
  return (
    <ErrorFrame
      code="404"
      title={`We can't find ${what ? `this ${what}` : "that page"}`}
      zero={
        // Only its outline is left, and the glass goes round looking for it.
        <Zero chip={<Search />}>
          <ellipse cx="60" cy="80" rx="55" ry="75" className="err-gone" />
          <ellipse cx="60" cy="80" rx="27" ry="47" className="err-gone" />
        </Zero>
      }
      actions={
        <>
          <Home first={!back} />
          <Back to={back} first={Boolean(back)} />
        </>
      }
      {...place}
    >
      {what
        ? "The link may be incomplete, or it belongs to another account."
        : "The address may be mistyped, or the page may have moved."}
    </ErrorFrame>
  );
}
