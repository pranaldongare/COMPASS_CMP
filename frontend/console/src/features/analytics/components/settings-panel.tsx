/**
 * The administrator's: each figure's target and amber line, and the
 * small-number threshold below which a count of people is withheld.
 *
 * A target changes what every scorecard says, for everyone who reads it, so
 * an edit is one row at a time, the default is always one click away, and
 * who changed it last, and when, is in the row.
 */
"use client";

import { Crosshair, Gauge, Pencil, RotateCcw, ShieldCheck } from "lucide-react";
import * as React from "react";

import {
  FilterBar,
  FilterSelect,
  SearchBox,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { useLocalStack, usePaged } from "@/components/data-display/pager";
import { Fact, RecordCard, When } from "@/components/data-display/record-card";
import { RowActions } from "@/components/data-display/row-actions";
import { FormGrid } from "@/components/forms/layout";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Skeleton,
} from "@/components/ui/primitives";
import { errorText, formatValue } from "@/features/analytics/format";
import {
  useResetTarget,
  useSetTarget,
  useSetThreshold,
} from "@/features/analytics/mutations";
import { useAnalyticsSettings } from "@/features/analytics/queries";
import { isApiError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { useToast } from "@/providers";
import type { MetricTarget } from "@/types";

const UNIT: Record<string, string> = {
  count: "Count",
  percent: "Per cent",
  days: "Days",
  hours: "Hours",
};

function pair(target: number | null, amber: number | null, unit: string): string {
  if (target === null) return "—";
  return amber === null || amber === target
    ? formatValue(target, unit)
    : `${formatValue(target, unit)} · watch ${formatValue(amber, unit)}`;
}

export function SettingsPanel({ canWrite }: { canWrite: boolean }) {
  const settings = useAnalyticsSettings();
  const [editing, setEditing] = React.useState<string | null>(null);
  const reset = useResetTarget();
  const toast = useToast();
  // Find a target (2026-11-30): words, its group, only those changed.
  const [find, setFind] = useFilterParam("target_q");
  const [group, setGroup] = useFilterParam("target_group");
  const [changed, setChanged] = useFilterParam("target_changed");

  const data = settings.data;
  const all = data?.targets ?? [];
  const groups = [...new Set(all.map((t) => t.group))];
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const targets = all.filter((t) => {
    if (group && t.group !== group) return false;
    if (changed && !t.customised) return false;
    const hay = `${t.title} ${t.group}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  const { shown, foot } = usePaged(targets, useLocalStack());

  if (settings.isLoading) return <Skeleton className="h-60 rounded-2xl" />;
  if (settings.isError) {
    return (
      <Alert tone="danger" title="Could not load the settings">
        {settings.error.userMessage()}
      </Alert>
    );
  }

  async function backToDefault(t: MetricTarget) {
    try {
      await reset.mutateAsync(t.key);
      toast.success("Back to the default target", t.title);
    } catch (err) {
      toast.error("Could not change the target", errorText(err, "Try again in a moment."));
    }
  }

  const edited = all.find((t) => t.key === editing);
  return (
    <>
      <Threshold
        value={data!.small_number_threshold}
        updatedAt={data!.updated_at}
        updatedBy={data!.updated_by_name}
        canWrite={canWrite}
      />

      <h2 className="mt-6 mb-3 flex items-center gap-2 px-1 text-sm font-semibold text-accent-text">
        <Crosshair className="size-4" aria-hidden="true" />
        Targets
      </h2>
      <div className="mb-4">
        <FilterBar>
          <SearchBox
            label="Search"
            value={find}
            placeholder="A figure"
            onSubmit={setFind}
          />
          <FilterSelect
            label="Group"
            value={group}
            onChange={setGroup}
            allLabel="Every group"
            options={groups.map((g) => ({ value: g, label: g }))}
          />
          <FilterSelect
            label="Changed"
            value={changed}
            onChange={setChanged}
            allLabel="Default or changed"
            options={[{ value: "1", label: "Changed from the default" }]}
          />
        </FilterBar>
      </div>
      {targets.length === 0 ? (
        <Card className="rounded-2xl">
          <EmptyState title="No target matches" />
        </Card>
      ) : (
        <>
          <div className="record-list" aria-label="Targets">
            {shown.map((t) => {
              const aim = t.higher_is_better ? "min" : "max";
              return (
                <RecordCard
                  key={t.key}
                  icon={Crosshair}
                  title={t.title}
                  nameWidth={17}
                  flags={t.customised && <span className="flag">Changed</span>}
                  line={t.group}
                  lineWidth={[9, 12]}
                  cols={[
                    [9, 12],
                    [9, 12],
                  ]}
                  endWidth={canWrite ? 4.2 : 0}
                  end={
                    canWrite && (
                      <RowActions
                        onCard
                        label={`Actions for ${t.title}`}
                        actions={[
                          {
                            label: "Edit",
                            icon: Pencil,
                            onSelect: () => setEditing(t.key),
                          },
                          ...(t.customised
                            ? [
                                {
                                  label: "Use the default",
                                  icon: RotateCcw,
                                  onSelect: () => backToDefault(t),
                                },
                              ]
                            : []),
                        ]}
                      />
                    )
                  }
                  details={[
                    ["Group", t.group],
                    ["Counted in", UNIT[t.unit] ?? t.unit],
                    ["Better when", t.higher_is_better ? "Higher" : "Lower"],
                    ["Target", formatValue(t.target, t.unit)],
                    ["Watch from", formatValue(t.amber, t.unit)],
                    ["Default", pair(t.default_target, t.default_amber, t.unit)],
                    ["Changed by", t.customised && t.updated_by_name],
                    [
                      "Changed",
                      t.customised ? <When key="u" at={t.updated_at} /> : "Never",
                    ],
                  ]}
                >
                  <Fact label="Watch from" lead="Watch from">
                    {t.amber === null || t.amber === t.target
                      ? "None"
                      : formatValue(t.amber, t.unit)}
                  </Fact>
                  {/* Last, for a phone has room for the last one alone. */}
                  <Fact label="Target" lead={`Target ${aim}`}>
                    {formatValue(t.target, t.unit)}
                  </Fact>
                </RecordCard>
              );
            })}
          </div>
          {foot}
        </>
      )}

      <Dialog open={edited !== undefined} onOpenChange={() => setEditing(null)}>
        {edited && (
          <DialogContent icon={Gauge} title={edited.title}>
            <TargetForm key={edited.key} target={edited} onDone={() => setEditing(null)} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

function TargetForm({ target: t, onDone }: { target: MetricTarget; onDone: () => void }) {
  const [target, setTarget] = React.useState(t.target === null ? "" : String(t.target));
  const [amber, setAmber] = React.useState(t.amber === null ? "" : String(t.amber));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const save = useSetTarget();
  const toast = useToast();
  const unit = t.unit === "percent" ? "%" : t.unit === "count" ? "" : ` ${t.unit}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: Record<string, string> = {};
    const tv = Number(target);
    if (target.trim() === "" || Number.isNaN(tv) || tv < 0)
      local.target = "Give a target of nought or more.";
    const av = amber.trim() === "" ? null : Number(amber);
    if (av !== null && (Number.isNaN(av) || av < 0))
      local.amber = "Give an amber line of nought or more, or leave it empty.";
    setErrors(local);
    if (Object.keys(local).length) return;
    try {
      await save.mutateAsync({ key: t.key, input: { target: tv, amber: av } });
      toast.success("Target saved", t.title);
      onDone();
    } catch (err) {
      if (isApiError(err)) {
        const fields = err.fieldErrors();
        setErrors(Object.keys(fields).length ? fields : { target: err.userMessage() });
      } else setErrors({ target: "The target could not be saved." });
    }
  }

  return (
    <form method="post" onSubmit={submit} aria-label={`Target of ${t.title}`}>
      <FormGrid>
        <Field
          label={`Target${unit ? ` (${unit.trim()})` : ""}`}
          error={errors.target}
          hint={t.higher_is_better ? "Higher is better" : "Lower is better"}
          required
        >
          {(p) => (
            <Input
              {...p}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          )}
        </Field>
        <Field
          label={`Amber line${unit ? ` (${unit.trim()})` : ""}`}
          error={errors.amber}
          hint={`Default ${pair(t.default_target, t.default_amber, t.unit)}`}
        >
          {(p) => (
            <Input
              {...p}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={amber}
              onChange={(e) => setAmber(e.target.value)}
            />
          )}
        </Field>
      </FormGrid>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}

function Threshold({
  value,
  updatedAt,
  updatedBy,
  canWrite,
}: {
  value: number;
  updatedAt: string | null;
  updatedBy: string | null;
  canWrite: boolean;
}) {
  const [draft, setDraft] = React.useState(String(value));
  const [error, setError] = React.useState<string | undefined>();
  const save = useSetThreshold();
  const toast = useToast();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(draft);
    if (!Number.isInteger(n) || n < 1 || n > 100) {
      setError("Give a whole number from 1 to 100.");
      return;
    }
    setError(undefined);
    try {
      await save.mutateAsync(n);
      toast.success("Threshold saved", `Counts of fewer than ${n} people are withheld.`);
    } catch (err) {
      setError(
        isApiError(err)
          ? (err.fieldErrors().small_number_threshold ?? err.userMessage())
          : "The threshold could not be saved.",
      );
    }
  }

  return (
    <Card className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl px-[18px] py-4">
      <div className="flex min-w-64 flex-1 items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-text"
        >
          <ShieldCheck className="size-4" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-accent-text">Small-number threshold</h2>
          <p className="mt-0.5 text-xs text-text-muted">
            Smaller counts are shown as &ldquo;&lt; {value}&rdquo;
            {updatedBy && ` · ${updatedBy}, ${formatDateTime(updatedAt)}`}
          </p>
        </div>
      </div>
      {canWrite ? (
        <form
          method="post"
          onSubmit={submit}
          className="flex flex-wrap items-start gap-3"
          aria-label="Small-number threshold"
        >
          <div className="w-40">
            <Field
              label="Threshold"
              error={error}
              hint="1 to 100 people. 1 withholds nothing."
            >
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  step={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
              )}
            </Field>
          </div>
          <Button
            type="submit"
            variant="primary"
            className="mt-7"
            loading={save.isPending}
            disabled={draft === String(value)}
          >
            Save threshold
          </Button>
        </form>
      ) : (
        <p className="tabular text-4xl leading-none font-bold text-text">{value}</p>
      )}
    </Card>
  );
}
