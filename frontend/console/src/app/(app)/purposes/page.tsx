/**
 * Purpose registry.
 *
 * A purpose is the unit a data subject actually consents to, so this page shows
 * the four things Rule 3(b) requires and the UI usually hides: the lawful basis,
 * the itemised data categories, the retention period, and what happens when
 * consent lapses.
 *
 * Retirement is offered only when the API says it is possible. A purpose
 * attached to a published notice cannot be retired - retiring it would leave a
 * live notice offering something the registry says no longer exists - and
 * `GET /purposes/{uuid}/usage` is how the UI knows before the user tries.
 */
"use client";

import { CheckCircle2, ClipboardPlus, Eye, Pencil, Target, XCircle } from "lucide-react";
import * as React from "react";

import {
  ChipsFact,
  Fact,
  RecordCard,
  StateFact,
  When,
} from "@/components/data-display/record-card";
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
import { PurposeForm } from "@/features/registry/components/purpose-form";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyRecords } from "@/components/ui/graphics";
import { Button } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import { useEnums } from "@/features/meta";
import { useActivatePurpose, usePurposes, useRetirePurpose } from "@/features/registry";
import type { Purpose } from "@/types";
import { formatDuration, humanise } from "@/lib/format";
import { useAuth, useToast } from "@/providers";
import { RichText } from "@/components/data-display/rich-text";

function PurposesPageView() {
  const { me } = useAuth();
  const toast = useToast();
  const stack = useCursorStack();
  const [editing, setEditing] = React.useState<Purpose | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [retiring, setRetiring] = React.useState<Purpose | null>(null);

  const activate = useActivatePurpose();
  const retire = useRetirePurpose();
  const [status, setStatus] = useFilterParam("status");
  const [basis, setBasis] = useFilterParam("basis");
  const [q, setQ] = useFilterParam("q");

  const { data: enums } = useEnums();
  const query = usePurposes({
    status: status || undefined,
    lawful_basis: basis || undefined,
    q: q || undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });

  // Either office's officer: the DPO's purposes, or the Legal office's (ADR 0032).
  const canWrite = me?.writes.includes("purpose") ?? false;

  return (
    <>
      <PageHeader
        title="Purposes"
        description="What data may be collected, for what, on which lawful basis, and for how long. A notice offers a data subject a choice per purpose."
        actions={
          canWrite ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <ClipboardPlus className="size-4" />
              New purpose
            </Button>
          ) : null
        }
      />

      <FilterBar>
        <SearchBox
          value={q}
          placeholder="Name or code"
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
          options={enums?.purpose_status ?? []}
          allLabel="All statuses"
        />
        <FilterSelect
          label="Lawful basis"
          value={basis}
          onChange={(v) => {
            setBasis(v);
            stack.reset();
          }}
          options={enums?.lawful_basis ?? []}
          allLabel="All bases"
        />
      </FilterBar>

      <ResourceList<Purpose>
        query={query}
        stack={stack}
        caption="Purposes in the registry"
        keyOf={(p) => p.purpose_uuid}
        empty={{
          illustration: <EmptyRecords />,
          title: status || basis || q ? "No purposes match" : "No purposes yet",
          description: canWrite
            ? "A project cannot publish a notice until at least one active purpose is attached to it."
            : "Purposes are defined by the Privacy Office.",
        }}
        asList
        row={(p) => (
          <RecordCard
            icon={Target}
            title={p.name}
            href={`/purposes/${p.purpose_uuid}`}
            code={p.purpose_code}
            codeWidth={8.5}
            cols={[[9, 17], [7.5, 14], 8.4, 6]}
            endWidth={canWrite ? 4.2 : 0}
            details={[
              [
                "What it is for",
                p.description && <RichText text={p.description} />,
                "wide",
              ],
              ["Data used", p.data_categories.map(humanise).join(", ")],
              [
                "Lawful basis",
                p.lawful_basis === "consent_s6"
                  ? "Consent s.6"
                  : `Legitimate use s.7${p.s7_clause ? `, ${humanise(p.s7_clause)}` : ""}`,
              ],
              ["Kept for", formatDuration(p.retention_period)],
              [
                "Consent stays valid",
                p.consent_validity_period
                  ? formatDuration(p.consent_validity_period)
                  : "Until withdrawn",
              ],
              ["May leave India", p.cross_border_permitted ? "Yes" : "No"],
              ["May cover children", p.permitted_for_minors ? "Yes" : "No"],
              ["Version", p.version],
              ["Last changed", <When key="u" at={p.updated_at} />],
            ]}
            openLabel="Open purpose"

            end={
              // Editing is permitted only while the purpose is a draft: once it
              // is active a notice may already reference it.
              canWrite && (
                <RowActions
                  onCard
                  label={`Actions for ${p.name}`}
                  actions={[
                    { label: "View", icon: Eye, href: `/purposes/${p.purpose_uuid}` },
                    ...(p.status === "draft"
                      ? [
                          { label: "Edit", icon: Pencil, onSelect: () => setEditing(p) },
                          {
                            label: "Activate",
                            icon: CheckCircle2,
                            disabled: activate.isPending,
                            onSelect: async () => {
                              try {
                                await activate.mutateAsync(p.purpose_uuid);
                                toast.success(
                                  "Purpose activated",
                                  "Notices can now use it.",
                                );
                              } catch (err) {
                                toast.error(
                                  "Could not activate",
                                  err && typeof err === "object" && "userMessage" in err
                                    ? (err as { userMessage: () => string }).userMessage()
                                    : "Please try again.",
                                );
                              }
                            },
                          },
                        ]
                      : []),
                    ...(p.status === "active"
                      ? [
                          {
                            label: "Retire",
                            icon: XCircle,
                            destructive: true,
                            onSelect: () => setRetiring(p),
                          },
                        ]
                      : []),
                  ]}
                />
              )
            }
          >
            {/* Rule 3(b)(i): itemised, never a vague category. */}
            <ChipsFact items={p.data_categories.map(humanise)} show={1} />
            <Fact
              label={p.s7_clause ? humanise(p.s7_clause) : "Lawful basis"}
              both={p.s7_clause ? "wide" : false}
            >
              {p.lawful_basis === "consent_s6" ? "Consent s.6" : "Legitimate use s.7"}
            </Fact>
            <Fact label="Kept for" lead="Kept">
              {formatDuration(p.retention_period)}
            </Fact>
            <StateFact>
              <StatusBadge kind="purpose" value={p.status} />
            </StateFact>
          </RecordCard>
        )}
      />

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent icon={Target} title="New purpose" size="lg">
          <PurposeForm onDone={() => setCreating(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent
          icon={Target}
          title="Edit purpose"
          description="Drafts only."
          size="lg"
        >
          {editing && <PurposeForm purpose={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(retiring)}
        onOpenChange={(o) => !o && setRetiring(null)}
        title={`Retire ${retiring?.name ?? ""}?`}
        confirmLabel="Retire purpose"
        loading={retire.isPending}
        consequence={
          <p>
            It can no longer be attached to a notice. Existing notices that already carry it
            are unaffected — and if any published notice references it, the server will
            refuse, because retiring it would leave a live notice offering something the
            registry says no longer exists.
          </p>
        }
        onConfirm={async () => {
          if (!retiring) return;
          try {
            await retire.mutateAsync(retiring.purpose_uuid);
            toast.success("Purpose retired");
            setRetiring(null);
          } catch (err) {
            toast.error(
              "Could not retire",
              err && typeof err === "object" && "userMessage" in err
                ? (err as { userMessage: () => string }).userMessage()
                : "Please try again.",
            );
          }
        }}
      />
    </>
  );
}

/**
 * `useFilterParam` reads the query string, which forces client rendering, so
 * Next requires a suspense boundary around it. Without one the whole route bails
 * out of prerendering.
 */
export default function PurposesPage() {
  return (
    <React.Suspense fallback={<PageSkeleton />}>
      <PurposesPageView />
    </React.Suspense>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="shimmer h-8 w-64 rounded-lg" />
      <div className="shimmer h-14 rounded-xl" />
      <div className="shimmer h-72 rounded-xl" />
    </div>
  );
}
