/**
 * The processors a DCO or an RCO collects for (2026-10-09, 0050).
 *
 * They see the data sources of these processors and no others, and register
 * new ones only under them. A DCO collects for third parties and an RCO for
 * the R&D team's own, so only that kind is offered - the server refuses the
 * other. The register can hold hundreds of processors, so the list is
 * searched rather than scrolled; what is chosen stays on top as chips.
 */
"use client";

import { Plus, Search, X } from "lucide-react";
import * as React from "react";

import { FormError, useApiForm } from "@/components/forms";
import { ChoiceGroup } from "@/components/forms/layout";
import { DialogFooter } from "@/components/ui/dialog";
import { Alert, Button, Skeleton } from "@/components/ui/primitives";
import { useProcessors } from "@/features/registry";
import { useSetUserProcessors } from "@/features/users/mutations";
import { useToast } from "@/providers";
import type { CollectorProcessor, User, Uuid } from "@/types";
import { z } from "zod";

export interface PickedProcessor {
  processor_uuid: Uuid;
  legal_name: string;
}

export function ProcessorPicker({
  role,
  value,
  onChange,
}: {
  role: "dco" | "rco";
  value: PickedProcessor[];
  onChange: (next: PickedProcessor[]) => void;
}) {
  const [q, setQ] = React.useState("");
  const [term, setTerm] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const processors = useProcessors({ status: "active", q: term || undefined, limit: 50 });
  const inHouse = role === "rco";
  const chosen = new Set(value.map((p) => p.processor_uuid));
  const offered = (processors.data?.items ?? []).filter(
    (p) => p.is_in_house === inHouse && !chosen.has(p.processor_uuid),
  );

  return (
    <ChoiceGroup
      label="Collects for"
      hint={inHouse ? "The in-house teams they collect for." : "The third parties they collect for."}
      columns={1}
      aside={value.length > 0 ? `${value.length} selected` : undefined}
    >
      <div className="pick-list">
        <div className="pick-find">
          <Search aria-hidden="true" />
          {/* Not an answer: Enter must not send the form, nor closing ask about it. */}
          <input
            type="search"
            value={q}
            aria-label="Find a processor"
            placeholder={inHouse ? "Find an in-house team" : "Find a third party"}
            onInput={(e) => e.stopPropagation()}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />
        </div>
        {value.length > 0 && (
          <ul className="pick-chosen" aria-label="Chosen processors">
            {value.map((p) => (
              <li key={p.processor_uuid} className="max-w-full">
                <button
                  type="button"
                  className="pick-chip"
                  aria-label={`Remove ${p.legal_name}`}
                  onClick={() => onChange(value.filter((v) => v.processor_uuid !== p.processor_uuid))}
                >
                  <span>{p.legal_name}</span>
                  <X aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="pick-rows">
          {processors.isLoading ? (
            <Skeleton className="h-16" />
          ) : offered.length === 0 ? (
            <p className="pick-none">
              {term ? "No processor of this kind matches." : "No other processor of this kind is registered."}
            </p>
          ) : (
            offered.map((p) => (
              <button
                key={p.processor_uuid}
                type="button"
                className="pick-row"
                onClick={() =>
                  onChange([...value, { processor_uuid: p.processor_uuid, legal_name: p.legal_name }])
                }
              >
                <Plus aria-hidden="true" className="pick-add" />
                <span className="choice-name">{p.legal_name}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </ChoiceGroup>
  );
}

/** The set on an existing account, from its page. */
export function ProcessorsForm({ user, onDone }: { user: User; onDone: () => void }) {
  const toast = useToast();
  const save = useSetUserProcessors(user.uuid);
  const [picked, setPicked] = React.useState<PickedProcessor[]>(
    (user.processors ?? []).map((p: CollectorProcessor) => ({
      processor_uuid: p.processor_uuid,
      legal_name: p.legal_name,
    })),
  );
  const form = useApiForm(z.object({}), {});

  const onSubmit = form.submit(async () => {
    await save.mutateAsync(picked.map((p) => p.processor_uuid));
    toast.success(
      "Processors saved",
      picked.length
        ? `${user.full_name} now sees the data sources of ${picked.length} processor(s).`
        : `${user.full_name} collects for no processor and sees no data sources.`,
    );
    onDone();
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate>
      <FormError message={form.formError} />
      {picked.length === 0 && (
        <Alert tone="warning" className="mb-4">
          With no processor they see no data sources and cannot add one.
        </Alert>
      )}
      <ProcessorPicker role={user.role === "rco" ? "rco" : "dco"} value={picked} onChange={setPicked} />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          Save processors
        </Button>
      </DialogFooter>
    </form>
  );
}
