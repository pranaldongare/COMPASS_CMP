/**
 * Asking for something: the data principal's form, and the public one.
 *
 * The same three requests in the same words - access, erasure, a grievance
 * (DPO, 2026-10-07) - with the section of the Act beside each so she can look
 * it up. Each is about everything held about her, never one project or one
 * consent. One thing the form says out loud because people
 * get it wrong: erasure is not withdrawal. Withdrawing stops future processing
 * and is one click on her consent record; erasure is a request the Privacy
 * Office fulfils, and the DPO will confirm which she means before anything is
 * deleted.
 *
 * The public variant adds a contact. Whatever she types, the verification code
 * goes to the channel already on file - so the form says that too, because a
 * person who typed a new address and waited for a code that never came would
 * otherwise conclude the form was broken.
 *
 * Signed in, she can send documents with it (2026-10-07). They go once the
 * request is recorded, one by one; one refused does not undo the request, and
 * the toast says which and why.
 *
 * When she holds consents with both offices - the research projects' DPO
 * office and her employer's Legal office - the form asks which this is for,
 * or both; both makes one request to each, and her documents go with each
 * (0055). With one office or none, nothing is asked: the server places it. The public form takes none: nobody is known
 * until the code is confirmed, and a file from nobody is not kept.
 */
"use client";

import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";

import { FormError, useApiForm } from "@/components/forms";
import { DialogFooter } from "@/components/ui/dialog";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { attachToMyRequest, submitPublicRequest } from "@/features/rights/api";
import { REQUEST_TYPE_COPY } from "@/features/rights/components/copy";
import { DocumentPicker } from "@/features/rights/components/document-picker";
import { useMakeRequest } from "@/features/rights/mutations";
import { useMyRequestOffices } from "@/features/rights/queries";
import {
  myRequestSchema,
  publicRequestSchema,
  type MyRequestForm as MyRequestFormValues,
  type MyRequestValues,
  type PublicRequestForm as PublicRequestFormValues,
  type PublicRequestValues,
} from "@/features/rights/schemas";
import { ApiError } from "@/lib/errors";
import { useToast } from "@/providers";
import type { MyRequest, PublicRequestReceipt, TakenRequestType } from "@/types";
import { RIGHTS_REQUEST_TYPES_TAKEN } from "@/types";

function TypeSelect({
  value,
  onChange,
  inputProps,
}: {
  value: TakenRequestType;
  onChange: (next: TakenRequestType) => void;
  inputProps: Record<string, unknown>;
}) {
  return (
    <Select
      {...inputProps}
      value={value}
      onChange={(e) => onChange(e.target.value as TakenRequestType)}
    >
      {RIGHTS_REQUEST_TYPES_TAKEN.map((t) => (
        <option key={t} value={t}>
          {REQUEST_TYPE_COPY[t].label} ({REQUEST_TYPE_COPY[t].section})
        </option>
      ))}
    </Select>
  );
}

function TypeBlurb({ type }: { type: TakenRequestType }) {
  return (
    <Alert tone={type === "erasure" ? "warning" : "info"}>
      <p className="text-sm">{REQUEST_TYPE_COPY[type].blurb}</p>
    </Alert>
  );
}

/** Signed in: the session is the verification, so the clock starts on submit. */
export function MyRequestForm({
  onDone,
  initialType = "access",
}: {
  onDone: (created: MyRequest) => void;
  initialType?: TakenRequestType;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const make = useMakeRequest();
  const offices = useMyRequestOffices().data?.offices ?? [];
  const [documents, setDocuments] = React.useState<File[]>([]);
  const [sending, setSending] = React.useState(false);
  const form = useApiForm<MyRequestValues, MyRequestFormValues>(myRequestSchema, {
    request_type: initialType,
    request_text: "",
    about_dpo: false,
    office: null,
  });
  const type = form.watch("request_type") as TakenRequestType;
  const office = form.watch("office");
  const asks = offices.length > 1;

  const submit = form.submit(async (values) => {
    const created = await make.mutateAsync({ ...values, office: asks ? values.office : null });
    const made = [created, ...(created.also ?? [])];
    // The request first - its clock runs from now - then its documents, with
    // each request when she asked both offices.
    const refused: string[] = [];
    if (documents.length) {
      setSending(true);
      try {
        for (const request of made) {
          for (const file of documents) {
            try {
              await attachToMyRequest(request.request_uuid, file);
            } catch (err) {
              refused.push(
                `${file.name}: ${err instanceof ApiError ? err.userMessage() : "not accepted"}`,
              );
            }
          }
        }
      } finally {
        setSending(false);
        void qc.invalidateQueries({ queryKey: ["me"] });
      }
    }
    const sent = documents.length * made.length - refused.length;
    toast.success(
      `Recorded as ${made.map((r) => r.reference).join(" and ")}`,
      `You will hear from us by ${new Date(created.due_at).toLocaleDateString()}.` +
        (sent ? ` ${sent} document${sent === 1 ? "" : "s"} sent with it.` : ""),
    );
    if (refused.length) {
      toast.error(
        `${refused.length} document${refused.length === 1 ? " was" : "s were"} not sent`,
        `${refused.join("; ")}. Your request is recorded; send the document to the Privacy Office if it matters.`,
      );
    }
    onDone(created);
  });

  return (
    <form method="post" onSubmit={submit} noValidate>
      <FormError message={form.formError} />
      <div className="space-y-4">
        <Field label="What are you asking for" required error={form.formState.errors.request_type?.message}>
          {(p) => (
            <TypeSelect
              inputProps={p}
              value={type}
              onChange={(next) => form.setValue("request_type", next, { shouldValidate: true })}
            />
          )}
        </Field>
        <TypeBlurb type={type} />

        <p className="text-xs text-text-muted">
          A request is about everything we hold about you - every project and every consent.
        </p>

        <Field
          label="Your request"
          hint="In your own words: what you are asking for and, if it helps, which data."
          required
          error={form.formState.errors.request_text?.message}
        >
          {(p) => <Textarea {...p} rows={5} maxLength={20_000} {...form.register("request_text")} />}
        </Field>

        {asks && (
          <Field
            label="Which office is this for"
            hint="Your consents are with both. Choose both if you are not sure: each office answers for what it holds."
            required
            error={form.formState.errors.office?.message}
          >
            {(p) => (
              <Select
                {...p}
                value={office ?? ""}
                onChange={(e) =>
                  form.setValue("office", (e.target.value || null) as MyRequestValues["office"], {
                    shouldValidate: true,
                  })
                }
              >
                <option value="">Choose</option>
                {offices.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.title}
                  </option>
                ))}
                <option value="both">Both</option>
              </Select>
            )}
          </Field>
        )}

        <DocumentPicker files={documents} onChange={setDocuments} />

        {type === "grievance" && (
          <label className="tick-box">
            <input type="checkbox" className="tick" {...form.register("about_dpo")} />
            <span>
              This complaint is about the Data Protection Officer&apos;s own decisions.
              <span className="tick-note">
                It will be reviewed by somebody independent of the DPO.
              </span>
            </span>
          </label>
        )}
      </div>

      <DialogFooter>
        <Button
          type="submit"
          variant="primary"
          loading={make.isPending || sending}
          disabled={asks && !office}
        >
          Send the request
        </Button>
      </DialogFooter>
    </form>
  );
}

/** From the notice link, with no account. Neutral whatever happens. */
export function PublicRequestForm({
  onDone,
  other,
}: {
  onDone: (receipt: PublicRequestReceipt) => void;
  /** The other way on, at the far end of the button's line. */
  other?: React.ReactNode;
}) {
  const [pending, setPending] = React.useState(false);
  const form = useApiForm<PublicRequestValues, PublicRequestFormValues>(publicRequestSchema, {
    request_type: "access",
    contact: "",
    name: "",
    request_text: "",
  });
  const type = form.watch("request_type") as TakenRequestType;

  const submit = form.submit(async (values) => {
    setPending(true);
    try {
      onDone(await submitPublicRequest({ ...values, name: values.name || null }));
    } finally {
      setPending(false);
    }
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-4">
      <FormError message={form.formError} />

      <Field label="What are you asking for" required error={form.formState.errors.request_type?.message}>
        {(p) => (
          <TypeSelect
            inputProps={p}
            value={type}
            onChange={(next) => form.setValue("request_type", next, { shouldValidate: true })}
          />
        )}
      </Field>
      <TypeBlurb type={type} />

      <div className="ask-pair">
        <Field
          label="The email or mobile you registered with"
          hint="We send a verification code to the contact we already hold for you - never to a new one typed here."
          required
          error={form.formState.errors.contact?.message}
        >
          {(p) => <Input {...p} autoComplete="email" {...form.register("contact")} />}
        </Field>

        <Field label="Your name" error={form.formState.errors.name?.message}>
          {(p) => <Input {...p} autoComplete="name" {...form.register("name")} />}
        </Field>
      </div>

      <Field
        label="Your request"
        hint="In your own words: what you are asking for and, if it helps, which data."
        required
        error={form.formState.errors.request_text?.message}
      >
        {(p) => <Textarea {...p} rows={5} maxLength={20_000} {...form.register("request_text")} />}
      </Field>

      <div className="ask-foot">
        <Button type="submit" variant="primary" loading={pending}>
          Send the request
        </Button>
        {other}
      </div>
    </form>
  );
}
