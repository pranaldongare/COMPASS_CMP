/**
 * The picture beside the sign-in form (2026-12-25, the staff console's): the shield
 * standing on three stacked plates, and four small cards of what a person can
 * see and do here, in orbit round it. Drawn here, with no image file, so it
 * follows the theme and stays sharp at any size.
 *
 * The orbit is a real one, in CSS 3D: a card in front is nearer and larger, and
 * one behind passes behind the shield. It rests while the pointer is over it,
 * and for as long as the visitor likes with the button; under reduced motion
 * nothing moves at all.
 *
 * The picture is decorative and hidden from assistive tech: the sentence above
 * it says what it says. Colours and movement are `.scene*` in
 * styles/portal-theme.css.
 */
import {
  FileCheck2,
  Hourglass,
  ListChecks,
  Pause,
  Play,
  Scale,
  type LucideIcon,
} from "lucide-react";
import * as React from "react";

/** The product's own mark, as `BrandMark` draws it, on its 24-grid. */
const SHIELD =
  "M12 2.5 4.5 5.6v6.1c0 4.6 3.1 8.9 7.5 10.2 4.4-1.3 7.5-5.6 7.5-10.2V5.6L12 2.5Z";

export function SignInScene() {
  const [paused, setPaused] = React.useState(false);
  const Icon = paused ? Play : Pause;
  return (
    <div className="scene-wrap" data-paused={paused || undefined}>
      <Picture />
      <button
        type="button"
        className="scene-pause"
        aria-label={paused ? "Play the animation" : "Pause the animation"}
        onClick={() => setPaused(!paused)}
      >
        <Icon aria-hidden="true" />
      </button>
    </div>
  );
}

function Picture() {
  return (
    <div aria-hidden="true" className="scene select-none">
      {/* Behind everything, and outside the turning: the glow, and the orbit's
          echo out to the edges of the panel. */}
      <svg viewBox="-160 -80 960 560" fill="none" className="scene-back">
        <defs>
          <radialGradient id="scene-glow">
            <stop stopColor="var(--sc-glow)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--sc-glow)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g stroke="var(--sc-wire)">
          <ellipse cx="320" cy="250" rx="330" ry="160" strokeOpacity="0.45" />
          <ellipse cx="320" cy="256" rx="430" ry="208" strokeOpacity="0.28" />
        </g>
        <circle cx="320" cy="132" r="128" fill="url(#scene-glow)" />
      </svg>
      <div className="scene-in">
        {/* Each ring is two halves: one behind the shield, one before it. */}
        <Rings half="back" />
        <svg viewBox="0 0 640 400" fill="none" className="absolute inset-0 size-full">
          <defs>
            <Fade id="scene-base" from="--sc-base-1" to="--sc-base-2" />
            <Fade id="scene-mid" from="--sc-mid-1" to="--sc-mid-2" />
            <Fade id="scene-top" from="--sc-top-1" to="--sc-top-2" />
            <Fade id="scene-face" from="--sc-face-1" to="--sc-face-2" />
            <filter id="scene-soft" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
            <linearGradient id="scene-shine" x1="0" y1="0" x2="1" y2="0">
              <stop stopColor="#ffffff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.5" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <clipPath id="scene-shield">
              <path d={SHIELD} />
            </clipPath>
            <clipPath id="scene-right">
              <path d="M12 0h12v24H12z" />
            </clipPath>
          </defs>

          <ellipse cx="320" cy="310" rx="205" ry="84" fill="url(#scene-glow)" />

          <Plate cy={292} side={216} depth={11} radius={30} top="base" />
          {/* What is set into the lowest plate: the record, line by line. */}
          <g transform={onPlate(292)} stroke="var(--sc-etch)" strokeWidth="1.5">
            <rect x="-94" y="-94" width="188" height="188" rx="20" />
            <path d="M-60 -94V94M-26 -94V94M26 -94V94M60 -94V94M-94 -60H94M-94 -26H94M-94 26H94M-94 60H94" />
          </g>
          <ellipse
            cx="320"
            cy="286"
            rx="118"
            ry="50"
            fill="var(--sc-shade)"
            filter="url(#scene-soft)"
          />
          <Plate cy={252} side={152} depth={10} radius={24} top="mid" />
          <g transform={onPlate(252)} stroke="var(--sc-etch-2)" strokeWidth="1.5">
            <rect x="-64" y="-64" width="128" height="128" rx="16" strokeDasharray="5 6" />
          </g>
          <ellipse
            cx="320"
            cy="246"
            rx="76"
            ry="32"
            fill="var(--sc-shade)"
            filter="url(#scene-soft)"
          />
          <Plate cy={216} side={94} depth={9} radius={18} top="top" />
          <g transform={onPlate(216)} stroke="#ffffff">
            <circle r="33" strokeOpacity="0.55" strokeWidth="2" />
            <circle r="23" strokeOpacity="0.3" strokeWidth="2" />
          </g>

          <ellipse
            cx="322"
            cy="214"
            rx="34"
            ry="13"
            fill="var(--sc-shade)"
            filter="url(#scene-soft)"
          />
        </svg>
        <svg
          viewBox="0 0 640 400"
          fill="none"
          className="scene-float absolute inset-0 size-full"
        >
          <Shield />
        </svg>
        <Rings half="front" />

        <Card at={225} icon={FileCheck2} title="Your consent" note="Purpose by purpose">
          <Row label="Research">
            <span className="scene-switch" data-on="" />
          </Row>
          <Row label="Sharing">
            <span className="scene-switch" />
          </Row>
        </Card>

        <Card at={135} icon={Scale} title="Your request" note="Against its due date">
          <div className="scene-track">
            {["Received", "Checked", "Answered"].map((s, i) => (
              <span key={s} data-done={i < 2 || undefined}>
                <i />
                {s}
              </span>
            ))}
          </div>
        </Card>

        <Card at={315} icon={ListChecks} title="Your record" note="Every step kept">
          <Row label="Notice read" tick>
            10:41
          </Row>
          <Row label="Consent given" tick>
            10:42
          </Row>
        </Card>

        <Card at={45} icon={Hourglass} title="Retention" note="Kept only as needed">
          <span className="scene-meter">
            <i />
          </span>
          <div className="scene-ends">
            <span>Collected</span>
            <span>Erased</span>
          </div>
        </Card>
      </div>
    </div>
  );
}

/** A square lying flat, seen from above one corner, its middle at (320, cy). */
const onPlate = (cy: number) => `matrix(0.866 0.42 -0.866 0.42 320 ${cy})`;

/** A plate: its edge is the same shape let down a pixel at a time. */
function Plate({
  cy,
  side,
  depth,
  radius,
  top,
}: {
  cy: number;
  side: number;
  depth: number;
  radius: number;
  top: "base" | "mid" | "top";
}) {
  const square = { x: -side / 2, y: -side / 2, width: side, height: side, rx: radius };
  return (
    <>
      {Array.from({ length: depth }, (_, i) => (
        <rect
          key={i}
          {...square}
          transform={onPlate(cy + depth - i)}
          fill={`var(--sc-${top}-side)`}
        />
      ))}
      <rect
        {...square}
        transform={onPlate(cy)}
        fill={`url(#scene-${top})`}
        stroke="var(--sc-rim)"
        strokeWidth="1.5"
      />
    </>
  );
}

/** The shield, cut from a slab: its edge to the right, its face to the reader. */
function Shield() {
  return (
    <g transform="translate(233 50) scale(6.9)">
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          d={SHIELD}
          transform={`translate(${((12 - i) * 0.13).toFixed(2)} ${((12 - i) * 0.035).toFixed(2)})`}
          fill="var(--sc-face-side)"
        />
      ))}
      <path d={SHIELD} fill="url(#scene-face)" />
      {/* The face is folded down the middle: its right half is in shade. */}
      <path d={SHIELD} fill="var(--sc-face-fold)" clipPath="url(#scene-right)" />
      {/* Light passing over it now and then. */}
      <g clipPath="url(#scene-shield)">
        <path className="scene-shine" d="M-4 0H2L-4 24H-10Z" fill="url(#scene-shine)" />
      </g>
      <path
        d={SHIELD}
        transform="translate(1.68 1.74) scale(0.86)"
        stroke="#ffffff"
        strokeOpacity="0.6"
        strokeWidth="0.34"
      />
      <path
        d="m8.7 12.2 2.4 2.4 4.4-4.9"
        transform="translate(0.18 0.26)"
        stroke="var(--sc-face-side)"
        strokeOpacity="0.55"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m8.7 12.2 2.4 2.4 4.4-4.9"
        stroke="#ffffff"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/** The orbit's two rings, the outer one brighter just behind each card. */
function Rings({ half }: { half: "back" | "front" }) {
  return (
    <>
      <span className="scene-ring" data-half={half}>
        <i />
      </span>
      <span className="scene-ring scene-ring-in" data-half={half} />
    </>
  );
}

/** Where on the orbit something starts: 0 is nearest the reader, 90 the right. */
const from = (at: number) =>
  ({ "--at": `${at}deg`, "--turn": at / 360 }) as React.CSSProperties;

function Fade({ id, from, to }: { id: string; from: string; to: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop stopColor={`var(${from})`} />
      <stop offset="1" stopColor={`var(${to})`} />
    </linearGradient>
  );
}

function Card({
  at,
  icon: Icon,
  title,
  note,
  children,
}: {
  at: number;
  icon: LucideIcon;
  title: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <>
      {/* The bead on the ring that the card stands over. */}
      <span className="scene-bead scene-orbit" style={from(at)} />
      <div className="scene-seat scene-orbit" style={from(at)}>
        <div className="scene-card">
          <div className="scene-head">
            <span className="scene-tile">
              <Icon />
            </span>
            <span className="min-w-0">
              <b>{title}</b>
              <small>{note}</small>
            </span>
          </div>
          <div className="scene-body">{children}</div>
        </div>
      </div>
    </>
  );
}

function Row({
  label,
  tick,
  children,
}: {
  label: string;
  tick?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="scene-row">
      {tick && <Tick />}
      <span>{label}</span>
      {children}
    </div>
  );
}

function Tick() {
  return (
    <svg viewBox="0 0 12 12" fill="none">
      <circle cx="6" cy="6" r="6" fill="var(--accent-subtle)" />
      <path
        d="m3.6 6.2 1.6 1.6 3.2-3.5"
        stroke="var(--accent)"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
