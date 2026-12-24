/**
 * Breach settings (0058): who hears of a breach.
 *
 * The public link to give out; which roles are told when a report arrives on
 * it; and the addresses of the organisation's board, where its reports are
 * mailed. Kept by the administrator, the DPO and Legal. Nothing here says
 * anything about a breach, so the administrator sees none by it.
 *
 * The board's list is where every send starts (0064): whoever finalises a
 * report may leave an address out of it, or add one for it alone. A mandatory
 * address goes with every report, and cannot be taken off the list until it
 * is optional again. Every change to the list is mailed to the DPO and the
 * Legal PoC, so the server refuses one it cannot tell them of.
 *
 * The escalation list is another list (0073): management, mailed when a
 * report from the public link has waited half an hour and neither office has
 * claimed or dismissed it. It is not the organisation's board.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, ExternalLink, Trash2 } from "lucide-react";
import * as React from "react";

import { PageHeader } from "@/components/layout/app-shell";
import { useConfirm } from "@/components/ui/confirm";
import { Th } from "@/components/data-display/column-head";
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
  Table,
  Td,
  Tr,
} from "@/components/ui/primitives";
import {
  addBoardRecipient,
  addEscalationRecipient,
  getBreachSettings,
  removeBoardRecipient,
  removeEscalationRecipient,
  setBoardRecipientMandatory,
  setIntakeRoles,
} from "@/features/breach/api";
import { BoardAddressForm, type BoardAddress } from "@/features/breach/components/board-picker";
import { messageOf } from "@/features/breach/components/record-breach";
import { copyText } from "@/lib/browser";
import { isApiError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { keys } from "@/lib/query";
import { useToast } from "@/providers";
import type { BreachSettings } from "@/types";

function PublicLink({ link }: { link: string }) {
  const toast = useToast();
  async function copy() {
    // `copyText`, not `navigator.clipboard`: the browser leaves that out when
    // the console is opened over plain http by address, and the button then
    // copied nothing (2026-11-16).
    if (await copyText(link)) toast.success("Link copied", "The reporting link is on the clipboard.");
    else toast.error("Not copied", "The browser refused. Select the link and copy it yourself.");
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>The public link</CardTitle>
        <p className="mt-1 text-xs text-text-muted">
          Anyone can report a breach here, with no account, once they have confirmed their email address. Put it wherever
          people will look for it: the intranet, a notice, a staff handbook.
        </p>
      </CardHeader>
      <CardBody className="flex flex-wrap items-center gap-2">
        {/* A read-only field, so the link can be selected in one click and
            copied by hand where the button is refused. */}
        <input
          readOnly
          aria-label="The public reporting link"
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 rounded-md border border-border bg-bg-inset px-3 py-2 font-mono text-sm"
        />
        <Button variant="secondary" size="sm" onClick={copy}>
          <Copy className="size-4" />
          Copy link
        </Button>
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm text-accent-text underline underline-offset-2"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          Open
        </a>
      </CardBody>
    </Card>
  );
}

function WhoIsTold({ settings }: { settings: BreachSettings }) {
  const toast = useToast();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (roles: string[]) => setIntakeRoles(roles),
    onSuccess: (fresh) => qc.setQueryData(keys.breach.settings(), fresh),
  });
  async function toggle(role: string, on: boolean) {
    const next = on ? [...settings.intake_roles, role] : settings.intake_roles.filter((r) => r !== role);
    try {
      await save.mutateAsync(next);
    } catch (err) {
      toast.error("Not saved", messageOf(err, "The server refused."));
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Who is told when a report arrives</CardTitle>
        <p className="mt-1 text-xs text-text-muted">
          Every active account in these roles is mailed that a report has arrived. The mail does not say what was
          reported. Only the DPO and the Legal PoC can read a report and act on it, so they are always told.
        </p>
      </CardHeader>
      <CardBody className="grid gap-2 sm:grid-cols-2">
        {settings.roles.map((r) => {
          const officer = settings.officers.includes(r.role);
          return (
            <label key={r.role} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-[var(--accent)]"
                checked={officer || settings.intake_roles.includes(r.role)}
                disabled={officer || save.isPending}
                onChange={(e) => toggle(r.role, e.target.checked)}
              />
              {r.title}
            </label>
          );
        })}
      </CardBody>
    </Card>
  );
}

/** What every change to the board's list sets going. */
const TOLD = "The DPO and the Legal PoC are mailed about the change.";

/** Why a change to the list did not happen. The API client says only
 *  "something went wrong" of a 503, which would leave nobody knowing to wait.
 *  A 503 here has two causes, told apart only by the server's own words, which
 *  are not for the page: the mail the officers are sent of every change, and
 *  the key service that seals an address. So the sentence is true of both. */
function refusal(err: unknown): string {
  if (isApiError(err) && err.status === 503) {
    return "Not changed: a service it needs did not answer just now. Try again in a moment.";
  }
  return messageOf(err, "The server refused.");
}

function BoardList({ settings }: { settings: BreachSettings }) {
  const toast = useToast();
  const asking = useConfirm();
  const qc = useQueryClient();
  const stored = (fresh: BreachSettings) => qc.setQueryData(keys.breach.settings(), fresh);
  // A refusal may say the page is behind the list (gone, already there,
  // mandatory since it was read): read it again, so what is shown is what the
  // server refused against.
  const reread = () => void qc.invalidateQueries({ queryKey: keys.breach.settings() });
  const add = useMutation({
    mutationFn: (person: BoardAddress) =>
      addBoardRecipient({ full_name: person.full_name || null, email: person.email }),
    onSuccess: stored,
  });
  const remove = useMutation({ mutationFn: removeBoardRecipient, onSuccess: stored });
  const mark = useMutation({
    mutationFn: ({ uuid, on }: { uuid: string; on: boolean }) => setBoardRecipientMandatory(uuid, on),
    onSuccess: stored,
  });
  const anyMandatory = settings.board_recipients.some((r) => r.mandatory);

  async function save(person: BoardAddress) {
    try {
      await add.mutateAsync(person);
      toast.success("Added to the list", TOLD);
      return true;
    } catch (err) {
      toast.error("Not added", refusal(err));
      reread();
      return false;
    }
  }
  async function takeOff(uuid: string, email: string) {
    // The list is who every report to the board goes to (2026-11-12): asked first.
    if (
      !(await asking.ask({
        title: `Remove ${email} from the board's list?`,
        consequence: `Reports to the organisation's board no longer go to this address, and a report still on its way to it is stopped. ${TOLD}`,
        confirmLabel: "Remove from the list",
        tone: "danger",
      }))
    )
      return;
    try {
      await remove.mutateAsync(uuid);
      toast.success("Removed from the list", TOLD);
    } catch (err) {
      toast.error("Not removed", refusal(err));
      reread();
    }
  }
  async function toggle(uuid: string, on: boolean) {
    const before = settings.board_recipients.find((r) => r.recipient_uuid === uuid);
    try {
      const fresh = await mark.mutateAsync({ uuid, on });
      const after = fresh.board_recipients.find((r) => r.recipient_uuid === uuid);
      // Unchanged, the server records nothing and tells nobody: the mark the
      // row carried when this page read it is the mark it still carries.
      if (before && after && after.mandatory_changed_at === before.mandatory_changed_at) {
        toast.info(on ? "Already mandatory" : "Already optional", "Nothing changed, so nobody was mailed.");
      } else {
        toast.success(on ? "Marked mandatory" : "No longer mandatory", TOLD);
      }
    } catch (err) {
      toast.error("Not changed", refusal(err));
      reread();
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>The organisation&apos;s board</CardTitle>
        <p className="mt-1 text-xs text-text-muted">
          Every report to the organisation&apos;s board goes to these addresses, and so does the word that a report for
          the DPDP Board or CERT-In has been finalised. Whoever finalises a report may leave an address out of that one
          report, or add another for it alone. A mandatory address goes with every report and cannot be left out or
          removed until it is made optional. Every change to this list is mailed to the DPO and the Legal PoC.
        </p>
      </CardHeader>
      <CardBody className="space-y-4">
        {settings.board_recipients.length === 0 ? (
          <Alert tone="warning" title="Nobody is on the list">
            No report can be sent until somebody is, unless an address is added when it is finalised.
          </Alert>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Mail ID</Th>
                <Th>Added</Th>
                <Th>Mandatory</Th>
                {/* Relative, or the hidden word widens the page on a phone. */}
                <Th className="relative">
                  <span className="sr-only">Remove</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {settings.board_recipients.map((r) => (
                <Tr key={r.recipient_uuid}>
                  <Td>{r.full_name ?? <span className="text-text-subtle">No name</span>}</Td>
                  <Td className="text-sm break-all">{r.email}</Td>
                  <Td className="text-sm">
                    {formatDateTime(r.added_at)}
                    {r.added_by_name && <span className="block text-xs text-text-subtle">{r.added_by_name}</span>}
                  </Td>
                  <Td>
                    <input
                      type="checkbox"
                      className="size-4 accent-[var(--accent)]"
                      aria-label={`Mandatory: ${r.email}`}
                      checked={r.mandatory}
                      // One press at a time per row: the box shows the server's answer.
                      disabled={mark.isPending && mark.variables?.uuid === r.recipient_uuid}
                      onChange={(e) => toggle(r.recipient_uuid, e.target.checked)}
                    />
                    {r.mandatory && r.mandatory_changed_at && (
                      <span className="block text-xs text-text-subtle">
                        {formatDateTime(r.mandatory_changed_at)}
                        {r.mandatory_changed_by_name && <> · {r.mandatory_changed_by_name}</>}
                      </span>
                    )}
                  </Td>
                  <Td className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove ${r.email}`}
                      disabled={r.mandatory}
                      title={r.mandatory ? "Make it optional before removing it" : undefined}
                      loading={remove.isPending && remove.variables === r.recipient_uuid}
                      onClick={() => takeOff(r.recipient_uuid, r.email)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        {anyMandatory && (
          <p className="text-xs text-text-subtle">A mandatory address cannot be removed. Untick Mandatory first.</p>
        )}
        <BoardAddressForm submitLabel="Add" pending={add.isPending} onAdd={save} />
        {asking.dialog}
      </CardBody>
    </Card>
  );
}

/** Management, told when nobody has taken a report up (0073). Its own list:
 *  being on the organisation's board puts nobody here, or the other way. */
function EscalationList({ settings }: { settings: BreachSettings }) {
  const toast = useToast();
  const asking = useConfirm();
  const qc = useQueryClient();
  const stored = (fresh: BreachSettings) => qc.setQueryData(keys.breach.settings(), fresh);
  const reread = () => void qc.invalidateQueries({ queryKey: keys.breach.settings() });
  const add = useMutation({ mutationFn: addEscalationRecipient, onSuccess: stored });
  const remove = useMutation({ mutationFn: removeEscalationRecipient, onSuccess: stored });
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const minutes = settings.escalate_after_minutes;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const address = email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
      setError("Enter an email address");
      return;
    }
    setError(null);
    try {
      await add.mutateAsync({ full_name: name.trim() || null, email: address });
      toast.success("Added to the escalation list");
      setName("");
      setEmail("");
    } catch (err) {
      toast.error("Not added", refusal(err));
      reread();
    }
  }
  async function takeOff(uuid: string, address: string) {
    if (
      !(await asking.ask({
        title: `Remove ${address} from the escalation list?`,
        consequence: "This address is no longer mailed when a reported incident waits without an office taking it up.",
        confirmLabel: "Remove from the list",
        tone: "danger",
      }))
    )
      return;
    try {
      await remove.mutateAsync(uuid);
      toast.success("Removed from the escalation list");
    } catch (err) {
      toast.error("Not removed", refusal(err));
      reread();
    }
  }
  return (
    <Card data-testid="escalation-list">
      <CardHeader>
        <CardTitle>Escalation to management</CardTitle>
        <p className="mt-1 text-xs text-text-muted">
          When an incident reported through the public link has waited {minutes} minutes and neither the DPO nor Legal
          has claimed or dismissed it, these addresses are mailed, once per report. The mail gives the reference and how
          long it has waited, and nothing of what was reported. This list is separate from the organisation&apos;s
          board.
        </p>
      </CardHeader>
      <CardBody className="space-y-4">
        {settings.escalation_recipients.length === 0 ? (
          <Alert tone="warning" title="Nobody is on the escalation list">
            Nothing is escalated until somebody is.
          </Alert>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Mail ID</Th>
                <Th>Added</Th>
                <Th className="relative">
                  <span className="sr-only">Remove</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {settings.escalation_recipients.map((r) => (
                <Tr key={r.recipient_uuid}>
                  <Td>{r.full_name ?? <span className="text-text-subtle">No name</span>}</Td>
                  <Td className="text-sm break-all">{r.email}</Td>
                  <Td className="text-sm">
                    {formatDateTime(r.added_at)}
                    {r.added_by_name && <span className="block text-xs text-text-subtle">{r.added_by_name}</span>}
                  </Td>
                  <Td className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove ${r.email} from the escalation list`}
                      loading={remove.isPending && remove.variables === r.recipient_uuid}
                      onClick={() => takeOff(r.recipient_uuid, r.email)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <form method="post" noValidate className="grid items-start gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={submit}>
          <Field label="Manager's name" hint="Optional">
            {(p) => <Input {...p} value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label="Escalation mail ID" required error={error ?? undefined}>
            {(p) => (
              <Input
                {...p}
                type="email"
                value={email}
                maxLength={255}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
              />
            )}
          </Field>
          <div className="sm:pt-6">
            <Button type="submit" variant="secondary" loading={add.isPending}>
              Add to escalation
            </Button>
          </div>
        </form>
        {asking.dialog}
      </CardBody>
    </Card>
  );
}

export default function BreachSettingsPage() {
  const query = useQuery({ queryKey: keys.breach.settings(), queryFn: getBreachSettings });
  return (
    <>
      <PageHeader
        title="Breach settings"
        description="Who hears of a breach, and how. Kept by the administrator, the DPO and Legal."
      />
      {query.isLoading && <Skeleton className="h-96" />}
      {query.error && (
        <Alert tone="danger" title="Could not load the settings">
          {query.error.message}
        </Alert>
      )}
      {query.data && (
        <div className="space-y-6">
          <PublicLink link={query.data.report_link} />
          <WhoIsTold settings={query.data} />
          <EscalationList settings={query.data} />
          <BoardList settings={query.data} />
        </div>
      )}
    </>
  );
}
