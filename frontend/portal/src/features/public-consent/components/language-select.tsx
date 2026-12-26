/**
 * The language the notice is read in, each named in its own words. Offered on the
 * first step and again over the notice, the same control in both places.
 */
"use client";

import { Languages } from "lucide-react";
import * as React from "react";

import { Select } from "@/components/ui/primitives";
import { LANGUAGE_NAMES, langTag } from "@/features/public-consent/components/languages";
import { humanise } from "@/lib/format";
import type { LanguageCode } from "@/types";

export function LanguageSelect({
  id,
  label,
  languages,
  value,
  onChange,
}: {
  id: string;
  label: string;
  languages: LanguageCode[];
  value: LanguageCode;
  onChange: (next: LanguageCode) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-text-muted">
      <Languages className="size-4 shrink-0" aria-hidden="true" />
      <label htmlFor={id} className="text-xs font-medium">
        {label}
      </label>
      <Select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as LanguageCode)}
        className="w-40"
      >
        {languages.map((code) => (
          <option key={code} value={code} lang={langTag(code)}>
            {LANGUAGE_NAMES[code] ?? humanise(code)}
          </option>
        ))}
      </Select>
    </div>
  );
}
