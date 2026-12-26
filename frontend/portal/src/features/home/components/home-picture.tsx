/**
 * The picture a phone's home opens on: three people and what they decide, with faces
 * and signs round them. It is there to be friendly, says nothing the page does not, and
 * is hidden from assistive tech. The people were modelled for this page and the signs
 * are the sign-in page's, all of one make. They come in, sway for a few seconds and
 * stop; under reduced motion they are simply there. In the green themes they wear green. Places: `.home-picture` in
 * styles/portal-phone.css.
 */
"use client";

import Image, { type StaticImageData } from "next/image";

import doc from "@/components/layout/sign-in-art/doc.webp";
import key from "@/components/layout/sign-in-art/key.webp";
import lock from "@/components/layout/sign-in-art/lock.webp";
import mail from "@/components/layout/sign-in-art/mail.webp";
import { useTint } from "@/components/layout/tint";
import brother from "@/features/home/art/brother.webp";
import friends from "@/features/home/art/friends.webp";
import greenBrother from "@/features/home/art/green/brother.webp";
import greenDoc from "@/features/home/art/green/doc.webp";
import greenFriends from "@/features/home/art/green/friends.webp";
import greenKey from "@/features/home/art/green/key.webp";
import greenLock from "@/features/home/art/green/lock.webp";
import greenMail from "@/features/home/art/green/mail.webp";
import greenSister from "@/features/home/art/green/sister.webp";
import greenUncle from "@/features/home/art/green/uncle.webp";
import sister from "@/features/home/art/sister.webp";
import uncle from "@/features/home/art/uncle.webp";

interface Floating {
  src: StaticImageData;
  green: StaticImageData;
  /** A person is in a round frame; a sign stands by itself. */
  face?: boolean;
  /** Its middle, in percent of the picture, and its width in rem. */
  x: number;
  y: number;
  size: number;
}

const FLOATING: Floating[] = [
  { src: sister, green: greenSister, face: true, x: 9.5, y: 33, size: 3.5 },
  { src: mail, green: greenMail, x: 25, y: 14, size: 2.375 },
  { src: brother, green: greenBrother, face: true, x: 72.5, y: 13.5, size: 2.625 },
  { src: uncle, green: greenUncle, face: true, x: 90, y: 37, size: 3.625 },
  { src: lock, green: greenLock, x: 7.5, y: 72, size: 1.75 },
  { src: doc, green: greenDoc, x: 93, y: 76, size: 1.875 },
  { src: key, green: greenKey, x: 41, y: 9, size: 1.75 },
];

export function HomePicture() {
  const tint = useTint();
  const inGreen = tint === "mint" || tint === "emerald";
  return (
    <div aria-hidden="true" className="home-picture">
      {FLOATING.map(({ src, green, face, x, y, size }, i) => (
        <span
          key={i}
          className="home-float"
          data-face={face || undefined}
          style={
            {
              left: `${x}%`,
              top: `${y}%`,
              width: `${size}rem`,
              "--i": i,
            } as React.CSSProperties
          }
        >
          <Image
            src={inGreen ? green : src}
            alt=""
            unoptimized
            loading="eager"
            draggable={false}
          />
        </span>
      ))}
      <Image
        src={inGreen ? greenFriends : friends}
        alt=""
        unoptimized
        loading="eager"
        draggable={false}
        className="home-friends"
      />
    </div>
  );
}
