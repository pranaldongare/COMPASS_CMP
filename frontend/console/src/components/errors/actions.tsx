/** What an error page offers to press: the ways out, the same on every one. */
"use client";

import { ArrowLeft, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";

import { Button } from "@/components/ui/primitives";

/** Where a record came from: its register. */
export interface WayBack {
  href: string;
  label: string;
}

export function Home({ first = false }: { first?: boolean }) {
  return (
    <Button asChild variant={first ? "primary" : "secondary"}>
      <Link href="/dashboard">
        <LayoutDashboard aria-hidden="true" />
        Go to dashboard
      </Link>
    </Button>
  );
}

/** Back to the register, or to the page before; nothing where there is none. */
export function Back({ to, first = false }: { to?: WayBack; first?: boolean }) {
  const router = useRouter();
  const some = React.useSyncExternalStore(
    never,
    () => window.history.length > 1,
    () => false,
  );
  const variant = first ? "primary" : "secondary";
  if (to) {
    return (
      <Button asChild variant={variant}>
        <Link href={to.href}>
          <ArrowLeft aria-hidden="true" />
          {to.label}
        </Link>
      </Button>
    );
  }
  if (!some) return null;
  return (
    <Button variant={variant} onClick={() => router.back()}>
      <ArrowLeft aria-hidden="true" />
      Go back
    </Button>
  );
}

const never = () => () => {};
