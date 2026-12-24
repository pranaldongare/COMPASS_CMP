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

import { CheckCircle2, ClipboardPlus, Eye, Pencil, XCircle } from "lucide-react";
import Link from "next/link";
import * as React from "react";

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
import { Truncate } from "@/components/ui/overlay";
import { Badge, Button, Td, Tr } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import { useEnums } from "@/features/meta";
import { useActivatePurpose, usePurposes, useRetirePurpose } from "@/features/registry";
import type { Purpose } from "@/types";
import { formatDuration, humanise } from "@/lib/format";
import { useAuth, useToast } from "@/providers";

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
        columns={[
          "Purpose",
          "Code",
          "Status",
          "Lawful basis",
          "Data collected",
          "Retention",
          ...(canWrite ? [""] : []),
        ]}
        widths={{
          Purpose: 16,
          Code: 9.73,
          Status: 6.87,
          "Lawful basis": 7,
          "Data collected": 16.93,
          Retention: 4.93,
          Actions: 8.27,
        }}
        keyOf={(p) => p.purpose_uuid}
        empty={{
          illustration: <EmptyRecords />,
          title: status || basis || q ? "No purposes match" : "No purposes yet",
          description: canWrite
            ? "A project cannot publish a notice until at least one active purpose is attached to it."
            : "Purposes are defined by the Privacy Office.",
        }}
        row={(p) => (
          <Tr>
            <Td>
              <Link
                href={`/purposes/${p.purpose_uuid}`}
                className="font-medium text-text hover:text-accent-text hover:underline"
              >
                {p.name}
              </Link>
            </Td>
            <Td>
              <span className="id-chip">{p.purpose_code}</span>
            </Td>
            <Td>
              <StatusBadge kind="purpose" value={p.status} />
            </Td>
            <Td>
              <Badge tone={p.lawful_basis === "consent_s6" ? "accent" : "info"} dot={false}>
                {p.lawful_basis === "consent_s6" ? "Consent s.6" : "Legitimate use s.7"}
              </Badge>
              {p.s7_clause && (
                <p className="mt-0.5 text-xs text-text-subtle">{humanise(p.s7_clause)}</p>
              )}
            </Td>
            <Td className="max-w-xs">
              {/* Rule 3(b)(i): itemised, never a vague category - all of it in
                  the tooltip when the line is cut. */}
              <Truncate className="text-text-muted">
                {p.data_categories.map(humanise).join(", ")}
              </Truncate>
            </Td>
            <Td className="whitespace-nowrap text-text-muted">
              {formatDuration(p.retention_period)}
            </Td>
            {/* Editing is permitted only while the purpose is a draft: once
                it is active a notice may already reference it. */}
            {canWrite && (
              <Td className="w-12 whitespace-nowrap">
                <RowActions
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
              </Td>
            )}
          </Tr>
        )}
      />

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent
          title="New purpose"
          description="Rule 3(b): what is collected, what it enables, on what basis, and for how long."
          size="lg"
        >
          <PurposeForm onDone={() => setCreating(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title="Edit purpose" description="Drafts only." size="lg">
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
