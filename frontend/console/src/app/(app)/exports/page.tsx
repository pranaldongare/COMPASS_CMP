/**
 * The disclosure register.
 *
 * Every export that has left the platform, what it contained, and how many
 * people were in it. `line_count` is the number that makes s.11(1)(b) - "who was
 * my data shared with?" - answerable from the database rather than by parsing an
 * archived CSV that may not have been retained.
 *
 * Download is separate from generate, deliberately. Regenerating in order to
 * re-download would write a second set of `export_line` rows and corrupt the
 * very record this page exists to show.
 */
"use client";

import { Download, FileDown } from "lucide-react";
import * as React from "react";

import {
  counted,
  Fact,
  PersonFact,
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
import { EmptyRecords } from "@/components/ui/graphics";
import { Badge, Button } from "@/components/ui/primitives";
import { EXPORT_TYPES, downloadExport, useAllExports } from "@/features/exchange";
import type { ExportListRow } from "@/types";
import { humanise, saveBlob, shortHash } from "@/lib/format";
import { useToast } from "@/providers";

/**
 * The filter still offers the historical types, because the rows are still
 * there. An export is a disclosure record: the two old kinds stopped being
 * generated, they did not stop having happened.
 */
const TYPE_OPTIONS = Object.entries(EXPORT_TYPES).map(([value, t]) => ({
  value,
  label: t.filter,
}));

/** How each kind reads in the table. */
const TYPE_LABEL = EXPORT_TYPES;

export default function ExportsPage() {
  const stack = useCursorStack();
  const toast = useToast();
  const [type, setType] = useFilterParam("type");
  const [busy, setBusy] = React.useState<string | null>(null);

  const query = useAllExports({
    type: type || undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });

  async function download(uuid: string) {
    setBusy(uuid);
    try {
      const file = await downloadExport(uuid);
      saveBlob(file.blob, file.filename);

      // The staleness header is not decoration: a consented list is true at the
      // moment it was generated, and withdrawals since then are not in it.
      if (file.stalenessWarning && (file.ageDays ?? 0) > 0) {
        toast.warning(
          `Downloaded — generated ${file.ageDays} day(s) ago`,
          file.stalenessWarning,
        );
      } else {
        toast.success("Downloaded", file.filename);
      }

      if (file.recordedHash && file.contentHash && file.recordedHash !== file.contentHash) {
        toast.error(
          "Content has changed since generation",
          "The file does not match the hash recorded when this export was created. Report this to the Privacy Office.",
        );
      }
    } catch (err) {
      const message =
        err && typeof err === "object" && "userMessage" in err
          ? (err as { userMessage: () => string }).userMessage()
          : "Download failed.";
      toast.error("Could not download", message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Exports"
        description="What has left the platform, to which site, and who was in it, including the consented lists for the Data Collection Tool. Downloads are repeatable and do not create a new disclosure record."
      />

      <FilterBar>
        <FilterSelect
          label="Type"
          value={type}
          onChange={(v) => {
            setType(v);
            stack.reset();
          }}
          options={TYPE_OPTIONS}
          allLabel="All types"
        />
      </FilterBar>

      <ResourceList<ExportListRow>
        query={query}
        stack={stack}
        caption="Exports across all projects in scope"
        keyOf={(e) => e.export_uuid}
        empty={{
          illustration: <EmptyRecords />,
          title: type ? "No exports match" : "Nothing has been exported",
          description:
            "Generate an export from a project: the project export for a site, or the consented list the Data Collection Tool loads.",
        }}
        asList
        row={(e) => (
          <RecordCard
            icon={FileDown}
            title={e.project_name}
            href={`/projects/${e.project_uuid}`}
            // A project export covers every site the exporter could see, so
            // there is no single one to name — each row in the file names its
            // own. The per-site exports that predate it name theirs.
            line={e.site_label ?? "Whole project"}
            lineWidth={[6, 11]}
            cols={[10, [5.5, 14.4], 9.2, [9.75, 12.5]]}
            endWidth={7}
            details={[
              ["What it covers", e.site_label ?? "Whole project"],
              ["Kind", TYPE_LABEL[e.export_type]?.label ?? humanise(e.export_type)],
              ["Generated by", e.exported_by_name],
              ["Generated", <When key="g" at={e.exported_at} />],
              ["Subjects", e.line_count],
              ["Rows", e.row_count],
              [
                "File SHA-256",
                <span key="h" className="font-mono">
                  {e.file_hash}
                </span>,
                "wide",
              ],
            ]}
            openLabel="Open project"

            end={
              <Button
                variant="secondary"
                size="sm"
                className="row-btn"
                title="Download this export"
                loading={busy === e.export_uuid}
                onClick={() => download(e.export_uuid)}
              >
                <Download className="size-4" />
                Download
              </Button>
            }
          >
            <PersonFact
              name={e.exported_by_name}
              label="Generated by"
              lead="By"
              none="Unknown"
            />
            {/* One per person disclosed. Zero on a project export means nobody
                had consented yet, and on a collection pack means it never
                carried person rows at all. */}
            <Fact
              label={<span title="SHA-256">SHA {shortHash(e.file_hash)}</span>}
              both="wide"
            >
              {counted(e.line_count ?? 0, "subject")}
            </Fact>
            <StateFact>
              <Badge tone={TYPE_LABEL[e.export_type]?.tone ?? "neutral"} dot={false}>
                {TYPE_LABEL[e.export_type]?.label ?? humanise(e.export_type)}
              </Badge>
            </StateFact>
            <WhenFact at={e.exported_at} label="Generated" />
          </RecordCard>
        )}
      />
    </>
  );
}
