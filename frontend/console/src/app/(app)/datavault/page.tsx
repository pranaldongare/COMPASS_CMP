/**
 * DataVault connection (0070, 0071): where the platform reaches DataVault.
 *
 * The administrator's page. The addresses could not be written into the
 * code, so they are set here with the key DataVault asks for: the lookup's,
 * and the one erasures and consent changes go to. The key is stored
 * encrypted and never shown again: the page says only that one is set, and a
 * new one replaces it. Switched off, the platform calls nothing and a rights
 * request says DataVault is not set up.
 *
 * How a person, a consent, a project and a request are named in every call
 * is one switch: the numbers the console shows (the request by its
 * reference), or uuids. And consent changes go out by themselves only once
 * they are switched on here; what was on record before that is never sent.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";

import { Choice, ChoiceGroup, FormGrid, SwitchRow } from "@/components/forms/layout";
import { PageHeader } from "@/components/layout/app-shell";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Skeleton,
} from "@/components/ui/primitives";
import {
  datavaultKeys,
  getConnection,
  saveConnection,
  type DataVaultConnection,
  type DataVaultIdFormat,
} from "@/features/datavault/api";
import { formatDateTime } from "@/lib/format";
import { useToast } from "@/providers";

function said(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "userMessage" in err
    ? (err as { userMessage: () => string }).userMessage()
    : fallback;
}

function ConnectionForm({ saved }: { saved: DataVaultConnection }) {
  const toast = useToast();
  const client = useQueryClient();
  const [address, setAddress] = React.useState(saved.base_url ?? "");
  const [erasureAddress, setErasureAddress] = React.useState(saved.erasure_url ?? "");
  const [header, setHeader] = React.useState(saved.api_key_header);
  const [key, setKey] = React.useState("");
  const [removeKey, setRemoveKey] = React.useState(false);
  const [enabled, setEnabled] = React.useState(saved.enabled);
  const [idFormat, setIdFormat] = React.useState<DataVaultIdFormat>(saved.id_format);
  const [changes, setChanges] = React.useState(saved.consent_changes);
  const [problem, setProblem] = React.useState<string | null>(null);

  const save = useMutation({
    mutationFn: saveConnection,
    onSuccess: (now) => {
      client.setQueryData(datavaultKeys.connection, now);
      setKey("");
      setRemoveKey(false);
      setAddress(now.base_url ?? "");
      setErasureAddress(now.erasure_url ?? "");
      setHeader(now.api_key_header);
      setEnabled(now.enabled);
      setIdFormat(now.id_format);
      setChanges(now.consent_changes);
      setProblem(null);
      toast.success(
        "DataVault connection saved",
        now.enabled ? "Switched on." : "Switched off: nothing is called.",
      );
    },
    onError: (err) => setProblem(said(err, "Not saved. Try again in a moment.")),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (enabled && !address.trim()) {
      setProblem("Enter DataVault's address before switching it on.");
      return;
    }
    if (changes && !erasureAddress.trim()) {
      setProblem(
        "Enter the erasure address before switching consent changes on: they go there.",
      );
      return;
    }
    save.mutate({
      base_url: address.trim() || null,
      erasure_url: erasureAddress.trim() || null,
      api_key_header: header.trim() || "X-API-Key",
      enabled,
      id_format: idFormat,
      consent_changes: changes,
      ...(key.trim() ? { api_key: key.trim() } : removeKey ? { clear_api_key: true } : {}),
    });
  }

  return (
    <form method="post" onSubmit={submit} className="form-stack" noValidate>
      <FormGrid>
        <Field
          label="DataVault address"
          hint="For example https://datavault.example.internal/api"
        >
          {(props) => (
            <Input
              {...props}
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="https://"
            />
          )}
        </Field>
        <Field label="Erasure address" hint="Where erasures and consent changes go.">
          {(props) => (
            <Input
              {...props}
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={erasureAddress}
              onChange={(e) => setErasureAddress(e.target.value)}
              placeholder="https://"
            />
          )}
        </Field>
        <Field
          label="API key"
          hint={
            saved.api_key_set
              ? "A key is stored. It is not shown again; type a new one to replace it."
              : "No key is stored. Leave this empty if DataVault asks for none."
          }
        >
          {(props) => (
            <Input
              {...props}
              type="password"
              autoComplete="new-password"
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                if (e.target.value) setRemoveKey(false);
              }}
              placeholder={saved.api_key_set ? "Stored" : ""}
            />
          )}
        </Field>
        <Field
          label="Header the key is sent in"
          hint="X-API-Key unless DataVault's team named another."
        >
          {(props) => (
            <Input
              {...props}
              autoComplete="off"
              spellCheck={false}
              value={header}
              onChange={(e) => setHeader(e.target.value)}
            />
          )}
        </Field>
      </FormGrid>
      {saved.api_key_set && !key && (
        <SwitchRow
          title="Remove the stored key"
          checked={removeKey}
          onChange={(e) => setRemoveKey(e.target.checked)}
        />
      )}
      <ChoiceGroup label="How IDs are sent" columns={2}>
        <Choice
          name="datavault-id-format"
          title="Numeric IDs"
          note="The IDs the console shows, and the request's reference."
          checked={idFormat === "numeric"}
          onChange={() => setIdFormat("numeric")}
        />
        <Choice
          name="datavault-id-format"
          title="UUIDs"
          note="The platform's own identifiers."
          checked={idFormat === "uuid"}
          onChange={() => setIdFormat("uuid")}
        />
      </ChoiceGroup>
      <SwitchRow
        title="Tell DataVault of consent changes"
        note="Withdrawals, renewed consents and expiries. Never a deletion."
        checked={changes}
        onChange={(e) => setChanges(e.target.checked)}
      />
      <SwitchRow
        title="Switched on"
        note="Off: nothing is sent to DataVault."
        checked={enabled}
        onChange={(e) => setEnabled(e.target.checked)}
      />
      {problem && <Alert tone="danger">{problem}</Alert>}
      <DialogFooter>
        {saved.updated_at && (
          <span className="mr-auto text-xs text-text-muted">
            Last changed {formatDateTime(saved.updated_at)}
            {saved.updated_by_name ? ` by ${saved.updated_by_name}` : ""}
          </span>
        )}
        <Button type="submit" variant="primary" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** How the consent-change queue stands: counts and times, nothing of anybody. */
function ConsentChangeQueue({ saved }: { saved: DataVaultConnection }) {
  if (!saved.consent_changes && saved.consent_changes_waiting === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Consent changes</CardTitle>
      </CardHeader>
      <CardBody className="space-y-2 text-sm">
        <p>
          {saved.consent_changes_waiting === 0
            ? "Nothing waiting."
            : `${saved.consent_changes_waiting} waiting to be delivered.`}
          {saved.consent_changes_last_delivered_at && (
            <span className="text-text-muted">
              {" "}
              Last delivered {formatDateTime(saved.consent_changes_last_delivered_at)}.
            </span>
          )}
        </p>
        {saved.consent_changes_last_failure && saved.consent_changes_waiting > 0 && (
          <Alert tone="warning" title="The last try was not delivered">
            {saved.consent_changes_last_failure} It is tried again by itself.
          </Alert>
        )}
        {!saved.consent_changes && (
          <p className="text-xs text-text-muted">
            Switched off: nothing is sent until consent changes are switched on again.
          </p>
        )}
      </CardBody>
    </Card>
  );
}

export default function DataVaultConnectionPage() {
  const found = useQuery({ queryKey: datavaultKeys.connection, queryFn: getConnection });
  return (
    <>
      <PageHeader
        title="DataVault connection"
        description="Where the platform asks DataVault what it holds of a person, tells it to erase, and tells it of consent changes."
      />
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Connection</CardTitle>
          </CardHeader>
          <CardBody>
            {found.isLoading ? (
              <Skeleton className="h-64" />
            ) : found.error || !found.data ? (
              <Alert tone="danger">
                {said(found.error, "The connection could not be loaded.")}
              </Alert>
            ) : (
              <ConnectionForm saved={found.data} />
            )}
          </CardBody>
        </Card>
        {found.data && <ConsentChangeQueue saved={found.data} />}
      </div>
    </>
  );
}
