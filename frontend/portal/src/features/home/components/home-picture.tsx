/**
 * The picture a phone's home opens on: three people and what they decide, with faces
 * and signs round them. It is there to be friendly, says nothing the page does not, and
 * is hidden from assistive tech. The people were modelled for this page and the signs
 * are the sign-in page's, all of one make. They come in, sway for a few seconds and
 * stop; under reduced motion they are simply there. Places: `.home-picture` in
 * styles/portal-phone.css.
 */
import Image, { type StaticImageData } from "next/image";

import doc from "@/components/layout/sign-in-art/doc.webp";
import key from "@/components/layout/sign-in-art/key.webp";
import lock from "@/components/layout/sign-in-art/lock.webp";
import mail from "@/components/layout/sign-in-art/mail.webp";
import brother from "@/features/home/art/brother.webp";
import friends from "@/features/home/art/friends.webp";
import sister from "@/features/home/art/sister.webp";
import uncle from "@/features/home/art/uncle.webp";

interface Floating {
  src: StaticImageData;
  /** A person is in a round frame; a sign stands by itself. */
  face?: boolean;
  /** Its middle, in percent of the picture, and its width in rem. */
  x: number;
  y: number;
  size: number;
}

const FLOATING: Floating[] = [
  { src: sister, face: true, x: 9.5, y: 33, size: 3.5 },
  { src: mail, x: 25, y: 14, size: 2.375 },
  { src: brother, face: true, x: 72.5, y: 13.5, size: 2.625 },
  { src: uncle, face: true, x: 90, y: 37, size: 3.625 },
  { src: lock, x: 7.5, y: 72, size: 1.75 },
  { src: doc, x: 93, y: 76, size: 1.875 },
  { src: key, x: 41, y: 9, size: 1.75 },
];

export function HomePicture() {
  return (
    <div aria-hidden="true" className="home-picture">
      {FLOATING.map(({ src, face, x, y, size }, i) => (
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
          <Image src={src} alt="" unoptimized loading="eager" draggable={false} />
        </span>
      ))}
      <Image
        src={friends}
        alt=""
        unoptimized
        loading="eager"
        draggable={false}
        className="home-friends"
      />
    </div>
  );
}
