/**
 * Mobile or email: where a one-time code goes. Two native radios, so the arrow
 * keys and "1 of 2" come from the browser; the boxes are only their clothes.
 * On the sign-in page and on a consent link, which ask it alike.
 */
"use client";

import { Mail, Smartphone } from "lucide-react";
import * as React from "react";

export type Medium = "mobile" | "email";

const CHOICES = [
  { value: "mobile", label: "Mobile", icon: Smartphone },
  { value: "email", label: "Email", icon: Mail },
] as const;

export function MediumChoice({
  value,
  onChange,
  legend,
  name = "medium",
}: {
  value: Medium;
  onChange: (medium: Medium) => void;
  legend: string;
  name?: string;
}) {
  return (
    <fieldset>
      <legend className="medium-legend">{legend}</legend>
      <div className="medium">
        {CHOICES.map(({ value: medium, label, icon: Icon }) => (
          <label key={medium}>
            <input
              type="radio"
              name={name}
              value={medium}
              checked={value === medium}
              onChange={() => onChange(medium)}
              className="sr-only"
            />
            <Icon aria-hidden="true" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
