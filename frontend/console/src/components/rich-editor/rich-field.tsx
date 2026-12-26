/** `RichEditor` as a react-hook-form field. */
"use client";

import * as React from "react";
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";

import { RichEditor } from "@/components/rich-editor";

export function RichField<TIn extends FieldValues, TOut>({
  control,
  name,
  ...box
}: {
  control: Control<TIn, unknown, TOut>;
  name: Path<TIn>;
} & Omit<
  React.ComponentProps<typeof RichEditor>,
  "value" | "onChange" | "onBlur" | "ref"
>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <RichEditor
          {...box}
          // Focused by the form when the server or the schema refuses it.
          ref={field.ref}
          value={(field.value as string | null | undefined) ?? ""}
          onChange={field.onChange}
          onBlur={field.onBlur}
        />
      )}
    />
  );
}
