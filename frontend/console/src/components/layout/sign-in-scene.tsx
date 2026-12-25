/**
 * The poster beside the console's sign-in form (2026-12-25): the console itself, and
 * the work that passes through it. Papers ride in on a belt from the left - a notice,
 * a consent, a request's figures - go behind the screen, and come out at the right
 * checked. The scales stand for rights, the hourglass for how long a record is kept.
 *
 * Modelled and rendered in 3D for this page, each part by itself on a clear ground
 * (`sign-in-art/`), and laid out here on one sheet by percentages. The camera is
 * orthographic, so whatever rides the belt moves in a straight line at one size: the
 * papers and the belt's cleats are moved by one keyframe rule between them.
 *
 * What floats leans a little after the mouse. Everything stops for as long as the
 * visitor likes with the button, and under reduced motion nothing moves. Below `lg`,
 * where the poster is not shown, only the light and the belt are fetched: one of them
 * is the largest thing on a wide page, so they are asked for at once.
 *
 * The picture is decorative and hidden from assistive tech: the sentence above it says
 * what it says. Its places and movement are `.scene*` in styles/console-theme.css.
 */
import { Pause, Play } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import * as React from "react";

import belt from "@/components/layout/sign-in-art/belt.webp";
import floor from "@/components/layout/sign-in-art/floor.webp";
import glass from "@/components/layout/sign-in-art/glass.webp";
import in0 from "@/components/layout/sign-in-art/in0.webp";
import in1 from "@/components/layout/sign-in-art/in1.webp";
import in2 from "@/components/layout/sign-in-art/in2.webp";
import mon from "@/components/layout/sign-in-art/mon.webp";
import out0 from "@/components/layout/sign-in-art/out0.webp";
import out1 from "@/components/layout/sign-in-art/out1.webp";
import out2 from "@/components/layout/sign-in-art/out2.webp";
import plant from "@/components/layout/sign-in-art/plant.webp";
import scales from "@/components/layout/sign-in-art/scales.webp";
import shield from "@/components/layout/sign-in-art/shield.webp";
import sun from "@/components/layout/sign-in-art/sun.webp";
import toast from "@/components/layout/sign-in-art/toast.webp";

/** Where a part is on the sheet, and how much of its width it takes, in percent. */
type Place = [left: number, top: number, share: number];

const vars = (values: Record<string, string | number | undefined>) =>
  values as React.CSSProperties;

/* ---------------------------------------------------------------- the belt */

/** How far the belt goes in one move, in the model's own units. */
const STEP = 3.1;
/** One unit along the belt, in percent of the sheet: right, and a little down. */
const ALONG = { x: 3.2627, y: 1.068 };

/** The three papers before the screen and after it, each where the belt's middle is. */
const PAPERS = {
  in: [
    { src: in0, at: [46.54, 50.36, 9] as Place },
    { src: in1, at: [46.51, 50.36, 9.04] as Place },
    { src: in2, at: [46.51, 50.36, 9.04] as Place },
  ],
  out: [
    { src: out0, at: [46.51, 50.36, 9.04] as Place },
    { src: out1, at: [46.51, 50.36, 9.04] as Place },
    { src: out2, at: [46.51, 50.36, 9.04] as Place },
  ],
};

/** Where the first paper hidden by the screen rests, on its way in and on its way out. */
const REST = { in: -2.85, out: -1.55 };
/** Papers back from there, enough to reach past both ends of a wide poster. */
const LINE = { in: [7, 6, 5, 4, 3, 2, 1, 0], out: [2, 1, 0, -1, -2, -3, -4, -5] };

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
      <div aria-hidden="true" className="scene select-none">
        <Part part="sun" src={sun} at={[38.22, 2.3, 39.9]} near={-6} />
        <Part part="floor" src={floor} at={[14.3, 60.04, 70.61]} />
        <Part part="belt" src={belt} at={[0, 51.64, 100]} />
        <Cleats />
        <Papers way="in" />
        <Papers way="out" />
        <Part part="mon" src={mon} at={[33.72, 31.32, 27.26]} />
        <Part part="plant" src={plant} at={[54.83, 70.06, 4.71]} />
        <Part part="shield" src={shield} at={[27.67, 57.66, 9.18]} near={9} floats={0} />
        <Part part="scales" src={scales} at={[25.02, 20.75, 12.5]} near={14} floats={1} />
        <Part part="glass" src={glass} at={[67.18, 18.53, 6.43]} near={18} floats={2} />
        <Part part="toast" src={toast} at={[58.96, 44.05, 12]} near={7} />
      </div>
      <div className="auth-words">{children}</div>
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

function Part({
  part,
  src,
  at: [left, top, share],
  near,
  floats,
}: {
  part: string;
  src: StaticImageData;
  at: Place;
  /** How far it leans after the mouse, in pixels: the nearer, the further. */
  near?: number;
  /** It floats, and how far into the movement it starts. */
  floats?: number;
}) {
  return (
    <Image
      src={src}
      alt=""
      unoptimized
      loading={part === "sun" || part === "belt" ? "eager" : "lazy"}
      draggable={false}
      className="scene-part"
      data-part={part}
      data-floats={floats === undefined ? undefined : ""}
      style={vars({
        left: `${left}%`,
        top: `${top}%`,
        width: `${share}%`,
        "--near": near,
        "--i": floats,
      })}
    />
  );
}

/**
 * The line of papers on one side of the screen. Each side is cut off behind the
 * screen, where a plain paper gives way to a checked one unseen. The three kinds come
 * round in turn, so after three moves the line is as it began.
 */
function Papers({ way }: { way: "in" | "out" }) {
  return (
    <div className="scene-side" data-way={way}>
      <div className="scene-go">
        {LINE[way].map((back) => {
          const { src, at } = PAPERS[way][(back + 5) % 3];
          const x = REST[way] - back * STEP;
          return (
            <Part
              key={back}
              part="paper"
              src={src}
              at={[at[0] + x * ALONG.x, at[1] + x * ALONG.y, at[2]]}
            />
          );
        })}
      </div>
    </div>
  );
}

/** The belt's cross lines, drawn flat on its top and moving with the papers. */
function Cleats() {
  const gap = STEP / 5;
  const first = -Math.ceil(26 / gap);
  const lines = Array.from({ length: Math.ceil(42 / gap) }, (_, i) => (first + i) * gap);
  return (
    <svg viewBox="0 0 2800 1240" className="scene-go scene-cleats">
      <g transform="matrix(91.35 13.24 40.67 -29.74 1424.4 884.4)">
        <path d={lines.map((x) => `M${x.toFixed(2)} -.88V.88`).join("")} />
      </g>
    </svg>
  );
}
