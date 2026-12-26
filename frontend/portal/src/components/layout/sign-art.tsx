/**
 * The small signs of the sign-in pages (2026-12-25), rendered in 3D like the picture
 * beside them (`sign-in-scene.tsx`): a key, a letter with its code, somebody new, and
 * a shield for something gone wrong. Each only repeats the words next to it, so it is
 * hidden from assistive tech.
 */
import Image, { type StaticImageData } from "next/image";

import key from "@/components/layout/sign-in-art/key.webp";
import mail from "@/components/layout/sign-in-art/mail.webp";
import person from "@/components/layout/sign-in-art/person.webp";
import shield from "@/components/layout/sign-in-art/shield.webp";

export type Art = "key" | "mail" | "person" | "shield";

const ART: Record<Art, StaticImageData> = { key, mail, person, shield };

export function SignArt({ of }: { of: Art }) {
  return (
    <Image
      src={ART[of]}
      alt=""
      unoptimized
      loading="eager"
      draggable={false}
      className="sign-art"
    />
  );
}
