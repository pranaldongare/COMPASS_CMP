/**
 * Nomination - section 14. Registering, and seeing whether it is usable.
 *
 * Two facts are shown more prominently than the rest, because they are the
 * ones that matter when she cannot be asked: whether the nominee has
 * accepted (a nomination he has never heard of cannot safely be acted on),
 * and which of her rights he may exercise. Revocation is one click; it is her
 * decision and it stays hers.
 */
"use client";

import Link from "next/link";
import {
  History,
  KeyRound,
  Mail,
  Phone,
  Scale,
  UserRoundCheck,
  UserRoundPlus,
  UserRoundX,
} from "lucide-react";
import * as React from "react";

import { ChosenHead, FactGrid } from "@/components/data-display/pick-list";
import { CheckboxGroup, FormError, useApiForm } from "@/components/forms";
import {
  Alert,
  Badge,
  Button,
  Field,
  Input,
  Mono,
  Skeleton,
} from "@/components/ui/primitives";
import { REQUEST_TYPE_COPY } from "@/features/rights/components/copy";
import { useNominate, useRevokeNomination } from "@/features/rights/mutations";
import { useMyNominations } from "@/features/rights/queries";
import {
  nominationSchema,
  type NominationForm as NominationFormValues,
  type NominationValues,
} from "@/features/rights/schemas";
import { formatDate } from "@/lib/format";
import { useToast } from "@/providers";
import type { Nomination } from "@/types";
import { RIGHTS_REQUEST_TYPES_TAKEN } from "@/types";

const STATUS: Record<
  Nomination["status"],
  { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }
> = {
  pending: { label: "Waiting for the nominee to accept", tone: "warning" },
  active: { label: "In place", tone: "success" },
  declined: { label: "Declined by the nominee", tone: "neutral" },
  revoked: { label: "Revoked", tone: "neutral" },
};

export function NominationCard() {
  const nominations = useMyNominations();
  const live = nominations.data?.find(
    (n) => n.status === "pending" || n.status === "active",
  );
  const past = (nominations.data ?? []).filter((n) => n !== live);

  return (
    <>
      {nominations.isLoading && <Skeleton className="h-40 rounded-xl" />}
      {nominations.error && <Alert tone="danger">{nominations.error.userMessage()}</Alert>}
      {live ? (
        <LiveNomination nomination={live} />
      ) : (
        nominations.data && (
          <section aria-label="Somebody to act for you" className="chosen chart-in">
            <ChosenHead
              icon={UserRoundPlus}
              title="Somebody to act for you"
              note="If you die or cannot act (section 14). Nothing is in effect until they accept."
            />
            <div className="chosen-body">
              <NominationForm />
            </div>
          </section>
        )
      )}
      {past.length > 0 && (
        <details className="earlier">
          <summary>
            <History aria-hidden="true" />
            Earlier nominations
          </summary>
          <ul>
            {past.map((n) => (
              <li key={n.nomination_uuid}>
                <span className="font-semibold text-text">{n.nominee_name}</span>
                <Badge tone={STATUS[n.status].tone} dot={false}>
                  {STATUS[n.status].label}
                </Badge>
                <span className="ml-auto">
                  {formatDate(n.revoked_at ?? n.declined_at ?? n.created_at)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function LiveNomination({ nomination: n }: { nomination: Nomination }) {
  const toast = useToast();
  const revoke = useRevokeNomination();

  async function end() {
    try {
      await revoke.mutateAsync(n.nomination_uuid);
      toast.success("Nomination revoked", `${n.nominee_name} can no longer act for you.`);
    } catch {
      toast.error("Could not revoke", "Nothing has changed.");
    }
  }

  return (
    <section aria-label="Somebody to act for you" className="chosen chart-in">
      <ChosenHead
        icon={UserRoundCheck}
        title={n.nominee_name}
        note="May act for you if you die or cannot act"
        state={
          <Badge tone={STATUS[n.status].tone} dot>
            {STATUS[n.status].label}
          </Badge>
        }
        actions={
          <Button variant="secondary" size="sm" loading={revoke.isPending} onClick={end}>
            <UserRoundX className="size-4" aria-hidden="true" />
            Revoke this nomination
          </Button>
        }
      />
      <div className="chosen-body space-y-5">
        <FactGrid
          facts={[
            ...(n.nominee_mobile
              ? [{ icon: Phone, label: "Mobile", value: n.nominee_mobile }]
              : []),
            ...(n.nominee_email
              ? [{ icon: Mail, label: "Email", value: n.nominee_email }]
              : []),
            {
              icon: Scale,
              label: "May ask for",
              value: n.rights.map((r) => REQUEST_TYPE_COPY[r].label).join(", "),
            },
          ]}
        />

        {n.invoked_at && (
          <Alert
            tone={n.invoked_event === "death" ? "danger" : "warning"}
            title={`${n.nominee_name} acted for you on ${formatDate(n.invoked_at)}`}
          >
            <p className="text-sm">
              {n.invoked_event === "death"
                ? "They reported that you have died. Once the Privacy Office finds that evidenced, this account is closed."
                : "They reported that you cannot act for yourself. You keep this account and can follow the request they made."}
              {n.invoked_reference && (
                <>
                  {" "}
                  Their request is <Mono>{n.invoked_reference}</Mono>, under{" "}
                  <Link
                    href="/my-requests"
                    className="text-accent-text underline underline-offset-2"
                  >
                    My requests
                  </Link>
                  .
                </>
              )}
              {n.invoked_evidenced_at &&
                ` The Privacy Office found the event evidenced on ${formatDate(n.invoked_evidenced_at)}.`}
            </p>
          </Alert>
        )}

        {n.status === "pending" ? (
          <Alert tone="warning">
            <p className="text-sm">
              Not yet usable. We have sent {n.nominee_name} a link to accept
              {n.accept_expires_at && ` - it expires on ${formatDate(n.accept_expires_at)}`}
              . A nomination they have not accepted cannot be acted on.
            </p>
          </Alert>
        ) : (
          // Shown here too: the nominee was sent it on acceptance, and this is
          // the place the nominee page tells them to ask if they lost it.
          <div className="ref-line">
            <KeyRound aria-hidden="true" />
            <span>
              Their nomination reference:{" "}
              <Mono className="font-semibold break-all text-text">{n.nomination_uuid}</Mono>
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

function NominationForm() {
  const toast = useToast();
  const nominate = useNominate();
  const form = useApiForm<NominationValues, NominationFormValues>(nominationSchema, {
    nominee_name: "",
    nominee_mobile: "",
    nominee_email: "",
    rights: [...RIGHTS_REQUEST_TYPES_TAKEN],
  });
  const rights = form.watch("rights") as string[];

  const submit = form.submit(async (values) => {
    const created = await nominate.mutateAsync(values);
    toast.success(
      "Nomination recorded",
      `We have asked ${created.nominee_name} to accept. It is not usable until they do.`,
    );
    form.reset();
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="max-w-3xl space-y-5">
      <FormError message={form.formError} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label="Their name"
          required
          error={form.formState.errors.nominee_name?.message}
        >
          {(p) => <Input {...p} autoComplete="off" {...form.register("nominee_name")} />}
        </Field>
        <Field
          label="Their mobile"
          hint="We will send the acceptance link there, and later verify them against it - not against whatever they tell us then."
          required
          error={form.formState.errors.nominee_mobile?.message}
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
          hint="Optional. The link goes here too, and they may prove either contact."
          error={form.formState.errors.nominee_email?.message}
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
      <CheckboxGroup
        label="Which of your rights they may exercise"
        hint="You can name somebody to ask for access without letting them ask for erasure."
        error={form.formState.errors.rights?.message}
        options={RIGHTS_REQUEST_TYPES_TAKEN.map((t) => ({
          value: t,
          label: `${REQUEST_TYPE_COPY[t].label} (${REQUEST_TYPE_COPY[t].section})`,
        }))}
        value={rights}
        onChange={(next) =>
          form.setValue("rights", next as NominationFormValues["rights"], {
            shouldValidate: true,
          })
        }
      />
      <Button type="submit" variant="primary" loading={nominate.isPending}>
        Nominate
      </Button>
    </form>
  );
}
