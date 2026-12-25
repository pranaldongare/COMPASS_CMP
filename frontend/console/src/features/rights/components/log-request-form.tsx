/**
 * Logging a request that arrived by email.
 *
 * "Dashboard · notice link · email to the DPO - all three make the same
 * record." This is the third. Verification stays pending on purpose: the DPO
 * records how identity was established as a separate act, with a reason, so
 * the record says *how* rather than only that somebody was satisfied.
 */
"use client";

import { FormError, useApiForm } from "@/components/forms";
import { FormGrid, SwitchRow } from "@/components/forms/layout";
import { DialogFooter } from "@/components/ui/dialog";
import { Button, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { REQUEST_TYPE_COPY } from "@/features/rights/components/copy";
import { useLogRequest } from "@/features/rights/mutations";
import {
  logRequestSchema,
  type LogRequestForm as LogRequestFormValues,
  type LogRequestValues,
} from "@/features/rights/schemas";
import { useToast } from "@/providers";
import type { RightsRequest, TakenRequestType } from "@/types";
import { RIGHTS_REQUEST_TYPES_TAKEN } from "@/types";

export function LogRequestForm({
  onDone,
  onCancel,
}: {
  onDone: (created: RightsRequest) => void;
  onCancel: () => void;
}) {
  const toast = useToast();
  const log = useLogRequest();
  const form = useApiForm<LogRequestValues, LogRequestFormValues>(logRequestSchema, {
    request_type: "access",
    contact: "",
    name: "",
    request_text: "",
    about_dpo: false,
  });
  const type = form.watch("request_type") as TakenRequestType;

  const submit = form.submit(async (values) => {
    const created = await log.mutateAsync({ ...values, name: values.name || null });
    toast.success(`Logged as ${created.reference}`, "The clock started on receipt. Verify identity next.");
    onDone(created);
  });

  return (
    <form method="post" onSubmit={submit} noValidate>
      <FormError message={form.formError} />
      <FormGrid>
        <Field label="Kind of request" wide required error={form.formState.errors.request_type?.message}>
          {(p) => (
            <Select {...p} value={type} onChange={(e) => form.setValue("request_type", e.target.value as TakenRequestType, { shouldValidate: true })}>
              {RIGHTS_REQUEST_TYPES_TAKEN.map((t) => (
                <option key={t} value={t}>
                  {REQUEST_TYPE_COPY[t].label} ({REQUEST_TYPE_COPY[t].section})
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Contact it came from" hint="The email or mobile on the message." required error={form.formState.errors.contact?.message}>
          {(p) => <Input {...p} {...form.register("contact")} />}
        </Field>
        <Field label="Name given" error={form.formState.errors.name?.message}>
          {(p) => <Input {...p} {...form.register("name")} />}
        </Field>
        <Field label="The request, as written" hint="Paste it as it came." required error={form.formState.errors.request_text?.message}>
          {(p) => <Textarea {...p} rows={5} {...form.register("request_text")} />}
        </Field>
        {type === "grievance" && (
          <SwitchRow title="It is about the DPO&apos;s own decisions" {...form.register("about_dpo")} />
        )}
      </FormGrid>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={log.isPending}>
          Log the request
        </Button>
      </DialogFooter>
    </form>
  );
}
