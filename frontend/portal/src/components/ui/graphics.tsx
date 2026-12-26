/**
 * Inline SVG graphics.
 *
 * Inline rather than image files for three reasons that matter here: they
 * inherit `currentColor` so they follow the theme without a second dark-mode
 * asset, they carry no network request on a page a data subject may be opening
 * on a phone at a collection site, and they scale without a 2x variant.
 *
 * Every one is decorative, so every one is `aria-hidden`. The meaning is always
 * carried by adjacent text — an illustration that has to be described is an
 * illustration doing a job that a sentence should be doing.
 */
"use client";

import * as React from "react";

/**
 * The product's name in its own lettering (2026-12-26, the user's choice): thick
 * letters with flat ends, and an A without a bar. Drawn, not set in a font, so it is
 * the same everywhere; styles/brand.css sizes it from the text it stands in for.
 *
 * Only the word it was drawn for: a deployment with another name
 * (NEXT_PUBLIC_PRODUCT_NAME) gets that name in the page's own type. What draws the
 * mark beside it is each app's own: components/layout/brand.tsx.
 */
export function BrandWord({ name }: { name: string }) {
  if (name !== "SPARC") return <>{name}</>;
  return (
    <>
      <span className="sr-only">{name}</span>
      <svg viewBox="0 -1 430.8 102" className="brand-word" aria-hidden="true">
        <path
          fill="currentColor"
          d="M35.5 101.8Q28.1 101.8 21.7 100.3Q15.3 98.8 10.4 95.3Q5.5 91.8 2.8 85.7Q0 79.6 0 70.3Q0 69.9 0 69Q0 68.1 0 67.5H22.7Q22.6 68.3 22.6 69Q22.6 69.7 22.6 70.3Q22.6 75 24 77.7Q25.5 80.3 28.2 81.4Q30.9 82.5 34.5 82.5Q36.7 82.5 38.4 82.2Q40.2 81.8 41.6 81Q42.9 80.2 44 79Q45 77.9 45.4 76.2Q45.9 74.5 45.9 72.5Q45.9 69.1 44 66.9Q42.2 64.6 39 63Q35.8 61.3 31.9 59.9Q27.9 58.5 23.7 56.9Q19.5 55.3 15.5 53.1Q11.5 51 8.4 47.7Q5.2 44.4 3.4 39.7Q1.5 34.9 1.5 28.2Q1.5 20.2 4.2 14.5Q6.8 8.7 11.6 5.1Q16.3 1.5 22.3 -0.2Q28.4 -1.9 35.1 -1.9Q41.9 -1.9 47.9 -0.3Q53.9 1.3 58.3 4.7Q62.7 8 65.2 13.5Q67.7 18.9 67.7 26.6V29.7H45.4V27.9Q45.4 24.6 44.4 22.3Q43.4 19.9 41.3 18.6Q39.2 17.2 35.5 17.2Q32.2 17.2 29.9 18.2Q27.7 19.2 26.5 21.1Q25.3 23 25.3 25.8Q25.3 29.3 27.2 31.6Q29.1 33.9 32.3 35.5Q35.5 37.1 39.5 38.5Q43.4 39.9 47.6 41.5Q51.8 43.1 55.8 45.2Q59.7 47.3 62.9 50.5Q66.1 53.7 68 58.4Q69.9 63 69.9 69.4Q69.9 80.6 65.6 87.8Q61.3 94.9 53.6 98.3Q45.9 101.8 35.5 101.8ZM88.9 100V0H130.3Q140.2 0 146.5 4.1Q152.8 8.2 155.8 15.4Q158.7 22.7 158.7 32.6Q158.7 42.6 155.5 50.2Q152.3 57.8 146 62.1Q139.7 66.4 130.2 66.4H112.3V100ZM112.3 47.5H125.1Q130.2 47.5 132.6 43.5Q135 39.6 135 33.2Q135 28.5 134 25.4Q133 22.3 130.7 20.7Q128.5 19.1 124.7 19.1H112.3ZM167.7 100L185.7 0L228.7 0L246.7 100L222.8 100L209.2 15L205.2 15L191.6 100ZM262.7 100V0H304.7Q315.7 0 322.3 4Q328.8 8 331.7 14.9Q334.6 21.8 334.6 30.3Q334.6 39.5 331.7 46.6Q328.8 53.9 322.6 58.2L338 100H312.8L300.9 64.6H286.2V100ZM286.2 46H300.9Q306.1 46 308.5 42.1Q310.9 38.3 310.9 32Q310.9 27.8 309.9 25Q308.9 22.1 306.6 20.5Q304.4 18.9 300.6 18.9H286.2ZM394.3 101.8Q380.8 101.8 372.1 96.1Q363.4 90.5 359.2 79Q355 67.5 355 49.9Q355 23.4 365 10.8Q375.1 -1.9 395.2 -1.9Q406.4 -1.9 414.3 2.4Q422.2 6.7 426.5 15.9Q430.8 25 430.8 39.6H408Q408 32.5 406.6 27.6Q405.2 22.7 402.2 20.2Q399.2 17.8 394.4 17.8Q388.9 17.8 385.5 20.6Q382.1 23.4 380.5 29.1Q379 34.8 379 43.4V56.6Q379 65.4 380.5 71Q382.1 76.7 385.4 79.5Q388.8 82.2 394.3 82.2Q399.2 82.2 402.4 79.8Q405.6 77.4 407.1 72.6Q408.6 67.8 408.6 60.8H430.7Q430.7 75.1 426.4 84.1Q422.1 93.2 413.9 97.5Q405.8 101.8 394.3 101.8Z"
        />
      </svg>
    </>
  );
}

/**
 * Decorative background for the sign-in and consent screens.
 *
 * Concentric arcs radiating from a point: a signal spreading outward, which is
 * what a notice is. Kept to two low-opacity hues so it never competes with the
 * form sitting on top of it.
 */
export function SignalField({ className }: { className?: string }) {
  const id = React.useId();
  return (
    <svg
      viewBox="0 0 400 400"
      fill="none"
      className={className}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id={`${id}-fade`} cx="0.5" cy="0.5" r="0.5">
          <stop stopColor="white" stopOpacity="0.9" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id={`${id}-mask`}>
          <rect width="400" height="400" fill={`url(#${id}-fade)`} />
        </mask>
      </defs>

      <g mask={`url(#${id}-mask)`} stroke="currentColor" fill="none">
        {[40, 78, 116, 154, 192].map((r, i) => (
          <circle
            key={r}
            cx="200"
            cy="200"
            r={r}
            strokeWidth={i === 0 ? 1.5 : 1}
            strokeOpacity={0.38 - i * 0.055}
          />
        ))}
        {/* Radials, drawn only in the lower half so the composition has a
            direction rather than reading as a target. */}
        {[0, 30, 60, 90, 120, 150].map((deg) => (
          <line
            key={deg}
            x1="200"
            y1="200"
            x2={200 + 200 * Math.cos(((deg + 15) * Math.PI) / 180)}
            y2={200 + 200 * Math.sin(((deg + 15) * Math.PI) / 180)}
            strokeWidth="1"
            strokeOpacity="0.12"
          />
        ))}
      </g>

      <circle cx="200" cy="200" r="5" fill="currentColor" fillOpacity="0.5" />
    </svg>
  );
}

/* ==========================================================================
   Empty-state illustrations.

   All drawn on the same 120x88 grid with the same 1.5px stroke, so a product
   with a dozen empty states looks like one product rather than a stock-art
   collage. Each is a *diagram of the missing thing*, not a mascot: the point is
   to say "there is nothing here yet", not to be charming about it.
   ========================================================================== */

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 120 88"
      fill="none"
      className="h-20 w-auto"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/** Sheets of paper — used wherever a list of records is empty. */
export function EmptyRecords() {
  return (
    <Frame>
      <rect
        x="26"
        y="14"
        width="58"
        height="66"
        rx="6"
        className="fill-[var(--bg-inset)] stroke-[var(--border-strong)]"
        strokeWidth="1.5"
      />
      <rect
        x="36"
        y="8"
        width="58"
        height="66"
        rx="6"
        className="fill-[var(--surface)] stroke-[var(--border-strong)]"
        strokeWidth="1.5"
      />
      {[22, 32, 42, 52].map((y, i) => (
        <line
          key={y}
          x1="46"
          y1={y}
          x2={i === 3 ? 70 : 84}
          y2={y}
          className="stroke-[var(--border)]"
          strokeWidth="3"
        />
      ))}
      <circle
        cx="46"
        cy="62"
        r="4"
        className="stroke-[var(--accent-border)]"
        strokeWidth="1.5"
      />
    </Frame>
  );
}

/** A shield with a gap — used for consent and audit surfaces with no data. */
export function EmptyConsent() {
  return (
    <Frame>
      <path
        d="M60 10 34 20v22c0 16 11 30 26 36 15-6 26-20 26-36V20L60 10Z"
        className="fill-[var(--accent-subtle)] stroke-[var(--accent-border)]"
        strokeWidth="1.5"
      />
      <path
        d="m50 44 7 7 14-15"
        className="stroke-[var(--accent-border)]"
        strokeWidth="2.5"
        strokeDasharray="3 4"
      />
    </Frame>
  );
}

/** An open tray — used for queues and inboxes that are clear. */
export function EmptyQueue() {
  return (
    <Frame>
      <path
        d="M24 46h20l6 10h20l6-10h20v22a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6V46Z"
        className="fill-[var(--bg-inset)] stroke-[var(--border-strong)]"
        strokeWidth="1.5"
      />
      <path
        d="M32 46 40 20a4 4 0 0 1 4-3h32a4 4 0 0 1 4 3l8 26"
        className="stroke-[var(--border-strong)]"
        strokeWidth="1.5"
      />
      <circle cx="60" cy="30" r="3" className="fill-[var(--success)]" />
    </Frame>
  );
}

/** A link, broken — used for consent-link surfaces with nothing active. */
export function EmptyLink() {
  return (
    <Frame>
      <path
        d="M46 44 36 54a11 11 0 0 0 16 16l6-6"
        className="stroke-[var(--border-strong)]"
        strokeWidth="3"
      />
      <path
        d="m74 44 10-10a11 11 0 0 0-16-16l-6 6"
        className="stroke-[var(--border-strong)]"
        strokeWidth="3"
      />
      <line
        x1="52"
        y1="42"
        x2="68"
        y2="26"
        className="stroke-[var(--accent-border)]"
        strokeWidth="3"
        strokeDasharray="4 5"
      />
    </Frame>
  );
}

/** A pipeline with an empty first stage — used for projects. */
export function EmptyProjects() {
  return (
    <Frame>
      {[
        { x: 16, filled: true },
        { x: 46, filled: false },
        { x: 76, filled: false },
      ].map((step, i) => (
        <g key={step.x}>
          <rect
            x={step.x}
            y="30"
            width="28"
            height="28"
            rx="7"
            className={
              step.filled
                ? "fill-[var(--accent-subtle)] stroke-[var(--accent-border)]"
                : "fill-[var(--bg-inset)] stroke-[var(--border-strong)]"
            }
            strokeWidth="1.5"
            strokeDasharray={step.filled ? undefined : "3 4"}
          />
          {i < 2 && (
            <line
              x1={step.x + 30}
              y1="44"
              x2={step.x + 44}
              y2="44"
              className="stroke-[var(--border-strong)]"
              strokeWidth="1.5"
              strokeDasharray="3 4"
            />
          )}
        </g>
      ))}
    </Frame>
  );
}

/**
 * The sign-in panel's picture (2026-10-10): records flowing along circuit
 * traces into the rose, held inside rings, with a locked shield on the
 * far side - what comes in is recorded, and what goes out is guarded. Drawn in
 * white on the blue panel; purely decorative.
 */
export function AuthIllustration({ className }: { className?: string }) {
  const docs = [
    { x: 28, y: 112 },
    { x: 8, y: 186 },
    { x: 28, y: 260 },
  ];
  return (
    <svg viewBox="0 0 480 400" fill="none" className={className} aria-hidden="true">
      {/* Rings */}
      <circle cx="250" cy="200" r="178" stroke="white" strokeOpacity="0.14" />
      <circle
        cx="250"
        cy="200"
        r="150"
        stroke="white"
        strokeOpacity="0.22"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      <circle cx="250" cy="200" r="112" stroke="white" strokeOpacity="0.12" />

      {/* Traces from the records to the rose */}
      {[
        "M76 132 H120 L138 150 H168",
        "M56 206 H168",
        "M76 280 H120 L138 262 H168",
        "M96 112 V86 H150 L172 108",
        "M96 300 V318 H150 L172 296",
      ].map((d) => (
        <path key={d} d={d} stroke="white" strokeOpacity="0.55" strokeWidth="1.5" />
      ))}
      {[
        [168, 150],
        [168, 206],
        [168, 262],
        [172, 108],
        [172, 296],
        [120, 132],
        [120, 280],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.5" fill="#9AD8FF" />
      ))}

      {/* The records */}
      {docs.map(({ x, y }) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <path
            d="M0 4a4 4 0 0 1 4-4h22l12 12v28a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4Z"
            fill="white"
            fillOpacity="0.1"
            stroke="white"
            strokeOpacity="0.85"
            strokeWidth="1.6"
          />
          <path d="M26 0v12h12" stroke="white" strokeOpacity="0.85" strokeWidth="1.6" />
          <path
            d="M8 20h18M8 27h22M8 34h14"
            stroke="white"
            strokeOpacity="0.7"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* The rose */}
      <circle cx="250" cy="200" r="78" fill="white" fillOpacity="0.07" />
      <circle cx="250" cy="200" r="78" stroke="white" strokeOpacity="0.7" strokeWidth="2" />
      <circle
        cx="250"
        cy="200"
        r="62"
        stroke="white"
        strokeOpacity="0.3"
        strokeDasharray="1 5"
      />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <path
          key={a}
          d="M250 122 v10"
          stroke="white"
          strokeOpacity={a % 90 === 0 ? 0.85 : 0.4}
          strokeWidth="2"
          strokeLinecap="round"
          transform={`rotate(${a} 250 200)`}
        />
      ))}
      <path d="M250 146 L262 200 L250 254 L238 200 Z" fill="white" fillOpacity="0.92" />
      <path d="M196 200 L250 189 L304 200 L250 211 Z" fill="white" fillOpacity="0.45" />
      <path d="M250 146 L262 200 L238 200 Z" fill="#9AD8FF" />
      <circle cx="250" cy="200" r="7" fill="#0B3768" stroke="white" strokeWidth="2" />
      <text
        x="250"
        y="140"
        textAnchor="middle"
        fill="white"
        fillOpacity="0.85"
        fontSize="11"
        fontWeight="700"
        letterSpacing="2"
      >
        N
      </text>

      {/* Out to the guarded side */}
      <path d="M328 200 H372" stroke="white" strokeOpacity="0.55" strokeWidth="1.5" />
      <circle cx="328" cy="200" r="3.5" fill="#9AD8FF" />
      <g transform="translate(374 166)">
        <path
          d="M34 0 6 10v22c0 17 12 31 28 36 16-5 28-19 28-36V10L34 0Z"
          fill="white"
          fillOpacity="0.1"
          stroke="white"
          strokeOpacity="0.85"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <rect
          x="24"
          y="30"
          width="20"
          height="16"
          rx="3"
          stroke="white"
          strokeWidth="1.8"
        />
        <path d="M28 30v-5a6 6 0 0 1 12 0v5" stroke="white" strokeWidth="1.8" />
        <circle cx="34" cy="38" r="2" fill="white" />
      </g>

      {/* Sparks */}
      {[
        [330, 70, 2],
        [380, 110, 1.5],
        [150, 360, 1.5],
        [420, 300, 2],
        [210, 40, 1.5],
      ].map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="white" fillOpacity="0.6" />
      ))}
    </svg>
  );
}
