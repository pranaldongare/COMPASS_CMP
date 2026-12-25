/** 403: signed in, and this belongs to another role. */
"use client";

import { KeyRound } from "lucide-react";
import * as React from "react";

import { Back, Home, type WayBack } from "@/components/errors/actions";
import { ErrorFrame, Zero, ZeroFill, type ErrorPlace } from "@/components/errors/frame";
import { statusLabel } from "@/components/ui/status";
import { useAuth } from "@/providers";

export function Error403({
  what,
  back,
  ...place
}: ErrorPlace & {
  /** The record's kind, where it is a record: "purpose". */
  what?: string;
  back?: WayBack;
}) {
  const { me } = useAuth();
  const id = React.useId();
  const role = me ? statusLabel("role", me.role) : null;
  return (
    <ErrorFrame
      code="403"
      title={what ? `You can't open this ${what}` : "Not part of your account"}
      zero={
        <Zero chip={<KeyRound />}>
          <defs>
            <ZeroFill id={id} />
          </defs>
          {/* Filled, with a keyhole: the zero is the lock. */}
          <ellipse cx="60" cy="80" rx="58" ry="78" fill={`url(#${id})`} />
          <path
            d="M60 50a17 17 0 0 0-8.6 31.7L46 108a3 3 0 0 0 3 3.6h22a3 3 0 0 0 3-3.6l-5.4-26.3A17 17 0 0 0 60 50Z"
            className="err-hole"
          />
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
      {role ? `You are signed in as ${role}. ` : ""}Ask your administrator if you need it.
    </ErrorFrame>
  );
}
