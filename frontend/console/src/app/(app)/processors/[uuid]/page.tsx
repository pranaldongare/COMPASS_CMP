/**
 * One processor, to read (2026-10-09).
 *
 * The register only offered Edit and Respondents. This is the processor as it
 * stands - what it is, where it is, its contract and security confirmation -
 * with the data sources it operates and who answers rights tickets for it.
 * Editing is a button here for those who may.
 *
 * Laid out as the other record pages (2026-10-10): a summary card over three
 * underline tabs - the processor itself, the sources it runs, and who answers
 * for it. The fragment names the tab, so each can be linked to.
 */
"use client";

import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Database,
  FileText,
  Globe,
  Handshake,
  LayoutGrid,
  Pencil,
  Shapes,
  ShieldCheck,
  Tag,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import {
  FactOf,
  Facts,
  Nothing,
  Row,
  Rows,
  Section,
} from "@/components/layout/record-body";
import { ErrorFor } from "@/components/errors";
import { PageHeader } from "@/components/layout/app-shell";
import { RecordHeader } from "@/components/layout/record-header";
import { Dialog, DialogContent } from "@/components/ui/dialog";

import { Button, Skeleton } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import { Tab, TabList, TabPanel, Tabs, useHashTab } from "@/components/ui/tabs";
import { AuditTrailLink } from "@/components/data-display/audit-link";
import { ProcessorForm } from "@/features/registry/components/forms";
import { RespondentsPanel } from "@/features/registry/components/respondents";
import { useProcessor, useSources } from "@/features/registry";
import { formatDate, formatDateTime, humanise } from "@/lib/format";
import {
  ReinstateRecord,
  SuspendRecord,
} from "@/features/registry/components/suspend-record";
import { useAuth } from "@/providers";

const TABS = ["overview", "sources", "respondents"] as const;

export default function ProcessorDetailPage() {
  const { uuid } = useParams<{ uuid: string }>();
  const { me } = useAuth();
  const processor = useProcessor(uuid);
  const sources = useSources({ processor: uuid, limit: 100 });
  const [editing, setEditing] = React.useState(false);
  const [tab, setTab] = useHashTab(TABS, "overview");
  const canEdit = me?.role === "dpo" || me?.role === "admin";

  if (processor.error && (!processor.data || !processor.error.isTransient)) {
    return (
      <ErrorFor
        error={processor.error}
        what="processor"
        back={{ href: "/processors", label: "All processors" }}
      />
    );
  }
  if (processor.isLoading || !processor.data) {
    return (
      <>
        <PageHeader title="Processor" breadcrumb={<BackLink />} />
        <Skeleton className="h-80" />
      </>
    );
  }

  const p = processor.data;
  const operated = sources.data?.items ?? [];
  return (
    <>
      <PageHeader heading={false} title={p.legal_name} breadcrumb={<BackLink />} />
      <RecordHeader
        icon={Building2}
        title={p.legal_name}
        meta={
          <>
            <span className="text-2xs font-semibold text-accent-text">Processor</span>
            <StatusBadge kind="record" value={p.status} />
          </>
        }
        actions={
          <>
            <AuditTrailLink
              entityType="processor"
              uuid={p.processor_uuid}
              label={p.legal_name}
            />
            {canEdit && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                  <Pencil className="size-4" />
                  Edit
                </Button>
                {/* The register's Suspend, here too (2026-11-11). */}
                {p.status === "active" && (
                  <SuspendRecord
                    kind="processor"
                    uuid={p.processor_uuid}
                    name={p.legal_name}
                  />
                )}
                {p.status === "suspended" && (
                  <ReinstateRecord
                    kind="processor"
                    uuid={p.processor_uuid}
                    name={p.legal_name}
                  />
                )}
              </>
            )}
          </>
        }
        lead={{
          label: sources.data?.total === 1 ? "Data source" : "Data sources",
          value: sources.data?.total ?? "—",
          href: "#sources",
        }}
        facts={[
          { label: "Type", value: humanise(p.type), icon: Shapes },
          {
            label: "Run by",
            value: p.is_in_house ? "Us, in-house" : "A third party",
            icon: Building2,
          },
          {
            label: "Country",
            value: p.location_country ?? "Not recorded",
            icon: Globe,
          },
          {
            label: "Contract",
            value: p.contract_ref || "—",
            icon: FileText,
          },
          {
            label: "Security confirmed",
            value: p.security_confirmed_at
              ? formatDate(p.security_confirmed_at)
              : "Not yet",
            icon: ShieldCheck,
          },
          { label: "Registered", value: formatDate(p.created_at), icon: CalendarDays },
        ]}
      />

      <Tabs
        value={tab}
        onValueChange={setTab}
        label="Processor sections"
        layout="underline"
      >
        <TabList className="tabs-line">
          <Tab value="overview" icon={LayoutGrid}>
            Overview
          </Tab>
          <Tab value="sources" icon={Database} count={sources.data?.total ?? undefined}>
            Data sources
          </Tab>
          <Tab value="respondents" icon={Users}>
            Rights respondents
          </Tab>
        </TabList>

        {/* One column (2026-10-10): the facts above already carry what a side
            card would, so the processor's card has the width to itself. */}
        <TabPanel value="overview" className="rb-body">
          <Section icon={Building2} title="The processor">
            <Facts columns={3}>
              <FactOf icon={Tag} label="Type">
                {humanise(p.type)}
              </FactOf>
              <FactOf icon={Handshake} label="Collects for">
                {p.is_in_house ? "Us - the organisation itself" : "Us, as a third party"}
              </FactOf>
              <FactOf icon={Globe} label="Country">
                {p.location_country ??
                  "Not recorded - an export to this processor is refused until it is"}
              </FactOf>
              <FactOf icon={FileText} label="Contract">
                {p.contract_ref}
              </FactOf>
              <FactOf icon={ShieldCheck} label="Security confirmed">
                {formatDate(p.security_confirmed_at)}
              </FactOf>
              <FactOf icon={CalendarDays} label="Registered">
                {formatDateTime(p.created_at)}
              </FactOf>
            </Facts>
          </Section>
        </TabPanel>

        <TabPanel value="sources" className="rb-body">
          <Section icon={Database} title="Data sources it operates" open>
            {sources.isLoading ? (
              <Skeleton className="h-24" />
            ) : operated.length === 0 ? (
              <Nothing icon={Database}>No data source names this processor</Nothing>
            ) : (
              <Rows facts={2}>
                {operated.map((s) => (
                  <Row
                    key={s.source_uuid}
                    icon={Database}
                    title={s.name}
                    href={`/sources/${s.source_uuid}`}
                    line={s.source_code}
                    facts={[
                      { label: "Role", value: humanise(s.source_role) },
                      { label: "Accountable", value: s.owner_name ?? "Nobody yet" },
                    ]}
                    status={<StatusBadge kind="record" value={s.status} />}
                  />
                ))}
              </Rows>
            )}
          </Section>
        </TabPanel>

        <TabPanel value="respondents" className="rb-body">
          <Section icon={Users} title="Who answers rights tickets">
            <RespondentsPanel processor={p} />
          </Section>
        </TabPanel>
      </Tabs>

      <Dialog open={editing} onOpenChange={(o) => !o && setEditing(false)}>
        <DialogContent icon={Building2} title="Edit processor" size="lg">
          {editing && <ProcessorForm processor={p} onDone={() => setEditing(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function BackLink() {
  return (
    <Link
      href="/processors"
      className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Processors
    </Link>
  );
}
