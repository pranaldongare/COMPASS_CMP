/**
 * Import batches.
 *
 * The status worth looking at is **partial**: some rows landed and some did not,
 * which is the only outcome that leaves the dataset in a state nobody chose.
 * Accepted and rejected are both unambiguous; partial needs a person.
 *
 * Imports are idempotent - rows upsert on (source, source_reference) - so
 * re-submitting the same file accepts nothing and reports zero rather than
 * duplicating a collection.
 */
"use client";

import { AlertTriangle, FileSpreadsheet, Upload } from "lucide-react";
import * as React from "react";

import {
  CountFact,
  RecordCard,
  StateFact,
  WhenFact,
  When,
} from "@/components/data-display/record-card";
import { PageHeader } from "@/components/layout/app-shell";
import {
  FilterBar,
  FilterSelect,
  ResourceList,
  useCursorStack,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { ImportWizard } from "@/features/exchange/components";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyRecords } from "@/components/ui/graphics";
import { Button } from "@/components/ui/primitives";
import { StatusBadge, statusLabel } from "@/components/ui/status";
import { ShortLabel } from "@/components/ui/short-label";
import { useImports } from "@/features/exchange";
import { useEnums } from "@/features/meta";
import { useAuth } from "@/providers";
import type { ImportBatch } from "@/types";

export default function ImportsPage() {
  const { me } = useAuth();
  const stack = useCursorStack();
  const [status, setStatus] = useFilterParam("status");
  const [importing, setImporting] = React.useState(false);

  const { data: enums } = useEnums();
  const query = useImports({
    status: status || undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });

  return (
    <>
      <PageHeader
        title="Imports"
        description="Upload collection records and review the results. Validate your file before importing."
        actions={
          me?.writes.includes("import") ? (
            <Button variant="primary" onClick={() => setImporting(true)}>
              <Upload className="size-4" />
              <ShortLabel short="Import file">Import a manifest</ShortLabel>
            </Button>
          ) : null
        }
      />

      <FilterBar>
        <FilterSelect
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            stack.reset();
          }}
          options={enums?.batch_status ?? []}
          allLabel="All statuses"
        />
      </FilterBar>

      <ResourceList<ImportBatch>
        query={query}
        stack={stack}
        caption="Import batches in scope"
        keyOf={(b) => b.batch_uuid}
        empty={{
          illustration: <EmptyRecords />,
          title: status ? "No batches match" : "Nothing imported yet",
          description:
            "Validate a manifest first; only submit it for real once the dry run comes back clean.",
        }}
        asList
        row={(b) => (
          <RecordCard
            icon={FileSpreadsheet}
            title={b.project_name ?? b.file_name}
            href={`/imports/${b.batch_uuid}`}
            flags={
              b.rejected_rows > 0 && (
                <span className="flag is-late">
                  <AlertTriangle aria-hidden="true" /> {b.rejected_rows} rejected
                </span>
              )
            }
            code={b.source_code}
            codeWidth={7.5}
            line={b.project_name && b.file_name}
            lineWidth={12}
            cols={[9, 6.5, [9.25, 12]]}
            details={[
              ["File", b.file_name],
              ["Source", b.source_code],
              ["Project", b.project_name],
              ["Received", <When key="r" at={b.received_at} />],
              ["Rows in the file", b.declared_rows],
              ["Rows accepted", b.accepted_rows],
              ["Rows rejected", b.rejected_rows],
              ["Status", statusLabel("batch", b.status)],
            ]}
            openLabel="Open import"
          >
            <CountFact
              value={b.accepted_rows}
              total={b.declared_rows}
              one="row accepted"
              many="rows accepted"
            />
            <StateFact>
              <StatusBadge kind="batch" value={b.status} />
            </StateFact>
            <WhenFact at={b.received_at} label="Received" />
          </RecordCard>
        )}
      />

      <Dialog open={importing} onOpenChange={setImporting}>
        <DialogContent
          title="Import a manifest"
          description="Check your file for errors before importing. Validation does not save any records."
          size="lg"
        >
          <ImportWizard onDone={() => setImporting(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
