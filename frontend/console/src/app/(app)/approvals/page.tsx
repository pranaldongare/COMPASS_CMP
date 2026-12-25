/**
 * Security and legal approvals.
 *
 * INV-8: proof is mandatory. An approval row without a proof file does not
 * unlock the transition to pending_approval, so the SHA-256 of the uploaded
 * document travels with every row here - it is the evidence, not decoration, and
 * showing it lets somebody check that the file they have matches the one on
 * record.
 */
"use client";

import { Download, FileCheck2 } from "lucide-react";
import * as React from "react";

import {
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
  ResourceList,
  useCursorStack,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { EmptyQueue } from "@/components/ui/graphics";
import { Button, Mono } from "@/components/ui/primitives";
import { StatusBadge, statusLabel } from "@/components/ui/status";
import { downloadApprovalProof, useAllApprovals } from "@/features/projects";
import { ProjectFilter } from "@/features/projects/components";
import type { ApprovalListRow } from "@/types";
import { formatDateTime, humanise, saveBlob, shortHash } from "@/lib/format";
import { useToast } from "@/providers";

/**
 * `useFilterParam` reads the query string, which forces client rendering, so
 * Next requires a suspense boundary around it.
 */
export default function ApprovalsPage() {
  return (
    <React.Suspense fallback={null}>
      <ApprovalsPageView />
    </React.Suspense>
  );
}

function ApprovalsPageView() {
  const stack = useCursorStack();
  const toast = useToast();
  const [busy, setBusy] = React.useState<string | null>(null);
  // One project's approvals (2026-10-09).
  const [project, setProject] = useFilterParam("project");

  const query = useAllApprovals({
    project: project || undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });

  async function downloadProof(uuid: string, reference: string, recorded: string) {
    setBusy(uuid);
    try {
      const file = await downloadApprovalProof(uuid);
      saveBlob(file.blob, file.filename || `approval-${reference}`);

      // The served hash is compared against the one recorded at upload. A
      // mismatch means the stored file is not the file that was approved.
      if (file.contentHash && file.contentHash !== recorded) {
        toast.error(
          "Proof does not match its recorded hash",
          "The stored file differs from what was uploaded. Report this to the Privacy Office.",
        );
      } else {
        toast.success("Proof downloaded", "Hash matches the record.");
      }
    } catch (err) {
      const message =
        err && typeof err === "object" && "userMessage" in err
          ? (err as { userMessage: () => string }).userMessage()
          : "Download failed.";
      toast.error("Could not download the proof", message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Approval documents"
        description="Security and legal sign-off, each with the proof document that makes it real. A project cannot reach pending approval without one."
      />

      <FilterBar>
        <ProjectFilter
          value={project}
          onChange={(v) => {
            setProject(v);
            stack.reset();
          }}
        />
      </FilterBar>

      <ResourceList<ApprovalListRow>
        query={query}
        stack={stack}
        caption="Approvals across all projects in scope"
        keyOf={(a) => a.approval_uuid}
        empty={{
          illustration: <EmptyQueue />,
          title: project ? "No approvals for this project" : "No approvals yet",
          description:
            "A security approval and its proof are uploaded from the project itself, and are what let it leave draft for review.",
        }}
        asList
        row={(a) => (
          <RecordCard
            icon={FileCheck2}
            title={a.project_name}
            href={`/projects/${a.project_uuid}`}
            code={a.reference_no}
            codeWidth={7.5}
            line={humanise(a.approval_type)}
            lineWidth={[6, 9]}
            cols={[[9, 19], [0, 8], 8.75, 9.75]}
            endWidth={5.75}
            details={[
              ["Type", humanise(a.approval_type)],
              ["Reference", a.reference_no],
              ["Approved on", <When key="a" at={a.approved_on} dateOnly />],
              ["Project status", statusLabel("project", a.project_status)],
              ["Uploaded by", a.uploaded_by_name],
              ["Uploaded", <When key="u" at={a.uploaded_at} />],
              ["Proof SHA-256", <Mono key="h">{a.proof_file_hash}</Mono>, "wide"],
            ]}
            openLabel="Open project"

            end={
              <Button
                variant="secondary"
                size="sm"
                className="row-btn"
                title={`Download the proof, SHA-256 ${shortHash(a.proof_file_hash)}`}
                loading={busy === a.approval_uuid}
                onClick={() =>
                  downloadProof(a.approval_uuid, a.reference_no, a.proof_file_hash)
                }
              >
                <Download className="size-4" />
                Proof
              </Button>
            }
          >
            <PersonFact
              name={a.uploaded_by_name}
              label={`Uploaded ${formatDateTime(a.uploaded_at)}`}
              both="wide"
            />
            <Fact label="Proof SHA-256" wide>
              <Mono>{shortHash(a.proof_file_hash)}</Mono>
            </Fact>
            <StateFact label="Project status">
              <StatusBadge kind="project" value={a.project_status} />
            </StateFact>
            <WhenFact at={a.approved_on} label="Approved" dateOnly />
          </RecordCard>
        )}
      />
    </>
  );
}
