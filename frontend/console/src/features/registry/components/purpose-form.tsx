/**
 * Create or edit a purpose.
 *
 * The form is shaped by Rule 3(b): a purpose has to say what data is collected
 * (itemised), what the data enables, on what lawful basis, and for how long. So
 * those are required fields here rather than optional metadata — a purpose
 * missing any of them cannot lawfully appear on a notice, and letting someone
 * save one just moves the failure to publication day.
 *
 * Two rules the server also enforces, mirrored here so the user gets them at the
 * field rather than as a 422:
 *
 * - An s.7 purpose must name the clause it relies on; an s.6 consent purpose
 *   must not carry one.
 * - `data_categories` must be non-empty. (The database CHECK for this was
 *   originally written with `array_length`, which returns NULL on an empty array
 *   and silently admitted it — see migration 0004.)
 */
"use client";

import * as React from "react";
import { z } from "zod";

import { CheckboxGroup, FormError, useApiForm } from "@/components/forms";
import { FormSection, FormSections, SwitchRow } from "@/components/forms/layout";
import { Button, Field, Input, Select } from "@/components/ui/primitives";
import { DialogFooter } from "@/components/ui/dialog";
import { useDataCategories, useEnums } from "@/features/meta";
import { durationDays } from "@/lib/format";
import { type PurposeInput, useCreatePurpose, useUpdatePurpose } from "@/features/registry";
import type { Purpose } from "@/types";
import { useToast } from "@/providers";
import { RichField } from "@/components/rich-editor/rich-field";

// No code: the platform gives each new purpose the next `PUR-0001` (2026-11-11).
const schema = z
  .object({
    name: z.string().min(1, "A name is required").max(200),
    description: z.string().min(1, "Describe what this purpose is"),
    uses: z.string().min(1, "State what this purpose lets you actually do"),
    lawful_basis: z.string().min(1, "Choose a lawful basis"),
    s7_clause: z.string().optional().nullable(),
    data_categories: z
      .array(z.string())
      .min(1, "Rule 3(b)(i): itemise at least one category"),
    retention_days: z.coerce.number().int().min(1, "At least one day").max(36_500),
    retention_basis: z.string().min(1, "Choose a basis"),
    erasure_trigger: z.string().min(1, "Choose a trigger"),
    consent_validity_days: z.coerce.number().int().min(1).max(36_500).optional().nullable(),
    cross_border_permitted: z.boolean(),
    permitted_for_minors: z.boolean(),
    lapse_behaviour: z.string().min(1),
    notify_before_erasure: z.boolean(),
  })
  .refine((v) => v.lawful_basis !== "legitimate_use_s7" || Boolean(v.s7_clause), {
    message: "An s.7 purpose must name the clause it relies on",
    path: ["s7_clause"],
  })
  .refine((v) => v.lawful_basis !== "consent_s6" || !v.s7_clause, {
    message: "A consent purpose must not carry an s.7 clause",
    path: ["s7_clause"],
  });

type FormValues = z.infer<typeof schema>;

export function PurposeForm({
  purpose,
  onDone,
}: {
  /** Present when editing. The API permits edits only while the purpose is a draft. */
  purpose?: Purpose;
  onDone: () => void;
}) {
  const toast = useToast();
  const { data: enums } = useEnums();
  const { data: categories } = useDataCategories();

  const create = useCreatePurpose();
  const update = useUpdatePurpose(purpose?.purpose_uuid ?? "");

  const form = useApiForm(schema, {
    name: purpose?.name ?? "",
    description: purpose?.description ?? "",
    uses: purpose?.uses ?? "",
    lawful_basis: purpose?.lawful_basis ?? "consent_s6",
    s7_clause: purpose?.s7_clause ?? null,
    data_categories: purpose?.data_categories ?? [],
    // The purpose's own values when editing. Seeding 365 and "none" sent
    // those back on any edit and quietly changed how long the data is kept.
    retention_days: durationDays(purpose?.retention_period) ?? 365,
    retention_basis: purpose?.retention_basis ?? "business_policy",
    erasure_trigger: purpose?.erasure_trigger ?? "withdrawal",
    consent_validity_days: durationDays(purpose?.consent_validity_period),
    cross_border_permitted: purpose?.cross_border_permitted ?? false,
    permitted_for_minors: purpose?.permitted_for_minors ?? false,
    lapse_behaviour: purpose?.lapse_behaviour ?? "quarantine",
    notify_before_erasure: purpose?.notify_before_erasure ?? true,
  } as FormValues);

  const basis = form.watch("lawful_basis");
  const selected = form.watch("data_categories");
  const busy = create.isPending || update.isPending;

  const onSubmit = form.submit(async (values) => {
    const payload: PurposeInput = {
      ...values,
      // The server refuses an s.7 clause on a consent purpose, so do not send one.
      s7_clause: values.lawful_basis === "legitimate_use_s7" ? values.s7_clause : null,
      consent_validity_days: values.consent_validity_days || null,
    };

    if (purpose) {
      await update.mutateAsync(payload);
      toast.success("Purpose updated");
    } else {
      const made = await create.mutateAsync(payload);
      toast.success(
        `Purpose ${made.purpose_code} created`,
        "It must be activated before a notice can use it.",
      );
    }
    onDone();
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate>
      <FormError message={form.formError} />

      <FormSections>
        <FormSection title="What it is">
          {/* Given by the platform when the purpose is created, and fixed. */}
          {purpose && (
            <Field label="Code" hint="Given by the platform. Appears in exports.">
              {(p) => <Input {...p} value={purpose.purpose_code} readOnly disabled />}
            </Field>
          )}

          <Field
            label="Name"
            error={form.formState.errors.name?.message}
            required
            wide={!purpose}
          >
            {(p) => (
              <Input {...p} {...form.register("name")} placeholder="Gait model training" />
            )}
          </Field>

          <Field
            wide
            label="Description"
            hint="What a data subject reads. Use plain language."
            error={form.formState.errors.description?.message}
            required
          >
            {(p) => (
              <RichField
                {...p}
                control={form.control}
                name="description"
                label="Description"
                profile="light"
                rows={2}
              />
            )}
          </Field>

          <Field
            wide
            label="What this allows"
            hint="Rule 3(b)(ii): the specific uses."
            error={form.formState.errors.uses?.message}
            required
          >
            {(p) => (
              <RichField
                {...p}
                control={form.control}
                name="uses"
                label="What this allows"
                profile="light"
                rows={2}
                placeholder="Train, validate and benchmark models. No decisions are made about you."
              />
            )}
          </Field>
        </FormSection>

        <FormSection title="Data" columns={1}>
          <CheckboxGroup
            label="Data collected"
            hint="Rule 3(b)(i): tick every kind. A vague one cannot be consented to."
            error={form.formState.errors.data_categories?.message}
            options={categories?.items ?? []}
            value={selected}
            onChange={(next) =>
              form.setValue("data_categories", next, { shouldValidate: true })
            }
          />
        </FormSection>

        <FormSection title="Consent">
          <Field
            label="Lawful basis"
            error={form.formState.errors.lawful_basis?.message}
            required
            wide={basis !== "legitimate_use_s7"}
          >
            {(p) => (
              <Select {...p} {...form.register("lawful_basis")}>
                {enums?.lawful_basis?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          {/* Only shown for s.7: the field is meaningless - and refused - otherwise. */}
          {basis === "legitimate_use_s7" && (
            <Field
              label="Section 7 clause"
              error={form.formState.errors.s7_clause?.message}
              required
            >
              {(p) => (
                <Select {...p} {...form.register("s7_clause")}>
                  <option value="">Choose a clause…</option>
                  {enums?.s7_clause?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}

          <Field
            label="Consent validity (days)"
            hint="Leave blank for no expiry."
            error={form.formState.errors.consent_validity_days?.message}
          >
            {(p) => (
              <Input
                {...p}
                type="number"
                min={1}
                {...form.register("consent_validity_days")}
                placeholder="none"
              />
            )}
          </Field>

          <Field
            label="When consent lapses"
            hint="Erasing cannot be undone, and never happens unattended."
          >
            {(p) => (
              <Select {...p} {...form.register("lapse_behaviour")}>
                {enums?.lapse_behaviour?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </FormSection>

        <FormSection title="Keeping and erasure" columns={3}>
          <Field
            label="Retention (days)"
            error={form.formState.errors.retention_days?.message}
            required
          >
            {(p) => (
              <Input {...p} type="number" min={1} {...form.register("retention_days")} />
            )}
          </Field>

          <Field
            label="Retention basis"
            error={form.formState.errors.retention_basis?.message}
            required
          >
            {(p) => (
              <Select {...p} {...form.register("retention_basis")}>
                {enums?.retention_basis?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field
            label="Erasure trigger"
            error={form.formState.errors.erasure_trigger?.message}
            required
          >
            {(p) => (
              <Select {...p} {...form.register("erasure_trigger")}>
                {enums?.erasure_trigger?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <SwitchRow
            title="Tell each person before their data is erased"
            note="By email and SMS, at the time set in Retention settings."
            {...form.register("notify_before_erasure")}
          />
        </FormSection>

        {/* Both carry more duties under the Act: off, unless the DPIA covers them. */}
        <FormSection title="Only if the DPIA covers it" columns={1}>
          <SwitchRow
            title="Transfer outside India is permitted for this purpose"
            note="Only if the DPIA covers it."
            {...form.register("cross_border_permitted")}
          />
          <SwitchRow
            title="May be used for data of children"
            note="Only if the DPIA covers it."
            {...form.register("permitted_for_minors")}
          />
        </FormSection>
      </FormSections>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={busy}>
          {purpose ? "Save changes" : "Create purpose"}
        </Button>
      </DialogFooter>
    </form>
  );
}
