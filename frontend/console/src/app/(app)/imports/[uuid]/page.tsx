/**
 * Import batch detail.
 *
 * The status worth looking at is **partial**: some rows landed and some did not,
 * which is the only outcome that leaves the dataset in a state nobody chose.
 * Accepted and rejected are both unambiguous; partial needs a person, so the
 * error report is on the page rather than behind a download.
 *
 * The file hash is shown because imports are idempotent — rows upsert on
 * (source, source_reference) — and the hash is how somebody checks whether the
 * file they are about to re-send is the one already accounted for.
 */
"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  ChartNoAxesColumn,
  CheckCircle2,
  CircleDashed,
  Database,
  FileText,
  Fingerprint,
  FolderKanban,
  ListOrdered,
  ListX,
  Upload,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import { FactOf, Facts, Nothing, Section } from "@/components/layout/record-body";
import { ErrorFor } from "@/components/errors";
import { PageHeader } from "@/components/layout/app-shell";
import { RecordHeader } from "@/components/layout/record-header";
import { StackedBar, type Segment } from "@/components/ui/charts";

import { Th } from "@/components/data-display/column-head";
import { Alert, Mono, Skeleton, Table, Td, Tr } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import { AuditTrailLink } from "@/components/data-display/audit-link";
import { useImportBatch, useImportErrors } from "@/features/exchange";
import { formatDate, formatDateTime, shortHash } from "@/lib/format";

export default function ImportDetailPage() {
  const { uuid } = useParams<{ uuid: string }>();

  const batch = useImportBatch(uuid);
  // Only fetched when there is something to report; a clean batch has no rows
  // to look at and the call would be a round trip for an empty array.
  const wantErrors = (batch.data?.rejected_rows ?? 0) > 0;
  const errors = useImportErrors(wantErrors ? uuid : undefined);

  if (batch.error && (!batch.data || !batch.error.isTransient)) {
    return (
      <ErrorFor
        error={batch.error}
        what="import batch"
        back={{ href: "/imports", label: "All imports" }}
      />
    );
  }

  if (batch.isLoading || !batch.data) {
    return (
      <>
        <PageHeader title="Import batch" breadcrumb={<BackLink />} />
        <Skeleton className="h-80" />
      </>
    );
  }

  const record = batch.data;
  const unprocessed = Math.max(
    0,
    record.declared_rows - record.accepted_rows - record.rejected_rows,
  );

  const outcome: Segment[] = [
    {
      key: "accepted",
      label: "Accepted",
      value: record.accepted_rows,
      color: "var(--viz-1)",
    },
    {
      key: "rejected",
      label: "Rejected",
      value: record.rejected_rows,
      color: "var(--viz-3)",
    },
    {
      key: "unprocessed",
      label: "Not processed",
      value: unprocessed,
      color: "var(--viz-neutral)",
    },
  ];

  return (
    <>
      {/* The trail, then the batch's summary card (2026-10-10, the detail
          look): the four counts that were a tile strip are its facts. One
          view, no tabs - the outcome and its rejected rows are the page. */}
      <PageHeader heading={false} title={record.file_name} breadcrumb={<BackLink />} />
      <RecordHeader
        icon={Upload}
        title={record.file_name}
        meta={
          <>
            <span className="text-2xs font-semibold text-accent-text">Import</span>
            <StatusBadge kind="batch" value={record.status} />
          </>
        }
        actions={
          <AuditTrailLink
            entityType="import_batch"
            uuid={record.batch_uuid}
            label={record.file_name}
          />
        }
        lead={{
          label: "Accepted",
          share: record.declared_rows ? record.accepted_rows / record.declared_rows : 0,
        }}
        facts={[
          { label: "Declared", value: record.declared_rows, icon: ListOrdered },
          { label: "Accepted", value: record.accepted_rows, icon: CheckCircle2 },
          { label: "Rejected", value: record.rejected_rows, icon: AlertTriangle },
          { label: "Not processed", value: unprocessed, icon: CircleDashed },
          { label: "Source", value: record.source_name, icon: Database },
          { label: "Received", value: formatDate(record.received_at), icon: CalendarDays },
        ]}
      />

      {record.status === "partial" && (
        <Alert tone="warning" title="This batch landed partially" className="mb-5">
          {record.accepted_rows} of {record.declared_rows} rows were accepted. Fix the
          refused rows below and send the file again; accepted rows are not added twice.
        </Alert>
      )}

      <div className="rb-body">
        <div className="rb-two">
          <Section icon={ChartNoAxesColumn} title="Outcome">
            <StackedBar segments={outcome} total={record.declared_rows} />
          </Section>

          <Section icon={FileText} title="The file">
            <Facts>
              <FactOf icon={Database} label="Source code">
                {record.source_code}
              </FactOf>
              <FactOf icon={FolderKanban} label="Project">
                {record.project_uuid ? (
                  <Link
                    href={`/projects/${record.project_uuid}`}
                    className="text-accent-text hover:underline"
                  >
                    {record.project_name}
                  </Link>
                ) : (
                  "—"
                )}
              </FactOf>
              <FactOf icon={UserRound} label="Imported by">
                {record.imported_by_name}
              </FactOf>
              <FactOf icon={CalendarClock} label="Received">
                {formatDateTime(record.received_at)}
              </FactOf>
              <FactOf icon={Fingerprint} label="SHA-256">
                <span title={record.file_hash}>{shortHash(record.file_hash)}</span>
              </FactOf>
            </Facts>
          </Section>
        </div>

        <Section icon={ListX} title="Rejected rows" open>
          {!wantErrors ? (
            <Nothing icon={CheckCircle2}>Nothing was rejected</Nothing>
          ) : errors.isLoading ? (
            <Skeleton className="h-32" />
          ) : errors.error ? (
            <Alert tone="danger">{errors.error.userMessage()}</Alert>
          ) : (errors.data?.errors ?? []).length === 0 ? (
            <Alert tone="info">
              {record.rejected_rows} rows were refused but the report is no longer stored.
              Re-run the validation to see the reasons.
            </Alert>
          ) : (
            <Table>
              <caption className="sr-only">Rejected rows in {record.file_name}</caption>
              <thead>
                <tr>
                  <Th className="w-20">Row</Th>
                  <Th className="w-40">Field</Th>
                  <Th>Reason</Th>
                </tr>
              </thead>
              <tbody>
                {(errors.data?.errors ?? []).map((error, index) => (
                  <Tr key={index}>
                    <Td className="tabular text-text-muted">{error.row ?? "—"}</Td>
                    <Td>
                      {error.field ? (
                        <Mono className="text-text">{error.field}</Mono>
                      ) : (
                        <span className="text-text-subtle">—</span>
                      )}
                    </Td>
                    <Td className="text-text-muted">
                      {error.error ?? JSON.stringify(error)}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Section>
      </div>
    </>
  );
}

function BackLink() {
  return (
    <Link href="/imports" className="inline-flex items-center gap-1.5 hover:text-text">
      <ArrowLeft className="size-3.5" aria-hidden="true" />
      All imports
    </Link>
  );
}
