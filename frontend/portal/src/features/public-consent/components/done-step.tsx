/**
 * Step four: the receipt.
 *
 * Shows the consent reference because the person may need to quote it, and
 * treats a decline as a completed outcome rather than a failure — refusing is a
 * valid answer, and a screen that reads like an error after one teaches people
 * that refusing was a mistake.
 */
"use client";

import { Check, X } from "lucide-react";

import { PublicMessage } from "@/components/layout/public-page";
import { Button, Mono } from "@/components/ui/primitives";

export function DoneStep({ receipt }: { receipt: { uuid: string; declined: boolean } }) {
  return (
    <PublicMessage
      heading="h1"
      icon={receipt.declined ? X : Check}
      title={receipt.declined ? "You have declined" : "Your choices are recorded"}
      actions={
        <>
          <Button asChild variant="primary">
            <a href="/sign-in">Review your consents</a>
          </Button>
          <Button asChild variant="secondary">
            <a href="/rights">Your rights</a>
          </Button>
        </>
      }
    >
      <p>
        {receipt.declined
          ? "Nothing will be collected from you for this project. You can come back to this link if you change your mind."
          : "A receipt is on its way to you. You can review or withdraw your consent at any time - withdrawing is as easy as this was."}
      </p>
      <p className="text-xs">
        Your reference:{" "}
        <Mono className="font-semibold wrap-anywhere text-text">{receipt.uuid}</Mono>
      </p>
    </PublicMessage>
  );
}
