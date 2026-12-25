/**
 * Naming somebody (section 14): who they are on one row, and what they may ask for on
 * the next, in the same three columns.
 */
"use client";

import { Scale, UserRound } from "lucide-react";
import * as React from "react";

import { FormError, useApiForm } from "@/components/forms";
import { DialogFooter } from "@/components/ui/dialog";
import { Button, Field, Input } from "@/components/ui/primitives";
import { RightsPicker } from "@/features/rights/components/rights-tiles";
import { useNominate } from "@/features/rights/mutations";
import {
  nominationSchema,
  type NominationForm as NominationFormValues,
  type NominationValues,
} from "@/features/rights/schemas";
import { useToast } from "@/providers";
import { RIGHTS_REQUEST_TYPES_TAKEN } from "@/types";

export function NominationForm({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const id = React.useId();
  const nominate = useNominate();
  const form = useApiForm<NominationValues, NominationFormValues>(nominationSchema, {
    nominee_name: "",
    nominee_mobile: "",
    nominee_email: "",
    rights: [...RIGHTS_REQUEST_TYPES_TAKEN],
  });
  const { errors } = form.formState;
  const noRight = errors.rights?.message;

  const submit = form.submit(async (values) => {
    const created = await nominate.mutateAsync(values);
    toast.success(
      "Nominee added",
      `We have asked ${created.nominee_name} to accept. It is not usable until they do.`,
    );
    onDone();
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="nominee-form nominee-room">
      <FormError message={form.formError} />

      <div role="group" aria-labelledby={`${id}-who`} className="form-part">
        <p id={`${id}-who`} className="part-name">
          <UserRound aria-hidden="true" />
          Their details
        </p>
        <div className="thirds is-fields">
          <Field
            label="Their name"
            hint="The person who will act for you."
            required
            error={errors.nominee_name?.message}
          >
            {(p) => (
              <Input
                {...p}
                className="of-person"
                autoComplete="off"
                {...form.register("nominee_name")}
              />
            )}
          </Field>
          <Field
            label="Their mobile"
            hint="We send the link here, and check them against it later."
            required
            error={errors.nominee_mobile?.message}
          >
            {(p) => (
              <Input
                {...p}
                type="tel"
                autoComplete="off"
                {...form.register("nominee_mobile")}
              />
            )}
          </Field>
          <Field
            label="Their email"
            hint="Optional. The link goes here too, and either will do."
            error={errors.nominee_email?.message}
          >
            {(p) => (
              <Input
                {...p}
                type="email"
                autoComplete="off"
                {...form.register("nominee_email")}
              />
            )}
          </Field>
        </div>
      </div>

      <div role="group" aria-labelledby={`${id}-rights`} className="form-part">
        <p id={`${id}-rights`} className="part-name">
          <Scale aria-hidden="true" />
          Which of your rights they may exercise
        </p>
        <RightsPicker
          value={form.watch("rights")}
          onChange={(next) => form.setValue("rights", next, { shouldValidate: true })}
          errorId={noRight && `${id}-no-right`}
        />
        {noRight && (
          <p id={`${id}-no-right`} role="alert" className="text-xs text-danger-text">
            {noRight}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={nominate.isPending}>
          Add nominee
        </Button>
      </DialogFooter>
    </form>
  );
}
