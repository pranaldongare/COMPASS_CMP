/**
 * User provisioning, editing and role change.
 *
 * Two things the form is careful about:
 *
 * - **No password field.** A provisioned account starts with a random unusable
 *   password and is activated through the reset flow. Emailing somebody an
 *   initial password puts a live credential in a mailbox and in whatever
 *   forwarded it.
 * - **Role and person type are separate controls**, because they answer
 *   different questions. `role` is authorisation; `person_type` is identity. A
 *   DPO is *also* an employee, and a change of employment status must never
 *   silently alter what somebody may do.
 *
 * A role change is its own action, not a field on the edit form, because it
 * terminates every session the user holds — that deserves a deliberate step and
 * a reason, not a checkbox somebody flips while fixing a typo in a surname.
 */
"use client";

import * as React from "react";

import { FormError, useApiForm } from "@/components/forms";
import { DialogFooter } from "@/components/ui/dialog";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { useChangeRole, useCreateUser, useOffices, useUpdateUser } from "@/features/users";
import { useEnums } from "@/features/meta";
import { useAllSources } from "@/features/registry";
import type { Office, User } from "@/types";
import { useToast } from "@/providers";
import { roleSchema, userSchema } from "@/features/users/schemas";
import {
  ProcessorPicker,
  type PickedProcessor,
} from "@/features/users/components/processors";

/* ============================================================ create / edit */

export function UserForm({ user, onDone }: { user?: User; onDone: () => void }) {
  const toast = useToast();
  const { data: enums } = useEnums();
  const create = useCreateUser();
  const update = useUpdateUser(user?.uuid ?? "");

  const form = useApiForm(userSchema, {
    full_name: user?.full_name ?? "",
    email: user?.email ?? "",
    role: user?.role ?? "dco",
    username: user?.username ?? "",
    mobile: user?.mobile ?? "",
    organization_id: user?.organization_id ?? "",
    person_type: user?.person_type ?? "employee",
    source_uuids: [] as string[],
    office_uuid: "",
  });
  const { data: offices } = useOffices();

  const role = form.watch("role");
  const sourceUuids = form.watch("source_uuids") ?? [];
  // Only the roles that can hold a source, and only the sources that match:
  // a DCO takes a third party's collection, an RCO takes the R&D team's own.
  // Both rules are the server's; mirroring them here means the wrong option is
  // absent rather than offered and then refused.
  const ownsSources = role === "dco" || role === "rco";
  // Every matching source, not the newest hundred: an older unassigned one is
  // as much theirs to take.
  const { data: sources } = useAllSources(
    { status: "active", in_house: role === "rco" },
    { enabled: ownsSources },
  );
  // The processors they collect for (0050). Sources are offered from these
  // once any is chosen; a source picked with none chosen brings its processor.
  const [processors, setProcessors] = React.useState<PickedProcessor[]>([]);
  const chosen = new Set(processors.map((p) => p.processor_uuid));
  const eligible = ownsSources
    ? (sources ?? []).filter(
        (s) => !chosen.size || (s.processor_uuid && chosen.has(s.processor_uuid)),
      )
    : [];

  // A role change clears the selection rather than carrying it: the sources a
  // DCO could own are exactly the ones an RCO could not.
  React.useEffect(() => {
    if (sourceUuids.length && !ownsSources) {
      form.setValue("source_uuids", [], { shouldDirty: true });
    }
  }, [ownsSources, sourceUuids.length, form]);
  // Third parties for a DCO, in-house teams for an RCO: a role change empties it.
  const [pickedFor, setPickedFor] = React.useState(role);
  if (pickedFor !== role) {
    setPickedFor(role);
    setProcessors([]);
  }

  const busy = create.isPending || update.isPending;

  const onSubmit = form.submit(async (values) => {
    const payload = {
      ...values,
      username: values.username || null,
      mobile: values.mobile || null,
      organization_id: values.organization_id || null,
      person_type: values.person_type || null,
      source_uuids: values.source_uuids ?? [],
      processor_uuids: ownsSources ? processors.map((p) => p.processor_uuid) : [],
      office_uuid: values.office_uuid || null,
    };

    // A number typed on somebody else's behalf is a claim about their phone, so
    // the server sends a code to it and the number signs nobody in until that
    // code comes back. Said here because an administrator who is not told will
    // read the unconfirmed badge on the register as a fault.
    const digits = (value: string | null) => (value ?? "").replace(/\D/g, "");
    const mobileChanged = digits(payload.mobile) !== digits(user?.mobile ?? "");
    const mobileNote = payload.mobile
      ? ` A code has gone to ${payload.mobile}; the number is unconfirmed until they enter it on their account page.`
      : "";

    if (user) {
      // The API accepts only name and contact here; role is a separate,
      // audited action and email is the account's identity.
      await update.mutateAsync({
        full_name: payload.full_name,
        mobile: payload.mobile,
        organization_id: payload.organization_id,
      });
      toast.success("Account updated", mobileChanged ? mobileNote.trim() : undefined);
    } else {
      await create.mutateAsync(payload);
      const sources = payload.source_uuids.length
        ? ` ${payload.source_uuids.length} data source(s) are attached.`
        : "";
      toast.success(
        "Account created",
        `An email is on its way to ${payload.email} with a code to set a password.` +
          `${sources} The account stays pending until they do.${mobileNote}`,
      );
    }
    onDone();
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate>
      <FormError message={form.formError} />

      {!user && (
        <Alert tone="info" className="mb-4">
          No password is set here. The account starts with an unusable one, and an email
          invites its owner to choose their own — so no live credential is ever sent. The
          account stays pending until they do, and you can send the invitation again from
          the register.
        </Alert>
      )}

      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Full name"
            error={form.formState.errors.full_name?.message}
            required
          >
            {(p) => <Input {...p} {...form.register("full_name")} />}
          </Field>

          <Field label="Email" error={form.formState.errors.email?.message} required>
            {(p) => (
              <Input
                {...p}
                type="email"
                {...form.register("email")}
                disabled={Boolean(user)}
              />
            )}
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Role"
            hint="Controls which pages and actions this person can access. Their person type is separate and does not change."
            error={form.formState.errors.role?.message}
            required
          >
            {(p) => (
              <Select {...p} {...form.register("role")} disabled={Boolean(user)}>
                {enums?.user_role
                  // Data subjects register through a consent link, never here;
                  // a temporary ticket holder is made by a breach ticket (S3-09).
                  ?.filter((o) => o.value !== "data_subject" && o.value !== "breach_holder")
                  .map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
              </Select>
            )}
          </Field>

          {!user && (
            <OfficeField
              offices={offices}
              error={form.formState.errors.office_uuid?.message}
              register={form.register("office_uuid")}
            />
          )}

          <Field
            label="Person type"
            hint="Identity. Separate from role, and changing it never changes permissions."
          >
            {(p) => (
              <Select {...p} {...form.register("person_type")}>
                <option value="">Not recorded</option>
                {enums?.person_type?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Username" hint="Optional sign-in alias.">
            {(p) => (
              <Input {...p} {...form.register("username")} disabled={Boolean(user)} />
            )}
          </Field>

          <Field label="Mobile">
            {(p) => (
              <Input {...p} type="tel" {...form.register("mobile")} placeholder="+91 ..." />
            )}
          </Field>

          <Field label="Organisation id">
            {(p) => <Input {...p} {...form.register("organization_id")} />}
          </Field>
        </div>

        {/* Creation here; afterwards on the account's page, under Collects for. */}
        {!user && ownsSources && (
          <ProcessorPicker
            role={role === "rco" ? "rco" : "dco"}
            value={processors}
            onChange={setProcessors}
          />
        )}

        {/* Creation only. Moving a source between people afterwards belongs on
            the source, where the consequence is visible: it moves every project
            collecting from it, and that count is worth showing. */}
        {!user && ownsSources && (
          <fieldset>
            <legend className="text-sm font-medium">Data sources</legend>
            <p className="mt-0.5 mb-2 text-xs text-text-muted">
              What this person will be accountable for. Projects collecting from any of
              these will appear in their list. Optional — sources can be attached later.
            </p>

            {!eligible.length ? (
              <Alert tone="info">
                No unassigned {role === "rco" ? "in-house" : "third-party"} data sources are
                registered yet.
              </Alert>
            ) : (
              <div className="grid max-h-52 gap-1.5 overflow-y-auto sm:grid-cols-2">
                {eligible.map((s) => (
                  <label
                    key={s.source_uuid}
                    className="grid cursor-pointer grid-cols-[auto_1fr] items-center gap-x-2 gap-y-0.5 rounded-lg border border-border px-2.5 py-2 text-sm transition-colors hover:bg-bg-inset has-[:checked]:border-accent-border has-[:checked]:bg-accent-subtle"
                  >
                    <input
                      type="checkbox"
                      checked={sourceUuids.includes(s.source_uuid)}
                      onChange={() =>
                        form.setValue(
                          "source_uuids",
                          sourceUuids.includes(s.source_uuid)
                            ? sourceUuids.filter((u) => u !== s.source_uuid)
                            : [...sourceUuids, s.source_uuid],
                          { shouldDirty: true },
                        )
                      }
                      className="size-4 rounded border-border-strong accent-[var(--accent)]"
                    />
                    <span className="block min-w-0 truncate font-medium">{s.name}</span>
                    <span className="col-start-2 truncate font-mono text-2xs text-text-subtle">
                      {s.source_code}
                      {/* Naming the current owner rather than hiding the row:
                          reassigning is legitimate, and a source that silently
                          vanished from the list would look like a bug. */}
                      {s.owner_name ? ` · currently ${s.owner_name}` : ""}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={busy}>
          {user ? "Save changes" : "Create account"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/* ============================================================== role change */

export function RoleChangeForm({ user, onDone }: { user: User; onDone: () => void }) {
  const toast = useToast();
  const { data: enums } = useEnums();
  const change = useChangeRole(user.uuid);

  const { data: offices } = useOffices();
  const form = useApiForm(roleSchema, { role: user.role, reason: "", office_uuid: "" });
  const next = form.watch("role");

  const onSubmit = form.submit(async (values) => {
    const result = await change.mutateAsync({
      role: values.role,
      reason: values.reason || undefined,
      office_uuid: values.office_uuid || null,
    });
    toast.success("Role changed", result.message ?? undefined);
    onDone();
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate>
      <FormError message={form.formError} />

      <Alert tone="warning" className="mb-4">
        Changing a role terminates every session {user.full_name} currently holds. A session
        carrying the old role&apos;s permissions must not survive the change.
      </Alert>

      <div className="space-y-4">
        <Field label="New role" error={form.formState.errors.role?.message} required>
          {(p) => (
            <Select {...p} {...form.register("role")}>
              {enums?.user_role
                ?.filter((o) => o.value !== "data_subject" && o.value !== "breach_holder")
                .map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
            </Select>
          )}
        </Field>

        <OfficeField
          offices={offices}
          error={form.formState.errors.office_uuid?.message}
          register={form.register("office_uuid")}
          keeping={user.office_name}
        />

        <Field label="Reason" hint="Recorded in the audit trail alongside the change.">
          {(p) => (
            <Textarea
              {...p}
              {...form.register("reason")}
              rows={2}
              placeholder="e.g. Moved from the collection team to the Privacy Office."
            />
          )}
        </Field>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={change.isPending}
          disabled={next === user.role}
        >
          Change role
        </Button>
      </DialogFooter>
    </form>
  );
}

/* ================================================================== office */

/**
 * The office an account works in (ADR 0032). Every role but the administrator
 * and management works in one - which, and the refusal when it is missing or not wanted, are
 * the server's; this only offers the offices it lists. `keeping` names the
 * account's office on a role change, which an empty choice leaves as it is.
 */
function OfficeField({
  offices,
  error,
  register,
  keeping,
}: {
  offices: Office[] | undefined;
  error: string | undefined;
  register: React.ComponentProps<"select">;
  keeping?: string | null;
}) {
  return (
    <Field
      label="Office"
      hint={
        keeping
          ? `Left as it is, they stay in the ${keeping}. The administrator and management work across both offices.`
          : "Every role but the administrator and management works in one office, and sees only its records."
      }
      error={error}
    >
      {(p) => (
        <Select {...p} {...register}>
          <option value="">
            {keeping ? `Keep the ${keeping}` : "No office (administrator, management)"}
          </option>
          {offices?.map((o) => (
            <option key={o.office_uuid} value={o.office_uuid}>
              {o.name}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}
