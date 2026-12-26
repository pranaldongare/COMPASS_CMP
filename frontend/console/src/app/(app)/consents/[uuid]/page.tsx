/**
 * One consent record, staff view.
 *
 * This page is the evidence. If a regulator asks "prove she consented", the
 * answer is what is on this screen: which notice she was shown, its content
 * hash, when the server served it, when she acted, and which purposes she
 * agreed to one by one.
 *
 * Two things are deliberate:
 *
 * - **Purposes are listed individually with a yes/no**, never summarised as
 *   "3 of 5". Consent under the Act is per purpose; a count hides which ones.
 * - **The staff view shows contact details and nothing else personal.** The
 *   asset list says *which* assets contain her, not what is in them.
 *
 * A withdrawal is a record in its own right - it supersedes rather than edits -
 * so a withdrawal record here is complete and correct, not a defaced consent.
 */
"use client";

import {
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  Check,
  Database,
  Eye,
  FileCheck,
  Fingerprint,
  FolderKanban,
  Hash,
  IdCard,
  Languages,
  LayoutGrid,
  ListChecks,
  Mail,
  MapPin,
  MousePointerClick,
  Phone,
  ScrollText,
  ShieldCheck,
  UserRound,
  X,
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
import { AuditTrailLink } from "@/components/data-display/audit-link";
import { ErrorFor } from "@/components/errors";
import { PageHeader } from "@/components/layout/app-shell";
import { RecordHeader } from "@/components/layout/record-header";

import { Th } from "@/components/data-display/column-head";
import { Alert, Badge, Skeleton, Table, Td, Tr } from "@/components/ui/primitives";
import { softBreak } from "@/components/ui/soft-break";
import { StatusBadge } from "@/components/ui/status";
import { Tab, TabList, TabPanel, Tabs, useHashTab } from "@/components/ui/tabs";
import { useConsent, useConsentAssets, useConsentGrants } from "@/features/consent";
import { DownloadConsentRecord } from "@/features/consent/components";
import type { PurposeGrant } from "@/types";
import {
  formatDate,
  formatDateTime,
  formatDuration,
  humanise,
  shortHash,
} from "@/lib/format";
import { RichText } from "@/components/data-display/rich-text";

const TABS = ["overview", "assets"] as const;
type ConsentTab = (typeof TABS)[number];
/** Cards addressed by fragment, mapped to the tab that holds them. `#assets`
 *  is the tab's own name today; listed so the card's id keeps landing if the
 *  tab is ever renamed. */
const SECTIONS: Record<string, ConsentTab> = {
  assets: "assets",
};

export default function ConsentDetailPage() {
  const { uuid } = useParams<{ uuid: string }>();

  const consent = useConsent(uuid);
  const grants = useConsentGrants(uuid);
  const assets = useConsentAssets(uuid);
  // Above the early returns, so the hooks run in the same order every render.
  const [tab, setTab] = useHashTab(TABS, "overview", SECTIONS);

  if (consent.error && (!consent.data || !consent.error.isTransient)) {
    return (
      <ErrorFor
        error={consent.error}
        what="consent record"
        back={{ href: "/consents", label: "All consents" }}
      />
    );
  }

  if (consent.isLoading || !consent.data) {
    return (
      <>
        <PageHeader title="Consent record" breadcrumb={<BackLink />} />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Skeleton className="h-80" />
          <Skeleton className="h-64" />
        </div>
      </>
    );
  }

  const record = consent.data;
  const granted = (grants.data ?? []).filter((g) => g.granted).length;
  const refused = (grants.data ?? []).length - granted;

  // The derived status, computed the same way the register computes it:
  // withdrawn only when a withdrawal left nothing granted. One purpose of
  // several withdrawn is partial - the rest go on.
  const status =
    record.is_withdrawal && granted === 0
      ? "withdrawn"
      : granted === 0
        ? "declined"
        : refused === 0
          ? "consented"
          : "partial";

  return (
    <>
      {/* The trail, then the record's summary card (2026-10-10, the detail
          look the user settled on): who, the derived status and where, over
          the four figures a reviewer checks first. The per-purpose lines stay
          on the Overview - the count in the strip does not replace them. */}
      <PageHeader heading={false} title={record.subject_name} breadcrumb={<BackLink />} />
      <RecordHeader
        icon={FileCheck}
        title={record.subject_name}
        meta={
          <>
            <span className="text-2xs font-semibold text-accent-text">Consent</span>
            <StatusBadge kind="consent" value={status} />
            {/* A withdrawal may leave some purposes agreed, and the status then reads as
                partial: said here, or nothing on the page would say what this record is. */}
            {record.is_withdrawal && status !== "withdrawn" && <span>Withdrawal</span>}
          </>
        }
        actions={
          <>
            <DownloadConsentRecord uuid={record.consent_uuid} />
            <AuditTrailLink
              entityType="consent_artefact"
              uuid={record.consent_uuid}
              label={`${record.subject_name} — ${record.project_name}`}
            />
          </>
        }
        lead={{
          label: "Purposes agreed",
          value: grants.data ? `${granted} of ${granted + refused}` : "—",
          share: granted + refused > 0 ? granted / (granted + refused) : 0,
        }}
        facts={[
          {
            label: "Assets",
            value: assets.data ? assets.data.length : "—",
            icon: Database,
            href: "#assets",
          },
          {
            label: "Notice",
            value: `${record.notice_code} v${record.version}`,
            icon: ScrollText,
          },
          {
            label: "Acted",
            value: formatDate(record.affirmative_action_at),
            icon: MousePointerClick,
          },
          {
            label: "Project",
            value: record.project_name,
            icon: FolderKanban,
            href: `/projects/${record.project_uuid}`,
          },
          { label: "Site", value: record.site_label, icon: MapPin },
          { label: "Language", value: humanise(record.language_code), icon: Languages },
        ]}
      />

      <Tabs value={tab} onValueChange={setTab} label="Consent sections" layout="underline">
        <TabList className="tabs-line">
          <Tab value="overview" icon={LayoutGrid}>
            Overview
          </Tab>
          <Tab value="assets" icon={Database} count={assets.data?.length}>
            Assets
          </Tab>
        </TabList>

        <TabPanel value="overview" className="rb-body">
          {/* How many were agreed to is the head's own figure. */}
          <Section icon={ListChecks} title="Purposes" open>
            {grants.isLoading ? (
              <Skeleton className="h-40" />
            ) : grants.error ? (
              <Alert tone="danger">{grants.error.userMessage()}</Alert>
            ) : (grants.data ?? []).length === 0 ? (
              <Nothing icon={ListChecks}>
                This record carries no purposes, which should not happen. Tell the Privacy
                Office.
              </Nothing>
            ) : (
              <Rows facts={2}>
                {(grants.data ?? []).map((grant) => (
                  <GrantRow key={grant.purpose_uuid} grant={grant} />
                ))}
              </Rows>
            )}
          </Section>

          {/* The notice's language, the site and the project are in the head's card. */}
          <Section icon={ShieldCheck} title="Evidence">
            <Facts columns={3}>
              <FactOf icon={ScrollText} label="Notice">
                <Link
                  href={`/notices/${record.notice_uuid}`}
                  className="text-accent-text hover:underline"
                >
                  {record.notice_code}
                </Link>{" "}
                v{record.version}
              </FactOf>
              <FactOf icon={MousePointerClick} label="Action">
                {humanise(record.action_type)}
              </FactOf>
              <FactOf icon={Eye} label="Served at">
                {formatDateTime(record.served_at)}
              </FactOf>
              <FactOf icon={CalendarClock} label="Acted at">
                {formatDateTime(record.affirmative_action_at)}
              </FactOf>
              <FactOf icon={Fingerprint} label="Content hash">
                <span title={record.notice_content_hash}>
                  {shortHash(record.notice_content_hash)}
                </span>
              </FactOf>
              <FactOf icon={CalendarDays} label="Recorded">
                {formatDateTime(record.created_at)}
              </FactOf>
            </Facts>
          </Section>

          <Section icon={UserRound} title="Data subject">
            <Facts columns={3}>
              <FactOf icon={Mail} label="Email">
                {softBreak(record.subject_email)}
              </FactOf>
              <FactOf icon={Phone} label="Mobile">
                {record.subject_mobile ?? "—"}
              </FactOf>
              {/* The three numbers the Data Collection Tool is given, and a
                    collection owner quotes (2026-11-12). */}
              <FactOf icon={FileCheck} label="Consent ID">
                {record.consent_no}
              </FactOf>
              <FactOf icon={IdCard} label="Person ID">
                {record.person_no}
              </FactOf>
              <FactOf icon={FolderKanban} label="Project ID">
                {record.project_no}
              </FactOf>
              <FactOf icon={Hash} label="Record">
                <span title={record.consent_uuid}>{shortHash(record.consent_uuid)}</span>
              </FactOf>
            </Facts>
          </Section>
        </TabPanel>

        <TabPanel value="assets" className="rb-body">
          <Section id="assets" icon={Database} title="Assets containing this person" open>
            {assets.isLoading ? (
              <Skeleton className="h-24" />
            ) : assets.error ? (
              <Alert tone={assets.error.isForbidden ? "info" : "danger"}>
                {assets.error.isForbidden
                  ? "Your role does not permit the asset lookup."
                  : assets.error.userMessage()}
              </Alert>
            ) : (assets.data ?? []).length === 0 ? (
              <Nothing icon={Database}>
                Nothing collected has been mapped to this person yet
              </Nothing>
            ) : (
              <Table>
                <caption className="sr-only">
                  Assets containing {record.subject_name}
                </caption>
                <thead>
                  <tr>
                    <Th>Asset</Th>
                    <Th>Source</Th>
                    <Th>Collected</Th>
                    <Th>Role</Th>
                    <Th>Disposition</Th>
                  </tr>
                </thead>
                <tbody>
                  {(assets.data ?? []).map((asset) => (
                    <Tr key={asset.asset_uuid}>
                      <Td>
                        <p className="font-medium">{asset.source_asset_ref}</p>
                        <p className="text-xs text-text-subtle">
                          {humanise(asset.asset_type)}
                        </p>
                      </Td>
                      <Td>
                        <p>{asset.source_name}</p>
                        <p className="text-xs text-text-subtle">{asset.source_code}</p>
                      </Td>
                      <Td className="whitespace-nowrap">
                        {formatDate(asset.collected_on)}
                      </Td>
                      <Td>{asset.subject_role ? humanise(asset.subject_role) : "—"}</Td>
                      <Td>
                        {asset.disposition ? (
                          <Badge tone={asset.disposition === "erased" ? "neutral" : "info"}>
                            {humanise(asset.disposition)}
                          </Badge>
                        ) : (
                          <span className="text-text-subtle">Retained</span>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Section>
        </TabPanel>
      </Tabs>
    </>
  );
}

function GrantRow({ grant }: { grant: PurposeGrant }) {
  return (
    <Row
      icon={grant.granted ? Check : X}
      title={grant.name}
      line={grant.purpose_code}
      facts={[
        { label: "Lawful basis", value: humanise(grant.lawful_basis) },
        { label: "Kept for", value: formatDuration(grant.retention_period) },
      ]}
      // The word carries the meaning; the colour only reinforces it.
      status={
        <Badge tone={grant.granted ? "success" : "neutral"} dot>
          {grant.granted ? "Agreed" : "Not agreed"}
        </Badge>
      }
    >
      <RichText text={grant.description} />
      <p>Data used: {grant.data_categories.map(humanise).join(", ")}</p>
    </Row>
  );
}

function BackLink() {
  return (
    <Link href="/consents" className="inline-flex items-center gap-1.5 hover:text-text">
      <ArrowLeft className="size-3.5" aria-hidden="true" />
      All consents
    </Link>
  );
}
