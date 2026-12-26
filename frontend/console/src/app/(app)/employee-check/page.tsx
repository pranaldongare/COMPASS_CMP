/**
 * Employee check (ADR 0046): VerifyEmail, and the organisation's email domains.
 *
 * The administrator's page. Three things on it:
 *  - **VerifyEmail**: where the organisation's call is (the platform adds
 *    /VerifyEmail), its key - stored encrypted, never shown again - and the
 *    switch. Off, nothing is asked anywhere.
 *  - **The organisation's domains**: who is checked, and who counts as inside
 *    the organisation for breach and rights tickets. One list.
 *  - **Check an address**: ask about one address now, to see the call works;
 *    nothing is recorded against any account.
 *
 * What the answer does is said on the page in plain words, because it decides
 * who may sign in: on the console a leaver, or no answer, is refused (the
 * administrator never is); on the portal nobody is refused.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CircleAlert, Trash2, XCircle } from "lucide-react";
import * as React from "react";

import { FormGrid, SwitchRow } from "@/components/forms/layout";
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
  addDomain,
  employeeCheckKeys,
  getEmployeeCheck,
  removeDomain,
  saveEmployeeCheck,
  testAddress,
  type EmployeeCheckSettings,
  type EmployeeCheckTest,
} from "@/features/employee-check/api";
import { cn, formatDateTime } from "@/lib/format";
import { useToast } from "@/providers";

function said(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "userMessage" in err
    ? (err as { userMessage: () => string }).userMessage()
    : fallback;
}

function SettingsForm({ saved }: { saved: EmployeeCheckSettings }) {
  const toast = useToast();
  const client = useQueryClient();
  const [address, setAddress] = React.useState(saved.base_url ?? "");
  const [header, setHeader] = React.useState(saved.api_key_header);
  const [key, setKey] = React.useState("");
  const [removeKey, setRemoveKey] = React.useState(false);
  const [enabled, setEnabled] = React.useState(saved.enabled);
  const [others, setOthers] = React.useState(saved.allow_other_domains);
  const [problem, setProblem] = React.useState<string | null>(null);

  const save = useMutation({
    mutationFn: saveEmployeeCheck,
    onSuccess: (now) => {
      client.setQueryData(employeeCheckKeys.settings, now);
      setKey("");
      setRemoveKey(false);
      setAddress(now.base_url ?? "");
      setHeader(now.api_key_header);
      setEnabled(now.enabled);
      setOthers(now.allow_other_domains);
      setProblem(null);
      toast.success(
        "Employee check saved",
        now.enabled ? "Switched on." : "Switched off: nothing is asked.",
      );
    },
    onError: (err) => setProblem(said(err, "Not saved. Try again in a moment.")),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (enabled && !address.trim()) {
      setProblem("Enter VerifyEmail's address before switching it on.");
      return;
    }
    save.mutate({
      base_url: address.trim() || null,
      api_key_header: header.trim() || "X-API-Key",
      enabled,
      allow_other_domains: others,
      ...(key.trim() ? { api_key: key.trim() } : removeKey ? { clear_api_key: true } : {}),
    });
  }

  return (
    <form method="post" onSubmit={submit} className="form-stack" noValidate>
      <FormGrid>
        <Field
          label="VerifyEmail address"
          hint="For example https://hr.example.internal/api"
          wide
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
        <Field
          label="API key"
          hint={
            saved.api_key_set
              ? "A key is stored. Type a new one to replace it."
              : "No key is stored. Leave this empty if VerifyEmail asks for none."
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
          hint="X-API-Key unless the organisation named another."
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
      <SwitchRow
        title="Check employees at sign-in"
        note="Off: nothing is asked."
        checked={enabled}
        onChange={(e) => setEnabled(e.target.checked)}
      />

      <SwitchRow
        title="Let staff on other domains sign in to the console"
        note="For testing only. Switch this off before production."
        checked={others}
        onChange={(e) => setOthers(e.target.checked)}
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

function Domains({ saved }: { saved: EmployeeCheckSettings }) {
  const client = useQueryClient();
  const toast = useToast();
  const [domain, setDomain] = React.useState("");
  const [problem, setProblem] = React.useState<string | null>(null);
  const put = (domains: EmployeeCheckSettings["domains"]) =>
    client.setQueryData<EmployeeCheckSettings>(employeeCheckKeys.settings, (old) =>
      old ? { ...old, domains } : old,
    );
  const add = useMutation({
    mutationFn: addDomain,
    onSuccess: (domains) => {
      put(domains);
      setDomain("");
      setProblem(null);
      toast.success("Domain added");
    },
    onError: (err) => setProblem(said(err, "Not added. Try again in a moment.")),
  });
  const remove = useMutation({
    mutationFn: removeDomain,
    onSuccess: (domains) => {
      put(domains);
      setProblem(null);
      toast.success("Domain removed");
    },
    onError: (err) => setProblem(said(err, "Not removed. Try again in a moment.")),
  });

  return (
    <div className="space-y-4">
      {saved.domains.length === 0 ? (
        <p className="text-sm text-text-muted">No domains yet.</p>
      ) : (
        <ul className="kept" aria-label="Domains">
          {saved.domains.map((d) => (
            <li key={d.domain}>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-sm text-text">{d.domain}</p>
                <p className="text-xs text-text-muted">
                  Added {formatDateTime(d.added_at)}
                  {d.added_by_name ? ` by ${d.added_by_name}` : ""}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Remove ${d.domain}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(d.domain)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        method="post"
        noValidate
        className="field-with-button"
        onSubmit={(e) => {
          e.preventDefault();
          if (domain.trim()) add.mutate(domain.trim());
        }}
      >
        <Field label="Add a domain" hint="Just the part after @.">
          {(props) => (
            <Input
              {...props}
              autoComplete="off"
              spellCheck={false}
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="company.example"
            />
          )}
        </Field>
        <Button
          type="submit"
          variant="secondary"
          disabled={add.isPending || !domain.trim()}
        >
          Add
        </Button>
      </form>
      {problem && <Alert tone="danger">{problem}</Alert>}
    </div>
  );
}

function TryAddress({ enabled }: { enabled: boolean }) {
  const [email, setEmail] = React.useState("");
  const [answer, setAnswer] = React.useState<EmployeeCheckTest | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const ask = useMutation({
    mutationFn: testAddress,
    onSuccess: (a) => {
      setAnswer(a);
      setProblem(null);
    },
    onError: (err) => {
      setAnswer(null);
      setProblem(said(err, "Could not ask. Try again in a moment."));
    },
  });
  const look = answer
    ? answer.result === "active"
      ? {
          Icon: CheckCircle2,
          cls: "border-success-border bg-success-subtle text-success-text",
        }
      : answer.result === "inactive"
        ? {
            Icon: XCircle,
            cls: "border-warning-border bg-warning-subtle text-warning-text",
          }
        : {
            Icon: CircleAlert,
            cls: "border-danger-border bg-danger-subtle text-danger-text",
          }
    : null;
  return (
    <div className="space-y-3">
      <form
        method="post"
        noValidate
        className="field-with-button"
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim()) ask.mutate(email.trim());
        }}
      >
        <Field label="Email address">
          {(props) => (
            <Input
              {...props}
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="someone@company.example"
            />
          )}
        </Field>
        <Button
          type="submit"
          variant="secondary"
          disabled={!enabled || ask.isPending || !email.trim()}
          title={enabled ? undefined : "Switch the check on first"}
        >
          {ask.isPending ? "Asking…" : "Ask VerifyEmail"}
        </Button>
      </form>
      {!enabled && (
        <p className="text-xs text-text-muted">
          Save an address and switch the check on to try it.
        </p>
      )}
      {answer && look && (
        <div
          role="status"
          className={cn("flex items-start gap-2 rounded-lg border p-3 text-sm", look.cls)}
        >
          <look.Icon className="mt-0.5 size-4 flex-none" aria-hidden="true" />
          <div>
            <p className="font-semibold">{answer.message}</p>
            {!answer.on_company_domain && (
              <p className="text-xs text-text-muted">
                This address is on none of the organisation&apos;s domains, so it would not
                be checked at sign-in.
              </p>
            )}
          </div>
        </div>
      )}
      {problem && <Alert tone="danger">{problem}</Alert>}
    </div>
  );
}

export default function EmployeeCheckPage() {
  const found = useQuery({
    queryKey: employeeCheckKeys.settings,
    queryFn: getEmployeeCheck,
  });
  return (
    <>
      <PageHeader
        title="Employee check"
        description="Whether somebody signing in on the organisation's domains is an active employee, asked of VerifyEmail."
      />
      <div className="space-y-6">
        <Alert tone="info" title="What the answer does">
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>
              <strong>Console:</strong> an inactive employee is refused, and so is everyone
              on the organisation&apos;s domains while VerifyEmail cannot be reached. The
              administrator is never checked.
            </li>
            <li>
              <strong>Portal:</strong> nobody is refused at sign-in - a former employee
              keeps their rights over their consents. Links made for employees refuse
              somebody found not active.
            </li>
          </ul>
        </Alert>
        <Card>
          <CardHeader>
            <CardTitle>VerifyEmail</CardTitle>
          </CardHeader>
          <CardBody>
            {found.isLoading ? (
              <Skeleton className="h-64" />
            ) : found.error || !found.data ? (
              <Alert tone="danger">
                {said(found.error, "The settings could not be loaded.")}
              </Alert>
            ) : (
              <SettingsForm saved={found.data} />
            )}
          </CardBody>
        </Card>
        {found.data && (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>The organisation&apos;s email domains</CardTitle>
              </CardHeader>
              <CardBody>
                <Domains saved={found.data} />
              </CardBody>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Check an address</CardTitle>
              </CardHeader>
              <CardBody>
                <TryAddress enabled={found.data.enabled} />
              </CardBody>
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
