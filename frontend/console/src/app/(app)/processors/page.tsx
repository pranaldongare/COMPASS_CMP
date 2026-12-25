/**
 * Processor registry.
 *
 * `security_confirmed_at` is the column that carries the obligation: Rule 6(1)(f)
 * requires reasonable security safeguards to have been confirmed, and the date
 * is the evidence that it happened rather than being planned.
 *
 * Processors are suspended, never deleted. Deleting one orphans every collection
 * that named it, and "who processed this?" stops having an answer.
 */
"use client";

import {
  Ban,
  Building2,
  Eye,
  FileSpreadsheet,
  MapPin,
  Pencil,
  RotateCcw,
  UsersRound,
} from "lucide-react";
import * as React from "react";

import {
  Fact,
  RecordCard,
  StateFact,
  When,
  WhenFact,
} from "@/components/data-display/record-card";
import { useConfirm } from "@/components/ui/confirm";
import { PageHeader } from "@/components/layout/app-shell";
import {
  FilterBar,
  FilterSelect,
  ResourceList,
  SearchBox,
  useCursorStack,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { RowActions } from "@/components/data-display/row-actions";
import { ProcessorForm } from "@/features/registry/components/forms";
import { RespondentsPanel } from "@/features/registry/components/respondents";
import { RestrictedCountries } from "@/features/registry/components/restricted-countries";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ImportWorkbook } from "@/features/registry/components/import-workbook";
import { EmptyRecords } from "@/components/ui/graphics";
import { Button } from "@/components/ui/primitives";
import { StatusBadge, statusLabel } from "@/components/ui/status";
import { ShortLabel } from "@/components/ui/short-label";
import { useEnums } from "@/features/meta";
import {
  useProcessors,
  useSuspendProcessor,
  useReinstateProcessor,
} from "@/features/registry";
import type { Processor } from "@/types";
import { humanise } from "@/lib/format";
import { useAuth, useToast } from "@/providers";

/** "IN" is India; a code nobody has a name for stays as it is. */
const COUNTRY = new Intl.DisplayNames(["en"], { type: "region", fallback: "code" });
function countryName(code: string): string {
  try {
    return COUNTRY.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export default function ProcessorsPage() {
  const { me } = useAuth();
  const toast = useToast();
  const stack = useCursorStack();
  const [status, setStatus] = useFilterParam("status");
  const [q, setQ] = useFilterParam("q");
  const [creating, setCreating] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [editing, setEditing] = React.useState<Processor | null>(null);
  const [respondentsFor, setRespondentsFor] = React.useState<Processor | null>(null);
  const suspend = useSuspendProcessor();
  const reinstate = useReinstateProcessor();
  // Asked first, as on the record's own page (2026-11-12).
  const asking = useConfirm();

  const { data: enums } = useEnums();
  const query = useProcessors({
    status: status || undefined,
    q: q || undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });

  const canSuspend = me?.role === "dpo" || me?.role === "admin";
  // Filling the registry from a spreadsheet is the administrator's (2026-10-14).
  const canImport = me?.role === "admin";

  // Undoing a suspension made by mistake (testing, 2026-12-11).
  async function onReinstate(uuid: string, name: string) {
    if (
      !(await asking.ask({
        title: `Reinstate ${name}?`,
        consequence: "It becomes active again from now on.",
        confirmLabel: "Reinstate",
        tone: "primary",
      }))
    )
      return;
    try {
      await reinstate.mutateAsync(uuid);
      toast.success("Processor reinstated", `${name} can be named on projects again.`);
    } catch (err) {
      toast.error(
        "Could not reinstate",
        err && typeof err === "object" && "userMessage" in err
          ? (err as { userMessage: () => string }).userMessage()
          : "Try again.",
      );
    }
  }

  async function onSuspend(uuid: string, name: string) {
    if (
      !(await asking.ask({
        title: `Suspend ${name}?`,
        consequence: "It can no longer be assigned to a site. It can be reinstated later.",
        confirmLabel: "Suspend",
        tone: "danger",
      }))
    )
      return;
    try {
      await suspend.mutateAsync(uuid);
      toast.success("Processor suspended", `${name} can no longer be assigned to a site.`);
    } catch (err) {
      const message =
        err && typeof err === "object" && "userMessage" in err
          ? (err as { userMessage: () => string }).userMessage()
          : "Could not suspend the processor.";
      toast.error("Suspension failed", message);
    }
  }

  return (
    <>
      <PageHeader
        title="Processors"
        description="Who processes personal data: our own teams (in-house) and outside organisations (external). Each needs a contract reference and a confirmed security assessment before it can operate a site."
        actions={
          canSuspend || canImport ? (
            <>
              {canImport && (
                <Button variant="secondary" onClick={() => setImporting(true)}>
                  <FileSpreadsheet className="size-4" />
                  <ShortLabel short="Import Excel">Import from Excel</ShortLabel>
                </Button>
              )}
              {canSuspend && (
                <Button variant="primary" onClick={() => setCreating(true)}>
                  <Building2 className="size-4" />
                  New processor
                </Button>
              )}
            </>
          ) : null
        }
      />

      <FilterBar>
        <SearchBox
          value={q}
          placeholder="Legal name or contract"
          onSubmit={(term) => {
            setQ(term);
            stack.reset();
          }}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            stack.reset();
          }}
          options={enums?.record_status ?? []}
          allLabel="All statuses"
        />
      </FilterBar>

      <ResourceList<Processor>
        query={query}
        stack={stack}
        caption="Registered processors"
        keyOf={(p) => p.processor_uuid}
        empty={{
          illustration: <EmptyRecords />,
          title: status || q ? "No processors match" : "No processors registered",
          description:
            "A site operated by a third party must name the processor running it.",
        }}
        asList
        row={(p) => (
          <RecordCard
            icon={Building2}
            title={p.legal_name}
            href={`/processors/${p.processor_uuid}`}
            line={humanise(p.type)}
            lineWidth={4.5}
            nameWidth={15.5}
            cols={[7.5, [12, 17], 5.75, 13.25]}
            endWidth={4.2}
            details={[
              ["Type", humanise(p.type)],
              ["Run by", p.is_in_house ? "Our own team" : "Another organisation"],
              [
                "Country",
                p.location_country
                  ? countryName(p.location_country)
                  : "Not recorded: exports to it are refused until it is",
              ],
              ["Status", statusLabel("record", p.status)],
              ["Contract", p.contract_ref],
              [
                "Security confirmed",
                <When key="s" at={p.security_confirmed_at} dateOnly />,
              ],
              ["Registered", <When key="r" at={p.created_at} />],
            ]}
            openLabel="Open processor"

            end={
              <RowActions
                onCard
                label={`Actions for ${p.legal_name}`}
                actions={[
                  { label: "View", icon: Eye, href: `/processors/${p.processor_uuid}` },
                  {
                    label: "Respondents",
                    icon: UsersRound,
                    onSelect: () => setRespondentsFor(p),
                  },
                  ...(canSuspend
                    ? [{ label: "Edit", icon: Pencil, onSelect: () => setEditing(p) }]
                    : []),
                  ...(canSuspend && p.status === "suspended"
                    ? [
                        {
                          label: "Reinstate",
                          icon: RotateCcw,
                          disabled: reinstate.isPending,
                          onSelect: () => onReinstate(p.processor_uuid, p.legal_name),
                        },
                      ]
                    : []),
                  ...(canSuspend && p.status === "active"
                    ? [
                        {
                          label: "Suspend",
                          icon: Ban,
                          destructive: true,
                          disabled: suspend.isPending,
                          onSelect: () => onSuspend(p.processor_uuid, p.legal_name),
                        },
                      ]
                    : []),
                ]}
              />
            }
          >
            <Fact icon={MapPin} label="Country">
              {p.location_country ? (
                countryName(p.location_country)
              ) : (
                <span className="rec-none">Not recorded</span>
              )}
            </Fact>
            <Fact label="Contract" lead="Contract">
              {p.contract_ref}
            </Fact>
            <StateFact>
              <StatusBadge kind="record" value={p.status} />
            </StateFact>
            <WhenFact at={p.security_confirmed_at} label="Security confirmed" dateOnly />
          </RecordCard>
        )}
      />

      {/* The s.16 list: shown to whoever the server says may keep it. */}
      {me?.writes?.includes("restricted_country") && <RestrictedCountries />}

      <Dialog open={importing} onOpenChange={setImporting}>
        <DialogContent
          title="Import processors from Excel"
          description="Check the workbook first: nothing is created until every row is valid."
          size="lg"
        >
          <ImportWorkbook kind="processors" onDone={() => setImporting(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent
          title="Register a processor"
          description="Rule 6(1)(f): the security confirmation date is evidence, not paperwork."
        >
          <ProcessorForm onDone={() => setCreating(false)} />
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(respondentsFor)}
        onOpenChange={(o) => !o && setRespondentsFor(null)}
      >
        <DialogContent
          title={
            respondentsFor ? `Respondents · ${respondentsFor.legal_name}` : "Respondents"
          }
          description="Who answers a rights-request ticket for this processor, and how it reaches them."
        >
          {respondentsFor && <RespondentsPanel processor={respondentsFor} />}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title="Edit processor">
          {editing && <ProcessorForm processor={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
      {asking.dialog}
    </>
  );
}
