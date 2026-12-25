/**
 * Reports made as files: the list, a new report, and the schedules that make
 * one on a cadence and mail it.
 *
 * A report is made in the background. Asking for one queues it (202); the
 * list then looks again every few seconds until it is ready or has failed,
 * so whoever asked sees it arrive without reloading. A file is downloaded
 * through the console's one download helper, and deleting one asks first -
 * the trail keeps that it was, the file is gone.
 */
"use client";

import {
  CalendarClock,
  CalendarPlus,
  Download,
  FilePlus2,
  FileText,
  type LucideIcon,
  Pause,
  Play,
  Trash2,
} from "lucide-react";
import * as React from "react";

import {
  FilterBar,
  FilterSelect,
  SearchBox,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { useLocalStack, usePaged } from "@/components/data-display/pager";
import {
  ChipsFact,
  Fact,
  RecordCard,
  RecordWait,
  StateFact,
  When,
  WhenFact,
} from "@/components/data-display/record-card";
import { RowActions } from "@/components/data-display/row-actions";
import { useConfirm } from "@/components/ui/confirm";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Select,
} from "@/components/ui/primitives";
import {
  FORMAT_LABEL,
  OFFICES,
  errorText,
  officeLabel,
  roleTitle,
} from "@/features/analytics/format";
import { downloadReport } from "@/features/analytics/api";
import {
  useCreateReport,
  useCreateSchedule,
  useDeleteReport,
  useDeleteSchedule,
  useSetScheduleActive,
} from "@/features/analytics/mutations";
import { useReports, useSchedules } from "@/features/analytics/queries";
import { isApiError } from "@/lib/errors";
import { formatBytes, humanise, saveBlob } from "@/lib/format";
import { useToast } from "@/providers";
import type {
  Catalogue,
  OfficeCode,
  Report,
  ReportFormat,
  ReportInput,
  ReportKindInfo,
  ReportSchedule,
  ScheduleInput,
} from "@/types";

/** Kinds that are a snapshot or one case: they take no period. */
const NO_PERIOD = new Set(["data_inventory", "data_quality", "case_evidence"]);

const STATUS: Record<string, { label: string; tone: "info" | "success" | "danger" }> = {
  queued: { label: "Being made", tone: "info" },
  ready: { label: "Ready", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
};

export function ReportsPanel({
  catalogue,
  canWrite,
}: {
  catalogue: Catalogue;
  canWrite: boolean;
}) {
  const [making, setMaking] = React.useState(false);
  const [scheduling, setScheduling] = React.useState(false);
  const schedulable = catalogue.reports.filter((r) => r.schedulable);

  return (
    <>
      <ReportList
        catalogue={catalogue}
        canWrite={canWrite}
        actions={
          canWrite && (
            <div className="flex flex-wrap items-center gap-2">
              {schedulable.length > 0 && (
                <Button onClick={() => setScheduling(true)}>
                  <CalendarPlus className="size-4" aria-hidden="true" />
                  New schedule
                </Button>
              )}
              {catalogue.reports.length > 0 && (
                <Button variant="primary" onClick={() => setMaking(true)}>
                  <FilePlus2 className="size-4" aria-hidden="true" />
                  New report
                </Button>
              )}
            </div>
          )
        }
      />
      {schedulable.length > 0 && <ScheduleList catalogue={catalogue} canWrite={canWrite} />}
      <Dialog open={making} onOpenChange={setMaking}>
        <DialogContent title="New report">
          <NewReportForm catalogue={catalogue} onDone={() => setMaking(false)} />
        </DialogContent>
      </Dialog>
      <Dialog open={scheduling} onOpenChange={setScheduling}>
        <DialogContent title="New schedule">
          <NewScheduleForm
            catalogue={catalogue}
            kinds={schedulable}
            onDone={() => setScheduling(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

/** What the list under it holds. */
function ListTitle({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <h2 className="mb-2.5 flex items-center gap-2 px-1 text-sm font-semibold text-accent-text">
      <Icon className="size-4" aria-hidden="true" />
      {children}
    </h2>
  );
}

/* =================================================================== list */

function ReportList({
  catalogue,
  canWrite,
  actions,
}: {
  catalogue: Catalogue;
  canWrite: boolean;
  /** At the right end of the filters' row. */
  actions: React.ReactNode;
}) {
  const reports = useReports();
  const remove = useDeleteReport();
  const toast = useToast();
  const { ask, dialog } = useConfirm();
  const [busy, setBusy] = React.useState<string | null>(null);
  const kindTitle = (k: string) => catalogue.reports.find((r) => r.key === k)?.title ?? k;
  // Find a report (2026-11-30): words, its kind, its state, its format, how made.
  const [find, setFind] = useFilterParam("report_q");
  const [kind, setKind] = useFilterParam("report_kind");
  const [state, setState] = useFilterParam("report_status");
  const [format, setFormat] = useFilterParam("report_format");
  const [made, setMade] = useFilterParam("report_made");

  async function download(r: Report) {
    setBusy(r.report_uuid);
    try {
      const file = await downloadReport(r.report_uuid);
      saveBlob(file.blob, file.filename);
      toast.success("Downloaded", file.filename);
    } catch (err) {
      toast.error(
        "Could not download the report",
        errorText(err, "Try again in a moment."),
      );
    } finally {
      setBusy(null);
    }
  }

  async function drop(r: Report) {
    const yes = await ask({
      title: "Delete this report?",
      consequence: (
        <>
          <strong>{r.title}</strong> and its file are deleted for everybody who could read
          it. The audit trail keeps that it was made and deleted.
        </>
      ),
      confirmLabel: "Delete report",
      tone: "danger",
    });
    if (!yes) return;
    try {
      await remove.mutateAsync(r.report_uuid);
      toast.success("Report deleted");
    } catch (err) {
      toast.error("Could not delete the report", errorText(err, "Try again in a moment."));
    }
  }

  const all = reports.data ?? [];
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = all.filter((r) => {
    if (kind && r.kind !== kind) return false;
    if (state && r.status !== state) return false;
    if (format && r.format !== format) return false;
    if (made === "schedule" && !r.schedule_uuid) return false;
    if (made === "asked" && r.schedule_uuid) return false;
    if (!words.length) return true;
    const hay =
      `${r.title} ${kindTitle(r.kind)} ${r.requested_by_name ?? ""}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  const { shown, foot } = usePaged(rows, useLocalStack());
  const kinds = [...new Set(all.map((r) => r.kind))];
  const formats = [...new Set(all.map((r) => r.format))];
  return (
    <section className="mb-7">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {/* Nothing to find in a list with nothing in it. */}
        {all.length > 0 && (
          <FilterBar>
            <SearchBox
              label="Search"
              value={find}
              placeholder="A title, or who asked"
              onSubmit={setFind}
            />
            <FilterSelect
              label="Kind"
              value={kind}
              onChange={setKind}
              allLabel="Every kind"
              options={kinds.map((k) => ({ value: k, label: kindTitle(k) }))}
            />
            <FilterSelect
              label="Status"
              value={state}
              onChange={setState}
              allLabel="Any status"
              options={Object.entries(STATUS).map(([value, v]) => ({
                value,
                label: v.label,
              }))}
            />
            <FilterSelect
              label="Format"
              value={format}
              onChange={setFormat}
              allLabel="Any format"
              options={formats.map((f) => ({ value: f, label: f.toUpperCase() }))}
            />
            <FilterSelect
              label="Made"
              value={made}
              onChange={setMade}
              allLabel="Asked for or scheduled"
              options={[
                { value: "asked", label: "Asked for" },
                { value: "schedule", label: "By a schedule" },
              ]}
            />
          </FilterBar>
        )}
        <div className="ml-auto">{actions}</div>
      </div>
      <ListTitle icon={FileText}>Reports</ListTitle>
      {reports.isLoading ? (
        <RecordWait rows={3} />
      ) : reports.isError ? (
        <Alert tone="danger" title="Could not load the reports">
          {reports.error.userMessage()}
        </Alert>
      ) : rows.length === 0 ? (
        <Card className="rounded-2xl">
          <EmptyState
            icon={<FileText aria-hidden="true" />}
            title={all.length === 0 ? "No reports yet" : "No report matches"}
          />
        </Card>
      ) : (
        <>
          <div className="record-list" aria-label="Reports">
            {shown.map((r) => {
              const s = STATUS[r.status] ?? { label: r.status, tone: "info" as const };
              const by = r.schedule_uuid
                ? "A schedule"
                : (r.requested_by_name ?? "Unknown");
              return (
                <RecordCard
                  key={r.report_uuid}
                  icon={FileText}
                  title={r.title}
                  nameWidth={17}
                  cols={[[6, 8], [9, 13], 6.5, [9.25, 12]]}
                  endWidth={canWrite ? 9 : 7}
                  end={
                    <span className="inline-flex items-center gap-1.5">
                      {r.status === "ready" && (
                        <Button
                          size="sm"
                          className="row-btn"
                          onClick={() => download(r)}
                          loading={busy === r.report_uuid}
                          aria-label={`Download ${r.title}`}
                        >
                          <Download className="size-4" aria-hidden="true" />
                          Download
                        </Button>
                      )}
                      {canWrite && (
                        <RowActions
                          onCard
                          label={`Actions for ${r.title}`}
                          actions={[
                            {
                              label: "Delete",
                              icon: Trash2,
                              destructive: true,
                              onSelect: () => drop(r),
                            },
                          ]}
                        />
                      )}
                    </span>
                  }
                  details={[
                    ["Report", kindTitle(r.kind)],
                    ...(r.office ? [["Office", officeLabel(r.office)] as const] : []),
                    [
                      "Asked for by",
                      r.schedule_uuid ? by : `${by}, ${roleTitle(r.requested_role)}`,
                    ],
                    ["Asked for", <When key="c" at={r.created_at} />],
                    ["Ready", <When key="r" at={r.ready_at} />],
                    ["Size", r.file_bytes === null ? "No file" : formatBytes(r.file_bytes)],
                    ["Why it failed", r.status === "failed" && r.error, "wide"],
                  ]}
                >
                  <Fact label="Format">{FORMAT_LABEL[r.format] ?? r.format}</Fact>
                  <Fact label="Asked for by" lead="By">
                    {by}
                  </Fact>
                  <StateFact>
                    <Badge tone={s.tone} dot>
                      {s.label}
                    </Badge>
                  </StateFact>
                  <WhenFact at={r.created_at} label="Asked for" />
                </RecordCard>
              );
            })}
          </div>
          {foot}
        </>
      )}
      {dialog}
    </section>
  );
}

/* ============================================================= new report */

function useFieldErrors() {
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [general, setGeneral] = React.useState<string | null>(null);
  return {
    errors,
    general,
    clear: () => {
      setErrors({});
      setGeneral(null);
    },
    take: (err: unknown, fallback: string) => {
      if (isApiError(err)) {
        const fields = err.fieldErrors();
        setErrors(fields);
        setGeneral(Object.keys(fields).length ? null : err.userMessage());
      } else setGeneral(fallback);
    },
  };
}

function NewReportForm({
  catalogue,
  onDone,
}: {
  catalogue: Catalogue;
  onDone: () => void;
}) {
  const kinds = catalogue.reports;
  const [kind, setKind] = React.useState(kinds[0]?.key ?? "");
  const info = kinds.find((k) => k.key === kind);
  const [format, setFormat] = React.useState(info?.formats[0] ?? "pdf");
  const [period, setPeriod] = React.useState("last_month");
  const [start, setStart] = React.useState("");
  const [end, setEnd] = React.useState("");
  const [office, setOffice] = React.useState("");
  const [audit, setAudit] = React.useState(catalogue.audit_reports[0]?.key ?? "");
  const [entityType, setEntityType] = React.useState<"rights_request" | "breach">(
    "rights_request",
  );
  const [entityUuid, setEntityUuid] = React.useState("");
  const create = useCreateReport();
  const toast = useToast();
  const fe = useFieldErrors();

  const takesPeriod = !NO_PERIOD.has(kind);

  function chooseKind(next: string) {
    setKind(next);
    const formats = kinds.find((k) => k.key === next)?.formats ?? [];
    if (!formats.includes(format)) setFormat(formats[0] ?? "pdf");
    fe.clear();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    fe.clear();
    const input: ReportInput = { kind, format: format as ReportFormat };
    if (takesPeriod) {
      input.period = period;
      if (period === "custom") {
        input.start = start || null;
        input.end = end || null;
      }
    }
    if (catalogue.may_choose_office && office) input.office = office as OfficeCode;
    if (kind === "audit") input.audit = audit;
    if (kind === "case_evidence") {
      input.entity_type = entityType;
      input.entity_uuid = entityUuid.trim();
    }
    try {
      const made = await create.mutateAsync(input);
      toast.success(
        "Report asked for",
        `${made.title} is being made. It will appear below when ready.`,
      );
      onDone();
    } catch (err) {
      fe.take(err, "The report could not be asked for.");
    }
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-4" aria-label="New report">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Report" error={fe.errors.kind} hint={info?.description}>
          {(p) => (
            <Select {...p} value={kind} onChange={(e) => chooseKind(e.target.value)}>
              {kinds.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.title}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Format" error={fe.errors.format}>
          {(p) => (
            <Select {...p} value={format} onChange={(e) => setFormat(e.target.value)}>
              {(info?.formats ?? []).map((f) => (
                <option key={f} value={f}>
                  {FORMAT_LABEL[f] ?? f}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {takesPeriod && (
          <Field label="Period" error={fe.errors.period}>
            {(p) => (
              <Select {...p} value={period} onChange={(e) => setPeriod(e.target.value)}>
                {catalogue.periods.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        {takesPeriod && period === "custom" && (
          <>
            <Field label="First day" error={fe.errors.start} required>
              {(p) => (
                <Input
                  {...p}
                  type="date"
                  value={start}
                  max={end || undefined}
                  onChange={(e) => setStart(e.target.value)}
                />
              )}
            </Field>
            <Field label="Last day" error={fe.errors.end} required>
              {(p) => (
                <Input
                  {...p}
                  type="date"
                  value={end}
                  min={start || undefined}
                  onChange={(e) => setEnd(e.target.value)}
                />
              )}
            </Field>
          </>
        )}
        {catalogue.may_choose_office && kind !== "case_evidence" && (
          <Field label="Office" error={fe.errors.office}>
            {(p) => (
              <Select {...p} value={office} onChange={(e) => setOffice(e.target.value)}>
                <option value="">All offices</option>
                {OFFICES.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        {kind === "audit" && (
          <Field label="Audit report" error={fe.errors.audit}>
            {(p) => (
              <Select {...p} value={audit} onChange={(e) => setAudit(e.target.value)}>
                {catalogue.audit_reports.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.title}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        {kind === "case_evidence" && (
          <>
            <Field label="Case" error={fe.errors.entity_type}>
              {(p) => (
                <Select
                  {...p}
                  value={entityType}
                  onChange={(e) =>
                    setEntityType(e.target.value as "rights_request" | "breach")
                  }
                >
                  <option value="rights_request">A rights request</option>
                  <option value="breach">A breach</option>
                </Select>
              )}
            </Field>
            <Field
              label="Its reference (UUID)"
              error={fe.errors.entity_uuid}
              hint="From the address of the request's or breach's page."
              required
            >
              {(p) => (
                <Input
                  {...p}
                  value={entityUuid}
                  onChange={(e) => setEntityUuid(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  autoComplete="off"
                  spellCheck={false}
                />
              )}
            </Field>
          </>
        )}
      </div>
      {fe.general && <Alert tone="danger">{fe.general}</Alert>}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={create.isPending}>
          Make report
        </Button>
      </DialogFooter>
    </form>
  );
}

/* ============================================================== schedules */

function ScheduleList({
  catalogue,
  canWrite,
}: {
  catalogue: Catalogue;
  canWrite: boolean;
}) {
  const schedules = useSchedules();
  const setActive = useSetScheduleActive();
  const remove = useDeleteSchedule();
  const toast = useToast();
  const { ask, dialog } = useConfirm();
  const cadence = (c: string) => catalogue.cadences.find((x) => x.key === c)?.label ?? c;

  async function toggle(s: ReportSchedule) {
    try {
      await setActive.mutateAsync({ uuid: s.schedule_uuid, active: !s.active });
      toast.success(s.active ? "Schedule paused" : "Schedule resumed", s.title);
    } catch (err) {
      toast.error(
        "Could not change the schedule",
        errorText(err, "Try again in a moment."),
      );
    }
  }

  async function drop(s: ReportSchedule) {
    const yes = await ask({
      title: "Remove this schedule?",
      consequence: (
        <>
          <strong>{s.title}</strong> will no longer be made or mailed. Reports it has
          already made are kept.
        </>
      ),
      confirmLabel: "Remove schedule",
      tone: "danger",
    });
    if (!yes) return;
    try {
      await remove.mutateAsync(s.schedule_uuid);
      toast.success("Schedule removed");
    } catch (err) {
      toast.error(
        "Could not remove the schedule",
        errorText(err, "Try again in a moment."),
      );
    }
  }

  const rows = schedules.data ?? [];
  return (
    <section>
      <ListTitle icon={CalendarClock}>Schedules</ListTitle>
      {schedules.isLoading ? (
        <RecordWait rows={2} />
      ) : schedules.isError ? (
        <Alert tone="danger" title="Could not load the schedules">
          {schedules.error.userMessage()}
        </Alert>
      ) : rows.length === 0 ? (
        <Card className="rounded-2xl">
          <EmptyState
            icon={<CalendarClock aria-hidden="true" />}
            title="No report is made on a schedule yet"
          />
        </Card>
      ) : (
        <div className="record-list" aria-label="Schedules">
          {rows.map((s) => (
            <RecordCard
              key={s.schedule_uuid}
              icon={CalendarClock}
              title={s.title}
              cols={[[6, 8], [11, 16], 6, [9.25, 12]]}
              endWidth={canWrite ? 2.5 : 0}
              end={
                canWrite && (
                  <RowActions
                    onCard
                    label={`Actions for ${s.title}`}
                    actions={[
                      {
                        label: s.active ? "Pause" : "Resume",
                        icon: s.active ? Pause : Play,
                        onSelect: () => toggle(s),
                      },
                      {
                        label: "Remove",
                        icon: Trash2,
                        destructive: true,
                        onSelect: () => drop(s),
                      },
                    ]}
                  />
                )
              }
              details={[
                ["How often", cadence(s.cadence)],
                ["Format", FORMAT_LABEL[s.format] ?? s.format],
                ...(s.office ? [["Office", officeLabel(s.office)] as const] : []),
                ["Set up by", s.created_by_name],
                ["Last made", <When key="l" at={s.last_run_at} />],
                ["Next", s.active ? <When key="n" at={s.next_run_at} /> : "Paused"],
                ["Mailed to", s.recipient_roles.map(roleTitle).join(", "), "wide"],
              ]}
            >
              <Fact label={cadence(s.cadence)}>{humanise(s.cadence)}</Fact>
              <ChipsFact items={s.recipient_roles.map(roleTitle)} none="Nobody" />
              <StateFact>
                <Badge tone={s.active ? "success" : "neutral"} dot>
                  {s.active ? "Active" : "Paused"}
                </Badge>
              </StateFact>
              {s.active ? (
                <WhenFact at={s.next_run_at} label="Next" />
              ) : (
                <p className="rec-main rec-none">No next date</p>
              )}
            </RecordCard>
          ))}
        </div>
      )}
      {dialog}
    </section>
  );
}

function NewScheduleForm({
  catalogue,
  kinds,
  onDone,
}: {
  catalogue: Catalogue;
  kinds: ReportKindInfo[];
  onDone: () => void;
}) {
  const [kind, setKind] = React.useState(kinds[0]?.key ?? "");
  const info = kinds.find((k) => k.key === kind);
  const [format, setFormat] = React.useState(info?.formats[0] ?? "pdf");
  const [cadence, setCadence] = React.useState(
    catalogue.cadences[1]?.key ?? catalogue.cadences[0]?.key ?? "monthly",
  );
  const [roles, setRoles] = React.useState<string[]>([]);
  const [office, setOffice] = React.useState("");
  const [audit, setAudit] = React.useState(catalogue.audit_reports[0]?.key ?? "");
  const create = useCreateSchedule();
  const toast = useToast();
  const fe = useFieldErrors();
  const groupId = React.useId();

  function chooseKind(next: string) {
    setKind(next);
    const k = kinds.find((x) => x.key === next);
    if (k && !k.formats.includes(format)) setFormat(k.formats[0] ?? "pdf");
    setRoles((r) => r.filter((x) => k?.recipient_roles.includes(x)));
    fe.clear();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    fe.clear();
    const input: ScheduleInput = {
      kind,
      format: format as ReportFormat,
      cadence: cadence as ScheduleInput["cadence"],
      recipient_roles: roles,
    };
    if (catalogue.may_choose_office && office) input.office = office as OfficeCode;
    if (kind === "audit") input.audit = audit;
    try {
      const made = await create.mutateAsync(input);
      toast.success("Schedule set up", made.title);
      onDone();
    } catch (err) {
      fe.take(err, "The schedule could not be set up.");
    }
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-4" aria-label="New schedule">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Report" error={fe.errors.kind} hint={info?.description}>
          {(p) => (
            <Select {...p} value={kind} onChange={(e) => chooseKind(e.target.value)}>
              {kinds.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.title}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Format" error={fe.errors.format}>
          {(p) => (
            <Select {...p} value={format} onChange={(e) => setFormat(e.target.value)}>
              {(info?.formats ?? []).map((f) => (
                <option key={f} value={f}>
                  {FORMAT_LABEL[f] ?? f}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="How often" error={fe.errors.cadence}>
          {(p) => (
            <Select {...p} value={cadence} onChange={(e) => setCadence(e.target.value)}>
              {catalogue.cadences.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {catalogue.may_choose_office && (
          <Field label="Office" error={fe.errors.office}>
            {(p) => (
              <Select {...p} value={office} onChange={(e) => setOffice(e.target.value)}>
                <option value="">All offices</option>
                {OFFICES.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        {kind === "audit" && (
          <Field label="Audit report" error={fe.errors.audit}>
            {(p) => (
              <Select {...p} value={audit} onChange={(e) => setAudit(e.target.value)}>
                {catalogue.audit_reports.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.title}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
      </div>
      <fieldset aria-describedby={fe.errors.recipient_roles ? `${groupId}-err` : undefined}>
        <legend className="text-sm font-medium text-text">Mail it to</legend>
        <p className="mt-0.5 text-xs text-text-subtle">
          Everyone active in the roles chosen
          {catalogue.may_choose_office ? "" : ", in your office"}.
        </p>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          {(info?.recipient_roles ?? []).map((r) => (
            <label
              key={r}
              className="inline-flex cursor-pointer items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                checked={roles.includes(r)}
                onChange={(e) =>
                  setRoles((cur) =>
                    e.target.checked ? [...cur, r] : cur.filter((x) => x !== r),
                  )
                }
                className="size-4 rounded border-border-strong accent-[var(--accent)]"
              />
              {roleTitle(r)}
            </label>
          ))}
        </div>
        {fe.errors.recipient_roles && (
          <p id={`${groupId}-err`} role="alert" className="mt-1 text-xs text-danger-text">
            {fe.errors.recipient_roles}
          </p>
        )}
      </fieldset>
      {fe.general && <Alert tone="danger">{fe.general}</Alert>}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={create.isPending}
          disabled={roles.length === 0}
        >
          Set up schedule
        </Button>
      </DialogFooter>
    </form>
  );
}
