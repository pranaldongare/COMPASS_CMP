/**
 * The manual's own top bar. The manual is open to everyone - the sign-in page
 * links to it - so it stands outside the signed-in shell, and this bar offers
 * the way back: to the app when signed in, to sign-in when not.
 */
"use client";

import { ArrowLeft, Moon, Sun } from "lucide-react";
import Link from "next/link";

import { BrandTile, ManualName } from "@/components/layout/brand";
import { Button } from "@/components/ui/primitives";
import { useTheme } from "@/providers";

export function HelpHeader({ back }: { back: { href: string; label: string } }) {
  const { resolved, setTheme } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";
  return (
    <header className="glass sticky top-0 z-30 border-b border-border">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link
          href="/help"
          className="flex min-w-0 items-center gap-2.5 rounded-lg font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-subtle)]"
        >
          <BrandTile className="size-9" />
          <span className="min-w-0 leading-tight">
            <ManualName />
            <span className="block text-2xs font-normal text-text-subtle max-sm:hidden">
              Help manual
            </span>
          </span>
        </Link>
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(next)}
          aria-label={`Switch to ${next} theme`}
          title={`Switch to ${next} theme`}
        >
          {resolved === "dark" ? <Sun /> : <Moon />}
        </Button>
        <Button variant="secondary" size="sm" asChild>
          <Link href={back.href}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            {back.label}
          </Link>
        </Button>
      </div>
    </header>
  );
}
