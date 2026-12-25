/**
 * Several ways to do one thing, behind one button (2026-12-25): "Add notice", then
 * how. The menu is the ⋯ menu's (ui/overlay.tsx); only its button has words.
 */
"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, type LucideIcon } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/primitives";

export interface MenuChoice {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
}

export function ActionMenu({
  label,
  icon: Icon,
  choices,
}: {
  label: string;
  icon: LucideIcon;
  choices: MenuChoice[];
}) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <Button variant="secondary" size="sm">
          <Icon className="size-4" aria-hidden="true" />
          {label}
          <ChevronDown className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className="menu-in z-50 min-w-52 rounded-lg border border-border bg-surface p-1 shadow-[var(--shadow-pop)]"
        >
          {choices.map((choice) => (
            <DropdownMenu.Item
              key={choice.label}
              onSelect={choice.onSelect}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-text outline-none select-none data-[highlighted]:bg-bg-inset"
            >
              <choice.icon className="size-4 shrink-0 opacity-70" aria-hidden="true" />
              {choice.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
