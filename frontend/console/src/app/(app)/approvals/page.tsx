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

import { Download } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { When } from "@/components/data-display/cell-parts";
import { PageHeader } from "@/components/layout/app-shell";
import {
  FilterBar,
  ResourceList,
  useCursorStack,
  useFilterParam,
} from "@/components/data-display/resource-list";
import { EmptyQueue } from "@/components/ui/graphics";
import { Badge, Button, Mono, Td, Tr } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import { downloadApprovalProof, useAllApprovals } from "@/features/projects";
import { ProjectFilter } from "@/features/projects/components";
import type { ApprovalListRow } from "@/types";
import { formatDate, humanise, saveBlob, shortHash } from "@/lib/format";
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
        columns={[
          "Reference",
          "Project",
          "Project status",
          "Type",
          "Approved on",
          "Proof SHA-256",
          "Uploaded",
          "Uploaded by",
          "Action",
        ]}
        widths={{
          Reference: 8.4,
          Project: 15.73,
          "Project status": 10,
          Type: 4.67,
          "Approved on": 6.53,
          "Proof SHA-256": 10.13,
          Uploaded: 9.13,
          "Uploaded by": 7.07,
          Action: 4.4,
        }}
        keyOf={(a) => a.approval_uuid}
        empty={{
          illustration: <EmptyQueue />,
          title: project ? "No approvals for this project" : "No approvals yet",
          description:
            "A security approval and its proof are uploaded from the project itself, and are what let it leave draft for review.",
        }}
        row={(a) => (
          <Tr>
            <Td>
              <span className="id-chip">{a.reference_no}</span>
            </Td>
            <Td>
              <Link
                href={`/projects/${a.project_uuid}`}
                className="text-text-muted hover:text-text hover:underline"
              >
                {a.project_name}
              </Link>
            </Td>
            <Td>
              <StatusBadge kind="project" value={a.project_status} />
            </Td>
            <Td>
              <span className="tag">
                <Badge tone="accent" dot={false}>
                  {humanise(a.approval_type)}
                </Badge>
              </span>
            </Td>
            <Td className="whitespace-nowrap text-text-muted">
              {formatDate(a.approved_on)}
            </Td>
            <Td>
              <Mono>{shortHash(a.proof_file_hash)}</Mono>
            </Td>
            <Td className="whitespace-nowrap text-text-muted">
              <When at={a.uploaded_at} />
            </Td>
            <Td className="text-text-muted">{a.uploaded_by_name}</Td>
            <Td>
              <Button
                variant="secondary"
                size="sm"
                className="row-btn"
                title="Download the proof"
                loading={busy === a.approval_uuid}
                onClick={() =>
                  downloadProof(a.approval_uuid, a.reference_no, a.proof_file_hash)
                }
              >
                <Download className="size-4" />
                Proof
              </Button>
            </Td>
          </Tr>
        )}
      />
    </>
  );
}
