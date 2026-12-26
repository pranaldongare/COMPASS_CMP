/**
 * The cards on one breach: its duties and their clocks, validation, the
 * assessment, and closing or reopening it.
 *
 * Every control renders the server's answer. Which duties exist, when each is
 * due and whether the breach may close all come back on the breach itself; a
 * refused action shows the server's sentence. A duty is completed by its
 * report (0059), on the Reports tab, never here: the only way to a regulator's
 * duty is through the proof that it was sent.
 */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarClock,
  CalendarPlus,
  Check,
  CircleSlash,
  Clock,
  FileText,
  ListChecks,
  Lock,
  Plus,
  RotateCcw,
  Scale,
  ShieldCheck,
  ShieldOff,
  Trash2,
} from "lucide-react";
import * as React from "react";

import { FormGrid } from "@/components/forms/layout";
import { Row, Rows, Section } from "@/components/layout/record-body";
import { useConfirm } from "@/components/ui/confirm";
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogFooter,
} from "@/components/ui/dialog";

import { Button, Card, CardBody, CardHeader, CardTitle, DescriptionItem, DescriptionList, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { assessBreach, determineBreach, extendReport, markCertIn, setAsideCertIn, transitionBreach } from "@/features/breach/api";
import { DutyStateBadge, OUTCOME_COPY, clockText } from "@/features/breach/components/copy";
import { instant, messageOf } from "@/features/breach/components/record-breach";
import { NotifyBoardButton } from "@/features/breach/components/reports-card";
import { cn, formatDateTime } from "@/lib/format";
import { keys } from "@/lib/query";
import { useToast } from "@/providers";
import { nowLocal } from "@/lib/dates";
import type {
  Breach,
  BreachAssessmentFacts,
  BreachCategory,
  BreachDuty,
  BreachOutcome,
} from "@/types";

/** One write against a breach: the server answers with the breach, which
 *  replaces the cached copy, and the register is told to refetch. */
function useBreachWrite<A>(breach: Breach, fn: (uuid: string, args: A) => Promise<Breach>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: A) => fn(breach.breach_uuid, args),
    onSuccess: (fresh) => {
      qc.setQueryData(keys.breach.detail(breach.breach_uuid), fresh);
      void qc.invalidateQueries({ queryKey: keys.breach.detail(breach.breach_uuid) });
      void qc.invalidateQueries({ queryKey: ["breaches"] });
    },
  });
}

/* ------------------------------------------------------------------ duties */

function ExtensionDialog({ breach, onClose }: { breach: Breach; onClose: () => void }) {
  const toast = useToast();
  const [asked, setAsked] = React.useState("");
  const [until, setUntil] = React.useState("");
  const [reference, setReference] = React.useState("");
  const write = useBreachWrite(breach, (uuid, a: { requested_at: string; allowed_until: string }) =>
    extendReport(uuid, { ...a, reference: reference.trim() || null }),
  );
  const requestedAt = instant(asked);
  const allowedUntil = instant(until);
  async function save() {
    if (!requestedAt || !allowedUntil) return;
    try {
      await write.mutateAsync({ requested_at: requestedAt, allowed_until: allowedUntil });
      toast.success("Extension recorded", "The detailed report is now due on the date the Board allowed.");
      onClose();
    } catch (err) {
      toast.error("Not recorded", messageOf(err, "The server refused."));
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        icon={CalendarClock}
        title="Record a Board extension"
        description="Rule 7(2)(b). It moves the detailed report's date only."
      >
        <FormGrid>
          <Field label="Requested at" required>
            {(p) => <Input {...p} type="datetime-local" value={asked} max={nowLocal()} onChange={(e) => setAsked(e.target.value)} />}
          </Field>
          <Field label="Extended until" required>
            {(p) => <Input {...p} type="datetime-local" value={until} min={asked || undefined} onChange={(e) => setUntil(e.target.value)} />}
          </Field>
          <Field label="Board reference" hint="Optional" wide>
            {(p) => <Input {...p} value={reference} maxLength={200} onChange={(e) => setReference(e.target.value)} />}
          </Field>
        </FormGrid>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!requestedAt || !allowedUntil} loading={write.isPending} onClick={save}>
            Record the extension
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A CERT-In mark that was a mistake, set aside with a reason whatever
 *  validation says: CERT-In stands on its own test, so validation neither
 *  allows this nor stands in its way. The server still refuses a duty done or
 *  a report filed. */
function CertInSetAsideDialog({ breach, onClose }: { breach: Breach; onClose: () => void }) {
  const toast = useToast();
  const [reason, setReason] = React.useState("");
  const write = useBreachWrite(breach, (uuid, why: string) => setAsideCertIn(uuid, why));
  async function save() {
    try {
      await write.mutateAsync(reason.trim());
      toast.success("CERT-In set aside", "Nobody was mailed. The reason is kept with the duty.");
      onClose();
    } catch (err) {
      toast.error("Not set aside", messageOf(err, "The server refused."));
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        icon={ShieldOff}
        title="Not reportable to CERT-In"
        description="The CERT-In duty stops running, whatever validation says, and no longer holds up closing the incident. It mails nobody. A report to CERT-In still waiting for a yes to be mailed to the board is not mailed while it stays set aside. You can mark it again later, on the same clock."
      >
        <div className="space-y-3">
          <Field label="Reason it is not reportable" hint="Kept with the duty" required>
            {(p) => (
              <Textarea {...p} rows={3} maxLength={8000} value={reason} onChange={(e) => setReason(e.target.value)} />
            )}
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!reason.trim()} loading={write.isPending} onClick={save}>
              Mark as not reportable
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Why a duty was set aside, where somebody said. A No sets the DPDP duties
 *  aside with no words of its own; those are on the validation. */
const setAsideBecause = (d: BreachDuty) => d.events.filter((e) => e.kind === "not_applicable").at(-1)?.note;

export function DutiesCard({ breach }: { breach: Breach }) {
  const toast = useToast();
  const [extending, setExtending] = React.useState(false);
  const [settingAside, setSettingAside] = React.useState(false);
  const certIn = useBreachWrite(breach, (uuid, _: void) => markCertIn(uuid));
  const open = breach.status === "open";
  const certInDuty = breach.obligations.find((d) => d.duty === "cert_in");
  // Set aside, it can be marked again.
  const mayMark = certInDuty === undefined || certInDuty.state === "not_applicable";

  async function mark() {
    try {
      await certIn.mutateAsync();
      toast.success(
        certInDuty ? "CERT-In duty reinstated" : "CERT-In duty created",
        "Due six hours from when it was first noticed.",
      );
    } catch (err) {
      toast.error("Not marked", messageOf(err, "The server refused."));
    }
  }

  return (
    <Section
      icon={ListChecks}
      title="Duties"
      open
      actions={
        breach.without_delay_target_hours !== null && (
          <p className="text-xs text-text-muted">
            Internal target for “without delay”: {breach.without_delay_target_hours} hours
          </p>
        )
      }
    >
        {breach.obligations.length === 0 ? (
          <p className="rb-nothing is-left">
            <span>
            No duty yet. A validation of yes records it as a personal data breach and creates the organisation&apos;s
            board and DPDP duties (<a href="#validation" className="font-medium text-accent-text hover:underline">record the validation</a>);
            marking a reportable cyber incident creates CERT-In.
            </span>
          </p>
        ) : (
          <Rows facts={2}>
            {breach.obligations.map((d) => (
              <Row
                key={d.obligation_uuid}
                icon={d.state === "done" ? Check : d.state === "not_applicable" ? CircleSlash : Clock}
                title={d.label}
                line={d.basis}
                facts={[
                  {
                    label: "Due",
                    value: `${d.due_at ? formatDateTime(d.due_at) : "Without delay"}${
                      d.extended_until ? ", extended by the Board" : ""
                    }`,
                  },
                  d.state === "done"
                    ? { label: "Completed", value: formatDateTime(d.completed_at) }
                    : { label: "Clock", value: clockText(d.state, d.clock) || "—" },
                ]}
                status={<DutyStateBadge duty={d} />}
                // Whatever the duty's state: the button says what it offers, and a
                // change of duty must not take an open editor with it.
                actions={
                  d.duty === "org_board" ? (
                    <NotifyBoardButton breach={breach} />
                  ) : (
                    open &&
                    d.state === "outstanding" &&
                    d.duty !== "principals" && (
                      <>
                        <Button variant="secondary" size="sm" asChild>
                          <a href="#reports">
                            <FileText className="size-4" />
                            Open the report
                          </a>
                        </Button>
                        {d.duty === "board_report" && (
                          <Button variant="ghost" size="sm" onClick={() => setExtending(true)}>
                            <CalendarPlus className="size-4" />
                            Extension
                          </Button>
                        )}
                        {d.duty === "cert_in" && (
                          <Button variant="ghost" size="sm" onClick={() => setSettingAside(true)}>
                            <CircleSlash className="size-4" />
                            Not reportable to CERT-In
                          </Button>
                        )}
                      </>
                    )
                  )
                }
              >
                {d.state === "done" && (d.reported_to || d.reference)
                  ? [d.reported_to, d.reference].filter(Boolean).join(" · ")
                  : d.state === "not_applicable" && setAsideBecause(d)
                    ? setAsideBecause(d)
                    : open && d.state === "outstanding" && d.duty === "principals"
                      ? "Completes when every notice is delivered"
                      : null}
              </Row>
            ))}
          </Rows>
        )}
        {open && mayMark && (
          <div className="rb-ask">
            <span>
              Is this a reportable cyber incident under the CERT-In Directions? CERT-In stands on its own test, apart
              from the DPDP validation.
            </span>
            <Button variant="secondary" size="sm" loading={certIn.isPending} onClick={mark}>
              <AlertTriangle className="size-4" />
              Mark reportable to CERT-In
            </Button>
          </div>
        )}
      {extending && <ExtensionDialog breach={breach} onClose={() => setExtending(false)} />}
      {settingAside && <CertInSetAsideDialog breach={breach} onClose={() => setSettingAside(false)} />}
    </Section>
  );
}

/* ------------------------------------------------------------ determination */

/** The duties a yes found already done: set aside by a no, and done now from
 *  the work done meanwhile (the board reached by mail, a report to the DPDP
 *  Board recorded as sent; never the notice to the people affected). The
 *  server does it; this only names what changed, by comparing the breach
 *  before the yes with the breach after it. */
function doneWhileAside(before: Breach, after: Breach): string[] {
  const was = new Map(before.obligations.map((d) => [d.duty, d.state]));
  return after.obligations
    .filter((d) => d.state === "done" && was.get(d.duty) === "not_applicable")
    .map((d) => d.label);
}

export function DeterminationCard({ breach }: { breach: Breach }) {
  const toast = useToast();
  const [outcome, setOutcome] = React.useState<BreachOutcome>("yes");
  const recorded = breach.breach_reference !== null;
  const [reasoning, setReasoning] = React.useState("");
  const [aware, setAware] = React.useState("");
  const write = useBreachWrite(
    breach,
    (uuid, a: { outcome: BreachOutcome; reasoning: string; became_aware_at: string | null }) =>
      determineBreach(uuid, a),
  );
  const awareAt = instant(aware);
  const ready = reasoning.trim() !== "" && (outcome !== "yes" || awareAt !== null);
  // A Yes cannot be taken back - the breach reference is issued once - and it
  // starts the clocks and may mail the board: asked first (2026-11-12).
  const asking = useConfirm();

  async function save() {
    if (outcome === "yes") {
      const held =
        " If a report to CERT-In was finalised earlier and is held, it is emailed now to the board addresses chosen for it.";
      const agreed = await asking.ask(
        recorded
          ? {
              title: "Record the validation as Yes?",
              consequence: `The DPDP duties stand again from this validation.${held}`,
              confirmLabel: "Record the validation",
            }
          : {
              title: "Record this incident as a personal data breach?",
              consequence: `It is given its breach reference, once and for good, and the DPDP duties start now: the organisation's board within 30 minutes, the Data Protection Board and the people affected without delay.${held}`,
              confirmLabel: "Record as a breach",
            },
      );
      if (!agreed) return;
    }
    try {
      const fresh = await write.mutateAsync({
        outcome,
        reasoning: reasoning.trim(),
        became_aware_at: outcome === "yes" ? awareAt : null,
      });
      setReasoning("");
      setAware("");
      const found = outcome === "yes" ? doneWhileAside(breach, fresh) : [];
      const already =
        found.length > 0 ? ` Done while it was set aside, so done now: ${found.join("; ")}. Nobody was mailed.` : "";
      // The first yes records the breach and issues its number; say so.
      if (!recorded && fresh.breach_reference) {
        toast.success(
          `Recorded as ${fresh.breach_reference}`,
          `The DPDP duties have started, and the organisation's board has 30 minutes.${already}`,
        );
      } else {
        toast.success("Validation recorded", already ? `${OUTCOME_COPY[outcome]}.${already}` : OUTCOME_COPY[outcome]);
      }
    } catch (err) {
      toast.error("Not recorded", messageOf(err, "The server refused."));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="size-4" aria-hidden="true" />
          Validation - is it a personal data breach under s.2(u)?
        </CardTitle>
        <p className="mt-1 text-xs text-text-muted">The first yes starts the DPDP duties, with 30 minutes to tell the organisation&apos;s board. A no sets them aside and leaves the CERT-In duty as it is.</p>
        {/* Only where it applies: a no has set the duties aside, and a yes is next. */}
        {breach.determination === "no" && recorded && (
          <p className="mt-1 text-xs text-text-muted">
            A yes brings them back. That yes finds done only the duty to tell the organisation&apos;s board, if a report
            to it reached somebody meanwhile (one still sending is passed over), and the reports to the DPDP Board
            recorded as sent meanwhile. The notice to the people affected is not done by it: send it again from People
            &amp; notices.
          </p>
        )}
      </CardHeader>
      <CardBody className="space-y-4">
        {breach.determinations.length > 0 ? (
          <ol className="space-y-2 text-sm">
            {[...breach.determinations].reverse().map((d, i) => (
              <li key={d.determination_uuid} className={cn("form-box is-plain", i > 0 && "opacity-70")}>
                <span className="font-medium">{OUTCOME_COPY[d.outcome]}</span>
                {d.became_aware_at && (
                  <span className="text-text-muted"> · aware {formatDateTime(d.became_aware_at)}</span>
                )}
                <span className="block text-xs text-text-subtle">
                  {formatDateTime(d.determined_at)} · {d.determined_by_name}
                  {i > 0 && " · superseded"}
                </span>
                <p className="mt-1 whitespace-pre-wrap">{d.reasoning}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-text-muted">
            {breach.obligations.some((d) => d.state === "outstanding")
              ? "Still validating. The clocks already running keep running."
              : "Still validating. No clock is running yet."}
          </p>
        )}
        {breach.status === "open" && (
          <div className="form-stack border-t border-border pt-4">
            <FormGrid>
              <Field label="Validation" required wide={outcome !== "yes"}>
                {(p) => (
                  <Select {...p} value={outcome} onChange={(e) => setOutcome(e.target.value as BreachOutcome)}>
                    <option value="yes">
                      {recorded ? OUTCOME_COPY.yes : "Yes, record it as a personal data breach"}
                    </option>
                    <option value="no">{OUTCOME_COPY.no}</option>
                    <option value="pending">{OUTCOME_COPY.pending}</option>
                  </Select>
                )}
              </Field>
              {outcome === "yes" && (
                <Field label="Became aware at" hint="Starts every DPDP clock" required>
                  {(p) => <Input {...p} type="datetime-local" value={aware} max={nowLocal()} onChange={(e) => setAware(e.target.value)} />}
                </Field>
              )}
            </FormGrid>
            <Field label="Reasoning" required>
              {(p) => <Textarea {...p} value={reasoning} onChange={(e) => setReasoning(e.target.value)} />}
            </Field>
            <DialogFooter>
              <Button variant="primary" disabled={!ready} loading={write.isPending} onClick={save}>
                Record the validation
              </Button>
            </DialogFooter>
          </div>
        )}
        {asking.dialog}
      </CardBody>
    </Card>
  );
}

/* --------------------------------------------------------------- assessment */

const FACTS: Array<{ key: keyof BreachAssessmentFacts; label: string; basis: string; sealed?: boolean }> = [
  { key: "nature_extent", label: "Nature and extent", basis: "7(1)(a), 7(2)(a)" },
  { key: "likely_impact", label: "Likely impact", basis: "7(2)(a)" },
  { key: "consequences", label: "Consequences likely for the people affected", basis: "7(1)(b)" },
  { key: "circumstances", label: "Events, circumstances and reasons", basis: "7(2)(b)(ii)" },
  { key: "mitigation", label: "Mitigation implemented, under way or proposed", basis: "7(1)(c), 7(2)(b)(iii)" },
  { key: "protective_steps", label: "What people can do to protect themselves", basis: "7(1)(d)" },
  { key: "caused_by_findings", label: "Findings on who caused it", basis: "7(2)(b)(iv)", sealed: true },
  { key: "remedial_measures", label: "Remedial measures against recurrence", basis: "7(2)(b)(v)" },
  { key: "contact_point", label: "Who answers people's questions", basis: "7(1)(e)" },
];

function emptyFacts(from: BreachAssessmentFacts | null): Record<keyof BreachAssessmentFacts, string> {
  return Object.fromEntries(FACTS.map((f) => [f.key, from?.[f.key] ?? ""])) as Record<
    keyof BreachAssessmentFacts,
    string
  >;
}

function CategoriesEditor({
  value,
  onChange,
}: {
  value: BreachCategory[];
  onChange: (next: BreachCategory[]) => void;
}) {
  const set = (i: number, patch: Partial<BreachCategory>) =>
    onChange(value.map((c, j) => (j === i ? { ...c, ...patch, key_exposed: (patch.sealed ?? c.sealed) ? (patch.key_exposed ?? c.key_exposed) : false } : c)));
  return (
    <fieldset className="field is-wide">
      <legend className="field-label">Data categories exposed</legend>
      <div className="grid gap-2.5">
        {value.map((c, i) => (
          <div key={i} className="form-line">
            <Input
              aria-label="Category"
              placeholder="Category"
              value={c.category}
              onChange={(e) => set(i, { category: e.target.value })}
            />
            <label className="form-tick">
              <input type="checkbox" checked={c.sealed} onChange={(e) => set(i, { sealed: e.target.checked })} />
              Sealed
            </label>
            <label className="form-tick">
              <input
                type="checkbox"
                checked={c.key_exposed}
                disabled={!c.sealed}
                onChange={(e) => set(i, { key_exposed: e.target.checked })}
              />
              Key exposed
            </label>
            <Button variant="ghost" size="sm" aria-label="Remove category" onClick={() => onChange(value.filter((_, j) => j !== i))}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
        <Button
          variant="secondary"
          size="sm"
          className="justify-self-start"
          onClick={() => onChange([...value, { category: "", sealed: false, key_exposed: false }])}
        >
          <Plus className="size-4" />
          Add a category
        </Button>
      </div>
      <p className="field-hint">One row each: whether its values were sealed, and whether the key was exposed.</p>
    </fieldset>
  );
}

export function AssessmentCard({ breach }: { breach: Breach }) {
  const toast = useToast();
  const latest = breach.assessment;
  const [editing, setEditing] = React.useState(false);
  const [facts, setFacts] = React.useState(() => emptyFacts(latest));
  const [categories, setCategories] = React.useState<BreachCategory[]>(latest?.categories ?? []);
  const [began, setBegan] = React.useState("");
  const write = useBreachWrite(breach, (uuid, _: void) =>
    assessBreach(uuid, {
      ...Object.fromEntries(Object.entries(facts).map(([k, v]) => [k, v.trim() || null])),
      began_at: instant(began),
      categories: categories.filter((c) => c.category.trim() !== ""),
    }),
  );

  function start() {
    setFacts(emptyFacts(latest));
    setCategories(latest?.categories ?? []);
    setBegan("");
    setEditing(true);
  }

  async function save() {
    try {
      const fresh = await write.mutateAsync();
      toast.success(`Version ${fresh.assessment?.revision ?? ""} recorded`, "The previous version is kept as it was.");
      setEditing(false);
    } catch (err) {
      toast.error("Not recorded", messageOf(err, "The server refused."));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Scale className="size-4" aria-hidden="true" />
          Assessment
        </CardTitle>
        {latest && (
          <p className="mt-1 text-xs text-text-muted">
            Version {latest.revision} of {breach.assessment_revisions}, {formatDateTime(latest.revised_at)} by{" "}
            {latest.revised_by_name ?? "unknown"}
          </p>
        )}
      </CardHeader>
      <CardBody className="space-y-4">
        {!editing && latest && (
          <DescriptionList>
            {latest.began_at && <DescriptionItem term="Began">{formatDateTime(latest.began_at)}</DescriptionItem>}
            {FACTS.filter((f) => latest[f.key]).map((f) => (
              <DescriptionItem key={f.key} term={`${f.label} · ${f.basis}`}>
                <span className="whitespace-pre-wrap">{latest[f.key]}</span>
              </DescriptionItem>
            ))}
            {latest.categories.length > 0 && (
              <DescriptionItem term="Data categories">
                <ul className="space-y-1">
                  {latest.categories.map((c) => (
                    <li key={c.category}>
                      {c.category}
                      <span className="text-text-muted">
                        {" - "}
                        {c.sealed ? (c.key_exposed ? "sealed, key exposed" : "sealed, key safe") : "not sealed"}
                      </span>
                    </li>
                  ))}
                </ul>
              </DescriptionItem>
            )}
          </DescriptionList>
        )}
        {!editing && !latest && <p className="text-sm text-text-muted">Nothing assessed yet.</p>}
        {!editing && breach.status === "open" && (
          <Button variant="secondary" size="sm" onClick={start}>
            <RotateCcw className="size-4" />
            {latest ? "Update the assessment" : "Start the assessment"}
          </Button>
        )}
        {editing && (
          <>
            <FormGrid>
            <Field label="Began" hint="If now known. Leave empty to keep what is recorded" wide>
              {(p) => <Input {...p} type="datetime-local" value={began} max={nowLocal()} onChange={(e) => setBegan(e.target.value)} />}
            </Field>
            {FACTS.map((f) => (
              <Field
                key={f.key}
                label={f.label}
                aside={f.basis}
                hint={f.sealed ? "Sealed; it may name an employee" : undefined}
                wide={f.key === "contact_point"}
              >
                {(p) => (
                  <Textarea
                    {...p}
                    rows={3}
                    value={facts[f.key]}
                    onChange={(e) => setFacts({ ...facts, [f.key]: e.target.value })}
                  />
                )}
              </Field>
            ))}
            <CategoriesEditor value={categories} onChange={setCategories} />
            </FormGrid>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button variant="primary" loading={write.isPending} onClick={save}>
                Record this version
              </Button>
            </DialogFooter>
          </>
        )}
      </CardBody>
    </Card>
  );
}

/* ------------------------------------------------------------ open, closed */

/** Closing, asked first (2026-11-12): the button and its question, wherever
 *  closing is offered - on the Close card, and on the next step once nothing
 *  stands in the way (2026-11-13). The question and what it does are the same
 *  in both places; `label` is what the button says there. */
export function CloseBreachButton({
  breach,
  label = "Close the breach",
  size,
}: {
  breach: Breach;
  label?: string;
  size?: "sm";
}) {
  const toast = useToast();
  // Closing ends the work on the record, and one click on a button at the
  // head of the page was all it took.
  const [confirming, setConfirming] = React.useState(false);
  const write = useBreachWrite(breach, (uuid, a: { to: "closed"; reason: null }) => transitionBreach(uuid, a));
  const [move] = breach.transitions;
  const allowed = move?.to === "closed" && move.allowed;

  async function go() {
    try {
      await write.mutateAsync({ to: "closed", reason: null });
      setConfirming(false);
      toast.success("Breach closed");
    } catch (err) {
      setConfirming(false);
      toast.error("Not moved", messageOf(err, "The server refused."));
    }
  }

  return (
    <>
      <Button
        variant="primary"
        size={size}
        disabled={!allowed}
        loading={write.isPending && !confirming}
        onClick={() => setConfirming(true)}
      >
        <Lock className="size-4" />
        {label}
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Close ${breach.reference}?`}
        consequence={
          <>
            Closing ends the work on this record. Nothing more can be recorded, sent or
            assigned on it while it is closed, and the close is on its history with your name.
            It can be reopened later, with a reason.
          </>
        }
        confirmLabel="Close the breach"
        tone="primary"
        loading={write.isPending}
        onConfirm={go}
      />
    </>
  );
}

export function BreachTransitions({ breach }: { breach: Breach }) {
  const toast = useToast();
  const [reason, setReason] = React.useState("");
  const write = useBreachWrite(breach, (uuid, a: { to: "open"; reason: string | null }) => transitionBreach(uuid, a));
  const [move] = breach.transitions;
  if (!move) return null;
  const closing = move.to === "closed";

  async function reopen() {
    try {
      await write.mutateAsync({ to: "open", reason: reason.trim() || null });
      setReason("");
      toast.success("Breach reopened");
    } catch (err) {
      toast.error("Not moved", messageOf(err, "The server refused."));
    }
  }

  return (
    <Section
      icon={closing ? Lock : RotateCcw}
      title={closing ? (move.allowed ? "Ready to close" : "Before it can close") : "Reopen"}
      actions={closing && <CloseBreachButton breach={breach} size="sm" />}
    >
        {!move.allowed && (
          <div className="path-needs is-alone">
            <ul>
              {move.blockers.map((b) => (
                <li key={b}>
                  <AlertTriangle aria-hidden="true" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {closing && move.allowed && (
          <p className="text-sm text-text-muted">Nothing stands in the way of closing it.</p>
        )}
        {move.reason_required && (
          <Field label="Reason for reopening" required>
            {(p) => <Textarea {...p} value={reason} onChange={(e) => setReason(e.target.value)} />}
          </Field>
        )}
        {!closing && (
          <Button
            variant="secondary"
            className="mt-3"
            disabled={!move.allowed || (move.reason_required && !reason.trim())}
            loading={write.isPending}
            onClick={reopen}
          >
            <RotateCcw className="size-4" />
            Reopen the breach
          </Button>
        )}
    </Section>
  );
}
