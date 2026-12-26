/**
 * One data source, to read (2026-10-09).
 *
 * The register only offered Edit, so reading a source meant opening a form
 * that could change it. This is the record as it stands: who operates it, who
 * is accountable for collecting from it, how it exchanges data, and the fields
 * it is authoritative for. Editing is a button here for those who may.
 *
 * Laid out as the other record pages (2026-10-10): a summary card, then the
 * two cards side by side. No tabs - there is too little here to split.
 */
"use client";

import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  CalendarDays,
  Database,
  Fingerprint,
  Handshake,
  ListChecks,
  Pencil,
  ShieldCheck,
  Tag,
  Upload,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import { FactOf, Facts, Section } from "@/components/layout/record-body";
import { ErrorFor } from "@/components/errors";
import { PageHeader } from "@/components/layout/app-shell";
import { RecordHeader } from "@/components/layout/record-header";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button, Skeleton } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import { AuditTrailLink } from "@/components/data-display/audit-link";
import { SourceForm } from "@/features/registry/components/forms";

import { useSource } from "@/features/registry";
import { formatDate, formatDateTime, humanise } from "@/lib/format";
import {
  ReinstateRecord,
  SuspendRecord,
} from "@/features/registry/components/suspend-record";
import { useAuth } from "@/providers";

export default function SourceDetailPage() {
  const { uuid } = useParams<{ uuid: string }>();
  const { me } = useAuth();
  const source = useSource(uuid);
  const [editing, setEditing] = React.useState(false);
  // As on the register: the DPO and the administrator edit sources.
  const canEdit = me?.role === "dpo" || me?.role === "admin";

  if (source.error && (!source.data || !source.error.isTransient)) {
    return (
      <ErrorFor
        error={source.error}
        what="data source"
        back={{ href: "/sources", label: "All data sources" }}
      />
    );
  }
  if (source.isLoading || !source.data) {
    return (
      <>
        <PageHeader title="Data source" breadcrumb={<BackLink />} />
        <Skeleton className="h-80" />
      </>
    );
  }

  const s = source.data;
  return (
    <>
      <PageHeader heading={false} title={s.name} breadcrumb={<BackLink />} />
      <RecordHeader
        icon={Database}
        title={s.name}
        meta={
          <>
            <span className="text-2xs font-semibold text-accent-text">Data source</span>
            <StatusBadge kind="record" value={s.status} />
            <span className="font-mono">{s.source_code}</span>
          </>
        }
        actions={
          <>
            <AuditTrailLink entityType="data_source" uuid={s.source_uuid} label={s.name} />
            {canEdit && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                  <Pencil className="size-4" />
                  Edit
                </Button>
                {/* The register's Suspend, here too (2026-11-11). */}
                {s.status === "active" && (
                  <SuspendRecord kind="source" uuid={s.source_uuid} name={s.name} />
                )}
                {s.status === "suspended" && (
                  <ReinstateRecord kind="source" uuid={s.source_uuid} name={s.name} />
                )}
              </>
            )}
          </>
        }
        facts={[
          {
            label: "Processor",
            value: (s.processor_uuid && s.processor_name) || "First party",
            icon: Building2,
            href:
              s.processor_uuid && s.processor_name
                ? `/processors/${s.processor_uuid}`
                : undefined,
          },
          { label: "Role", value: humanise(s.source_role), icon: Tag },
          {
            label: "Exchange",
            value: humanise(s.exchange_mode),
            icon: ArrowLeftRight,
          },
          {
            label: "Authoritative for",
            value: `${s.is_authoritative_for.length} ${
              s.is_authoritative_for.length === 1 ? "identifier" : "identifiers"
            }`,
            icon: ListChecks,
          },
          { label: "Accountable", value: s.owner_name || "Nobody yet", icon: UserRound },
          { label: "Registered", value: formatDate(s.created_at), icon: CalendarDays },
        ]}
      />

      <div className="rb-two">
        <Section icon={Building2} title="Who runs it">
          <Facts columns={1}>
            <FactOf icon={Building2} label="Processor">
              {s.processor_uuid && s.processor_name ? (
                <Link
                  href={`/processors/${s.processor_uuid}`}
                  className="text-accent-text hover:underline"
                >
                  {s.processor_name}
                </Link>
              ) : (
                "First party - the organisation runs it itself"
              )}
            </FactOf>
            <FactOf icon={Handshake} label="Collected by">
              {s.is_in_house === null
                ? "Not known"
                : s.is_in_house
                  ? "In-house"
                  : "A third party"}
            </FactOf>
            <FactOf icon={UserRound} label="Accountable">
              {s.owner_name ?? "Nobody yet"}
              {s.owner_role === "rco" && (
                <span className="rb-line block">R&amp;D Collection Owner</span>
              )}
            </FactOf>
          </Facts>
        </Section>

        <Section icon={ArrowLeftRight} title="How it exchanges data">
          <Facts>
            <FactOf icon={Tag} label="Role">
              {humanise(s.source_role)}
            </FactOf>
            <FactOf icon={Upload} label="Exchange">
              {humanise(s.exchange_mode)}
            </FactOf>
            <FactOf icon={Fingerprint} label="Identifier scheme">
              {s.id_scheme ?? "None"}
            </FactOf>
            <FactOf icon={CalendarDays} label="Registered">
              {formatDateTime(s.created_at)}
            </FactOf>
            <FactOf icon={ShieldCheck} label="Authoritative for" wide>
              {s.is_authoritative_for.length === 0
                ? "Nothing - it never overwrites our values"
                : s.is_authoritative_for.map(humanise).join(", ")}
            </FactOf>
          </Facts>
        </Section>
      </div>

      <Dialog open={editing} onOpenChange={(o) => !o && setEditing(false)}>
        <DialogContent icon={Database} title="Edit data source" size="lg">
          {editing && <SourceForm source={s} onDone={() => setEditing(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function BackLink() {
  return (
    <Link
      href="/sources"
      className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Data sources
    </Link>
  );
}
