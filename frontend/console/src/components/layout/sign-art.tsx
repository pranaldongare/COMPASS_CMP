/**
 * The small signs of the console's sign-in screens (2026-12-25), rendered in 3D like
 * the poster beside them (`sign-in-scene.tsx`): a staff pass, a letter with its code, a
 * key, and the phone the consent portal is used on. Each only repeats the words next to
 * it, so it is hidden from assistive tech.
 */
import Image, { type StaticImageData } from "next/image";

import key from "@/components/layout/sign-in-art/sign-key.webp";
import mail from "@/components/layout/sign-in-art/sign-mail.webp";
import pass from "@/components/layout/sign-in-art/sign-pass.webp";
import phone from "@/components/layout/sign-in-art/sign-phone.webp";

export type Art = "key" | "mail" | "pass" | "phone";

const ART: Record<Art, StaticImageData> = { key, mail, pass, phone };

export function SignArt({ of }: { of: Art }) {
  return (
    <Image
      src={ART[of]}
      alt=""
      unoptimized
      loading="eager"
      draggable={false}
      className="sign-art"
      data-of={of}
    />
  );
}
