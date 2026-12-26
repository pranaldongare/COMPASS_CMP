/**
 * An address that leads nowhere.
 *
 * The framework's bare 404 offered no way back (UX review 2026-10-05). This
 * says the page is not here, without guessing why, and gives the way out.
 */
import type { Metadata } from "next";

import { Error404 } from "@/components/errors/404";
import { TintOnPage } from "@/components/layout/tint";
import "@/styles/console-fonts";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <TintOnPage />
      <Error404 whole />
    </>
  );
}
