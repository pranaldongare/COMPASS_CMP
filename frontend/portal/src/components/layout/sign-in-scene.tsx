/**
 * The poster beside the sign-in form: her phone in an open doorway, with her choices on
 * it, and one of them come out to meet her. The pointer turns sharing off, and on
 * again; a notice, a message, a lock and what is shared float round it, over hills and
 * clouds. The portal's own (2026-12-25) - the staff console's sign-in has the shield
 * and its orbit.
 *
 * Modelled and rendered in 3D for this page, each part by itself on a clear ground
 * (`sign-in-art/`), and laid out here on one sheet by percentages. It leans a little
 * after the mouse, and stops altogether for as long as the visitor likes with the
 * button; under reduced motion nothing moves. Below `lg`, where it is not shown, it is
 * not fetched.
 *
 * The picture is decorative and hidden from assistive tech: the sentence above it
 * says what it says. Its places and movement are `.scene*` in styles/portal-theme.css.
 */
import { Pause, Play } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import * as React from "react";

import base from "@/components/layout/sign-in-art/base.webp";
import chat from "@/components/layout/sign-in-art/chat.webp";
import cloud from "@/components/layout/sign-in-art/cloud.webp";
import doc from "@/components/layout/sign-in-art/doc.webp";
import hand from "@/components/layout/sign-in-art/hand.webp";
import lock from "@/components/layout/sign-in-art/lock.webp";
import off from "@/components/layout/sign-in-art/off.webp";
import on from "@/components/layout/sign-in-art/on.webp";
import door from "@/components/layout/sign-in-art/set.webp";
import share from "@/components/layout/sign-in-art/share.webp";

interface Part {
  part: string;
  src: StaticImageData;
  width: number;
  height: number;
  /** Where it is on the sheet, and how much of its width it takes, in percent. */
  left: number;
  top: number;
  share: number;
  /** How far it leans after the mouse, in pixels: the nearer, the further. */
  near: number;
  /** It floats, and how far into the movement it starts. */
  floats?: number;
}

/** From the back to the front. */
const PARTS: Part[] = [
  {
    part: "door",
    src: door,
    width: 674,
    height: 870,
    left: 26.6,
    top: -5.25,
    share: 46.81,
    near: -4,
  },
  {
    part: "doc",
    src: doc,
    width: 243,
    height: 302,
    left: 10.83,
    top: 11.21,
    share: 16.88,
    near: 14,
    floats: 0,
  },
  {
    part: "chat",
    src: chat,
    width: 232,
    height: 217,
    left: 73.33,
    top: 14.3,
    share: 16.11,
    near: 16,
    floats: 1,
  },
  {
    part: "base",
    src: base,
    width: 1213,
    height: 928,
    left: 8.47,
    top: 3.6,
    share: 84.24,
    near: 5,
  },
  {
    part: "lock",
    src: lock,
    width: 221,
    height: 283,
    left: 9.31,
    top: 48.05,
    share: 15.35,
    near: 22,
    floats: 2,
  },
  {
    part: "share",
    src: share,
    width: 219,
    height: 225,
    left: 75.35,
    top: 52.57,
    share: 15.21,
    near: 20,
    floats: 3,
  },
  {
    part: "off",
    src: off,
    width: 458,
    height: 193,
    left: 31.94,
    top: 42.28,
    share: 31.81,
    near: 11,
  },
  {
    part: "on",
    src: on,
    width: 458,
    height: 193,
    left: 31.94,
    top: 42.28,
    share: 31.81,
    near: 11,
  },
  {
    part: "hand",
    src: hand,
    width: 121,
    height: 150,
    left: 57.64,
    top: 58.64,
    share: 8.4,
    near: 16,
  },
];

/** Where each cloud is on the poster, in percent, and its width. */
const CLOUDS = [
  { left: -5, top: 31, across: 25, near: -5 },
  { left: 79, top: 25, across: 27, near: -8 },
  { left: 80, top: 4, across: 13, near: -3 },
];

const vars = (values: Record<string, string | number | undefined>) =>
  values as React.CSSProperties;

export function SignInPoster({ children }: { children: React.ReactNode }) {
  const [paused, setPaused] = React.useState(false);
  const Icon = paused ? Play : Pause;

  function lean(event: React.PointerEvent<HTMLElement>) {
    const el = event.currentTarget;
    const box = el.getBoundingClientRect();
    const away = event.type === "pointerleave";
    const x = away ? 0 : ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = away ? 0 : ((event.clientY - box.top) / box.height) * 2 - 1;
    el.style.setProperty("--mx", x.toFixed(3));
    el.style.setProperty("--my", y.toFixed(3));
  }

  return (
    <section
      className="auth-ground"
      data-paused={paused || undefined}
      onPointerMove={lean}
      onPointerLeave={lean}
    >
      <div className="auth-words">{children}</div>
      <div aria-hidden="true" className="select-none">
        {CLOUDS.map(({ left, top, across, near }, i) => (
          <Image
            key={i}
            src={cloud}
            alt=""
            unoptimized
            draggable={false}
            className="scene-cloud"
            style={vars({
              left: `${left}%`,
              top: `${top}%`,
              width: `${across}%`,
              "--near": near,
              "--i": i,
            })}
          />
        ))}
        <div className="scene">
          {PARTS.map(({ part, src, width, height, left, top, share: across, ...move }) => (
            <Image
              key={part}
              src={src}
              alt=""
              width={width}
              height={height}
              unoptimized
              draggable={false}
              className="scene-part"
              data-part={part}
              data-floats={move.floats === undefined ? undefined : ""}
              style={vars({
                left: `${left}%`,
                top: `${top}%`,
                width: `${across}%`,
                "--near": move.near,
                "--i": move.floats,
              })}
            />
          ))}
        </div>
      </div>
      <button
        type="button"
        className="scene-pause"
        aria-label={paused ? "Play the animation" : "Pause the animation"}
        onClick={() => setPaused(!paused)}
      >
        <Icon aria-hidden="true" />
      </button>
    </section>
  );
}
