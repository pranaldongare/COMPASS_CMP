/**
 * 503: the service does not answer, or this computer is offline.
 *
 * It asks again by itself, less often each time so that a service coming back
 * is not met by every window at once, and goes on where the person was. What it
 * asks is the server's own `/ready`: the page's requests are made again only
 * once that says yes, so nothing flickers in between.
 */
"use client";

import { Check, RotateCw, Unplug, WifiOff } from "lucide-react";
import * as React from "react";

import { ErrorFrame, Zero, type ErrorPlace } from "@/components/errors/frame";
import { Button } from "@/components/ui/primitives";

/** Seconds to each next try; the last one repeats. */
const WAITS = [10, 20, 30, 60];

/** The zero, drawn from its top the way a clock goes. */
const RING = "M60 17a43 63 0 0 1 0 126a43 63 0 0 1 0-126";

async function answers(): Promise<boolean> {
  try {
    const got = await fetch("/api/ready", {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    return got.ok;
  } catch {
    return false;
  }
}

export function Error503({ onBack, ...place }: ErrorPlace & { onBack: () => void }) {
  const online = React.useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const [tries, setTries] = React.useState(0);
  const wait = WAITS[Math.min(tries, WAITS.length - 1)];
  const [left, setLeft] = React.useState(wait);
  const [state, setState] = React.useState<"waiting" | "asking" | "back">("waiting");
  const back = React.useRef(onBack);
  React.useEffect(() => {
    back.current = onBack;
  });

  const ask = React.useCallback(async () => {
    setState("asking");
    if (await answers()) {
      setState("back");
      back.current();
      return;
    }
    const next = tries + 1;
    setTries(next);
    setLeft(WAITS[Math.min(next, WAITS.length - 1)]);
    setState("waiting");
  }, [tries]);

  React.useEffect(() => {
    if (state !== "waiting" || !online) return;
    const timer = window.setTimeout(() => {
      if (left <= 1) void ask();
      else setLeft(left - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [state, online, left, ask]);

  // The connection is back: ask now, not when the count is over.
  const wasOnline = React.useRef(online);
  React.useEffect(() => {
    if (online && !wasOnline.current) void ask();
    wasOnline.current = online;
  }, [online, ask]);

  // Answered, and the page is still this one: what it asked for failed again.
  React.useEffect(() => {
    if (state !== "back") return;
    const timer = window.setTimeout(() => {
      setLeft(WAITS[1]);
      setState("waiting");
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [state]);

  const counting = online && state === "waiting";
  return (
    <ErrorFrame
      code="503"
      title={online ? "The service is not answering" : "You are offline"}
      zero={
        <Zero chip={!online ? <WifiOff /> : state === "back" ? <Check /> : <Unplug />}>
          <path d={RING} className="err-track" />
          <path
            d={RING}
            pathLength="100"
            className="err-time"
            data-state={online ? state : "offline"}
            style={counting ? { strokeDashoffset: (100 * (left - 1)) / wait } : undefined}
          />
          {counting && (
            <text x="60" y="81" className="err-left">
              {left}
            </text>
          )}
        </Zero>
      }
      actions={
        <Button
          variant="primary"
          onClick={() => void ask()}
          loading={state === "asking"}
          disabled={!online || state === "back"}
        >
          <RotateCw aria-hidden="true" />
          Try now
        </Button>
      }
      {...place}
    >
      {online
        ? "We keep trying, and open your page as soon as it is back."
        : "Check your connection. Your page opens as soon as it is back."}
    </ErrorFrame>
  );
}

function subscribeOnline(tell: () => void) {
  window.addEventListener("online", tell);
  window.addEventListener("offline", tell);
  return () => {
    window.removeEventListener("online", tell);
    window.removeEventListener("offline", tell);
  };
}
