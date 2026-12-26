/**
 * Collection detail.
 *
 * The number that matters on this page is **unaccounted**: declared minus
 * mapped. A rejected import is obvious and gets fixed. The dangerous outcome is
 * 500 assets declared, 480 mapped, and 20 sitting in an unlawful state that
 * nobody is looking at — so the reconciliation is the first thing on the screen,
 * not a statistic buried under a table.
 *
 * `has_unmapped_subjects` on an asset is the second half of the same control:
 * the asset arrived, but somebody in it has no consent behind them.
 */
"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  Database,
  FileWarning,
  FolderKanban,
  Layers,
  ListOrdered,
  MapPin,
  Scale,
  Upload,
  UserRound,
  Waypoints,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import { FactOf, Facts, Nothing, Section } from "@/components/layout/record-body";
import { ErrorFor } from "@/components/errors";
import { PageHeader } from "@/components/layout/app-shell";
import { RecordHeader } from "@/components/layout/record-header";
import { Meter } from "@/components/ui/charts";

import { AuditTrailLink } from "@/components/data-display/audit-link";
import { Th } from "@/components/data-display/column-head";
import { Alert, Badge, Mono, Skeleton, Table, Td, Tr } from "@/components/ui/primitives";
import {
  useCollection,
  useCollectionAssets,
  useCollectionExceptions,
} from "@/features/exchange";
import { formatDate, formatDateTime, humanise } from "@/lib/format";
import { useReturnTo } from "@/lib/navigation/return-to";

export default function CollectionDetailPage() {
  const { uuid } = useParams<{ uuid: string }>();

  const collection = useCollection(uuid);
  const assets = useCollectionAssets(uuid);
  const exceptions = useCollectionExceptions(uuid);

  if (collection.error && (!collection.data || !collection.error.isTransient)) {
    return (
      <ErrorFor
        error={collection.error}
        what="collection"
        back={{ href: "/collections", label: "All collections" }}
      />
    );
  }

  if (collection.isLoading || !collection.data) {
    return (
      <>
        <PageHeader title="Collection" breadcrumb={<BackLink />} />
        <Skeleton className="h-80" />
      </>
    );
  }

  const record = collection.data;

  // `declared_asset_count` is an optional manifest column. Zero means the source
  // asserted nothing, which is not the same as asserting zero - and calling that
  // "reconciled" would be the reconciliation control quietly passing itself.
  const declared = record.declared_asset_count > 0;
  const reconciled = declared && record.unaccounted === 0;

  return (
    <>
      {/* The trail, then the collection's summary card (2026-10-10, the
          detail look): the four counts that were a tile strip are its facts,
          each keeping what its tile said beside the figure. One view, no tabs. */}
      <PageHeader
        heading={false}
        title={record.source_collection_ref}
        breadcrumb={<BackLink />}
      />
      <RecordHeader
        icon={Layers}
        title={record.source_collection_ref}
        meta={
          <>
            <span className="text-2xs font-semibold text-accent-text">Collection</span>
            <Badge tone={!declared ? "neutral" : reconciled ? "success" : "warning"} dot>
              {!declared
                ? "Nothing declared"
                : reconciled
                  ? "Reconciled"
                  : `${record.unaccounted} unaccounted`}
            </Badge>
          </>
        }
        actions={
          <AuditTrailLink
            entityType="collection"
            uuid={record.collection_uuid}
            label={record.source_collection_ref}
          />
        }
        lead={
          declared
            ? {
                label: `${record.mapped_asset_count} of ${record.declared_asset_count} mapped`,
                share: record.mapped_asset_count / record.declared_asset_count,
              }
            : {
                label: record.mapped_asset_count === 1 ? "Asset mapped" : "Assets mapped",
                value: record.mapped_asset_count,
              }
        }
        facts={[
          {
            label: "Declared",
            value: declared ? record.declared_asset_count : "Not stated",
            icon: ListOrdered,
          },
          {
            label: "Unaccounted",
            value: !declared
              ? "—"
              : reconciled
                ? `${record.unaccounted} · fully reconciled`
                : `${record.unaccounted} · needs attention`,
            icon: AlertTriangle,
          },
          {
            label: "Assets flagged",
            value: !exceptions.data
              ? "—"
              : exceptions.data.flagged_asset_count > 0
                ? `${exceptions.data.flagged_asset_count} · no consent`
                : 0,
            icon: FileWarning,
          },
          {
            label: "Project",
            value: record.project_name,
            icon: FolderKanban,
            href: `/projects/${record.project_uuid}`,
          },
          { label: "Source", value: record.source_name, icon: Database },
          {
            label: "Collected",
            value: formatDate(record.collected_on),
            icon: CalendarDays,
          },
        ]}
      />

      {declared && !reconciled && (
        <Alert tone="warning" title="This collection does not reconcile" className="mb-5">
          <strong>{record.unaccounted}</strong> of {record.declared_asset_count} declared
          assets have nothing recording who is in them. Ask the source for the missing
          manifest rows.
        </Alert>
      )}

      <div className="rb-body">
        <div className="rb-two">
          <Section icon={Scale} title="Reconciliation">
            {declared ? (
              <Meter
                label="Assets mapped"
                value={record.mapped_asset_count}
                max={record.declared_asset_count}
                caption={
                  reconciled
                    ? "Every declared asset has a manifest row behind it."
                    : "The gap is assets collected with nobody recorded in them."
                }
              />
            ) : (
              // A ratio needs a denominator. Drawing a meter against zero would
              // invent a limit the source never gave.
              <p className="text-sm leading-relaxed text-text-muted">
                <strong className="text-text">{record.mapped_asset_count}</strong> mapped,
                with no declared count to compare against. The source gives one in the
                manifest&apos;s <Mono>declared_asset_count</Mono> column.
              </p>
            )}
          </Section>

          <Section icon={Waypoints} title="Provenance">
            {/* The project, the source and the day are in the head's card. */}
            <Facts>
              <FactOf icon={Database} label="Source code">
                {record.source_code}
              </FactOf>
              <FactOf icon={MapPin} label="Site">
                {record.site_label ?? "—"}
              </FactOf>
              <FactOf icon={UserRound} label="Agent">
                {record.agent_ref ?? "—"}
              </FactOf>
              <FactOf icon={Upload} label="Import batch">
                <Link
                  href={`/imports/${record.batch_uuid}`}
                  className="text-accent-text hover:underline"
                >
                  View batch
                </Link>
              </FactOf>
              <FactOf icon={CalendarClock} label="Recorded">
                {formatDateTime(record.created_at)}
              </FactOf>
            </Facts>
          </Section>
        </div>

        <Section icon={Layers} title="Assets" open>
          {assets.isLoading ? (
            <Skeleton className="h-32" />
          ) : assets.error ? (
            <Alert tone="danger">{assets.error.userMessage()}</Alert>
          ) : (assets.data ?? []).length === 0 ? (
            <Nothing icon={Layers}>No assets mapped</Nothing>
          ) : (
            <Table>
              <caption className="sr-only">
                Assets in {record.source_collection_ref}
              </caption>
              <thead>
                <tr>
                  <Th>Asset</Th>
                  <Th>Type</Th>
                  <Th className="text-right">Subjects</Th>
                  <Th className="text-right">Bystanders</Th>
                  <Th>State</Th>
                </tr>
              </thead>
              <tbody>
                {(assets.data ?? []).map((asset) => (
                  <Tr key={asset.asset_uuid}>
                    <Td>
                      <p className="font-medium">{asset.source_asset_ref}</p>
                      <Mono className="text-2xs">{asset.storage_ref}</Mono>
                    </Td>
                    <Td>{humanise(asset.asset_type)}</Td>
                    <Td className="tabular text-right">{asset.subject_count}</Td>
                    <Td className="tabular text-right">
                      {asset.bystander_count > 0 ? (
                        <span className="text-warning-text">{asset.bystander_count}</span>
                      ) : (
                        asset.bystander_count
                      )}
                    </Td>
                    <Td>
                      {asset.has_unmapped_subjects ? (
                        <Badge tone="warning" dot>
                          Unmapped subjects
                        </Badge>
                      ) : (
                        <Badge tone="success" dot>
                          Accounted for
                        </Badge>
                      )}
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
  // Opened from its project's page, it goes back there; otherwise to the
  // register, as filtered when it was left.
  const from = useReturnTo(["/collections", "/projects"]);
  const toProject = from?.startsWith("/projects/");
  return (
    <Link
      href={from ?? "/collections"}
      className="inline-flex items-center gap-1.5 hover:text-text"
    >
      <ArrowLeft className="size-3.5" aria-hidden="true" />
      {toProject ? "Back to the project" : "All collections"}
    </Link>
  );
}
