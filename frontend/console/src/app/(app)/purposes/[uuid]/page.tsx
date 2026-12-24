/**
 * Purpose detail.
 *
 * A purpose is the unit consent is given against, so this page answers two
 * questions: what exactly was promised, and where is that promise already in
 * force.
 *
 * The usage list is the reason retirement is not a delete. A purpose attached to
 * a published notice cannot be retired, because people have already consented
 * against those words - so the block is shown here, with the notices causing it,
 * before anyone reaches for the button.
 */
"use client";

import {
  ArrowLeft,
  CheckCircle2,
  Hash,
  History as HistoryIcon,
  Hourglass,
  LayoutGrid,
  Lock,
  Pencil,
  Scale,
  ScrollText,
  Target,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import { PageHeader } from "@/components/layout/app-shell";
import { RecordHeader } from "@/components/layout/record-header";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyRecords } from "@/components/ui/graphics";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  Skeleton,
  Table,
  Td,
  Th,
  Tr,
} from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import { Tab, TabList, TabPanel, Tabs, useHashTab } from "@/components/ui/tabs";
import { AuditTrailLink } from "@/components/data-display/audit-link";
import {
  useActivatePurpose,
  usePurpose,
  usePurposeUsage,
  usePurposeVersions,
  useRetirePurpose,
} from "@/features/registry";
import { PurposeForm } from "@/features/registry/components/purpose-form";
import { formatDateTime, formatDuration, humanise } from "@/lib/format";
import { useAuth, useToast } from "@/providers";
import { RichText } from "@/components/data-display/rich-text";

const TABS = ["overview", "notices", "history"] as const;

/** What a failed call says, in words. */
function said(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "userMessage" in err
    ? (err as { userMessage: () => string }).userMessage()
    : fallback;
}

export default function PurposeDetailPage() {
  const { uuid } = useParams<{ uuid: string }>();
  const { me } = useAuth();
  const toast = useToast();
  const activate = useActivatePurpose();
  const retire = useRetirePurpose();
  const [editing, setEditing] = React.useState(false);
  const [retiring, setRetiring] = React.useState(false);

  const purpose = usePurpose(uuid);
  const usage = usePurposeUsage(uuid);
  const versions = usePurposeVersions(uuid);
  // Above the early returns, so the hooks run in the same order every render.
  const [selected, setTab] = useHashTab(TABS, "overview");

  if (purpose.error) {
    return (
      <>
        <PageHeader title="Purpose" breadcrumb={<BackLink />} />
        <Alert tone="danger" title="Could not load this purpose">
          {purpose.error.isForbidden
            ? "You don't have access to this record. Go back to your dashboard, or ask your administrator if you need it."
            : purpose.error.userMessage()}
        </Alert>
      </>
    );
  }

  if (purpose.isLoading || !purpose.data) {
    return (
      <>
        <PageHeader title="Purpose" breadcrumb={<BackLink />} />
        <Skeleton className="h-80" />
      </>
    );
  }

  const record = purpose.data;
  const usageItems = usage.data?.items ?? [];
  const retirable = usage.data?.retirable ?? null;

  // Versions are DPO/admin only. A 403 hides the history rather than
  // showing an error nobody can act on; one version has no history to show.
  const showHistory = !versions.error && (versions.data?.length ?? 0) > 1;
  // A hash naming the history tab when it is not drawn falls back to Overview.
  const tab = selected === "history" && !showHistory ? "overview" : selected;
  const published = usageItems.filter((item) => item.status === "published").length;
  // The register's own actions, here too (2026-11-11): edit and activate a
  // draft, retire an active purpose no published notice still offers.
  const canWrite = me?.writes.includes("purpose") ?? false;

  async function onActivate() {
    try {
      await activate.mutateAsync(record.purpose_uuid);
      toast.success("Purpose activated", "Notices can now use it.");
    } catch (err) {
      toast.error("Could not activate", said(err, "Please try again."));
    }
  }

  return (
    <>
      {/* The trail, then the purpose's summary card (2026-10-10, the detail
          look the user settled on): its name, status and code over the four
          terms people ask about first. */}
      <PageHeader heading={false} title={record.name} breadcrumb={<BackLink />} />
      <RecordHeader
        icon={Target}
        title={record.name}
        meta={
          <>
            <span className="text-2xs font-semibold tracking-wider text-accent-text uppercase">
              Purpose
            </span>
            <StatusBadge kind="purpose" value={record.status} />
            <span>{record.purpose_code}</span>
          </>
        }
        actions={
          <>
            <AuditTrailLink entityType="purpose" uuid={record.purpose_uuid} label={record.name} />
            {canWrite && (record.status === "draft" || record.status === "active") ? (
              record.status === "draft" ? (
                <>
                  <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                    <Pencil className="size-4" />
                    Edit
                  </Button>
                  <Button variant="primary" size="sm" loading={activate.isPending} onClick={onActivate}>
                    <CheckCircle2 className="size-4" />
                    Activate
                  </Button>
                </>
              ) : retirable !== false ? (
                <Button variant="danger" size="sm" onClick={() => setRetiring(true)}>
                  <XCircle className="size-4" />
                  Retire
                </Button>
              ) : null
            ) : null}
          </>
        }
        facts={[
          {
            label: "Used by notices",
            value: usage.data ? `${usage.data.total} (${published} published)` : "—",
            icon: ScrollText,
            tint: 0,
            href: "#notices",
          },
          { label: "Version", value: `v${record.version}`, icon: Hash, tint: 1 },
          {
            label: "Lawful basis",
            value: humanise(record.lawful_basis),
            icon: Scale,
            tint: 2,
          },
          {
            label: "Retention",
            value: formatDuration(record.retention_period),
            icon: Hourglass,
            tint: 3,
          },
        ]}
      />

      {/* Above the tabs: it explains the notices tab and the missing retire. */}
      {retirable === false && (
        <Alert tone="info" className="mb-5">
          <p className="flex items-start gap-2 leading-relaxed">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              This purpose is attached to a published notice, so it cannot be retired.
              People have already consented against these words; retiring it would leave
              their consent pointing at nothing.
            </span>
          </p>
        </Alert>
      )}

      <Tabs value={tab} onValueChange={setTab} label="Purpose sections" layout="underline">
        <TabList>
          <Tab value="overview" icon={LayoutGrid}>
            Overview
          </Tab>
          <Tab value="notices" icon={ScrollText} count={usage.data?.total}>
            Notices
          </Tab>
          {showHistory && (
            <Tab value="history" icon={HistoryIcon} count={versions.data?.length}>
              Version history
            </Tab>
          )}
        </TabList>

        <TabPanel value="overview">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
            <div className="min-w-0 space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>What was promised</CardTitle>
                </CardHeader>
                <CardBody className="space-y-4">
                  <section>
                    <h3 className="text-2xs font-semibold tracking-wider text-text-subtle uppercase">
                      Description
                    </h3>
                    <RichText
                      text={record.description}
                      className="mt-1 text-sm leading-relaxed text-text-muted"
                    />
                  </section>
                  <section>
                    <h3 className="text-2xs font-semibold tracking-wider text-text-subtle uppercase">
                      Uses
                    </h3>
                    <RichText
                      text={record.uses}
                      className="mt-1 text-sm leading-relaxed text-text-muted"
                    />
                  </section>
                  <section>
                    <h3 className="text-2xs font-semibold tracking-wider text-text-subtle uppercase">
                      Data categories
                    </h3>
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {record.data_categories.map((category) => (
                        <li key={category}>
                          <Badge tone="neutral">{humanise(category)}</Badge>
                        </li>
                      ))}
                    </ul>
                  </section>
                </CardBody>
              </Card>
            </div>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Terms</CardTitle>
                </CardHeader>
                <CardBody>
                  <DescriptionList>
                    <DescriptionItem term="Code">{record.purpose_code}</DescriptionItem>
                    <DescriptionItem term="Version">{record.version}</DescriptionItem>
                    <DescriptionItem term="Lawful basis">
                      {humanise(record.lawful_basis)}
                    </DescriptionItem>
                    <DescriptionItem term="Retention">
                      {formatDuration(record.retention_period)}
                    </DescriptionItem>
                    <DescriptionItem term="Created">
                      {formatDateTime(record.created_at)}
                    </DescriptionItem>
                  </DescriptionList>
                </CardBody>
              </Card>
            </div>
          </div>
        </TabPanel>

        <TabPanel value="notices">
          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>Notices using this purpose</CardTitle>
              <span className="tabular rounded-full bg-bg-inset px-2.5 py-0.5 text-xs font-medium text-text-muted">
                {usage.data?.total ?? 0}
              </span>
            </CardHeader>

            {usage.isLoading ? (
              <CardBody>
                <Skeleton className="h-24" />
              </CardBody>
            ) : usage.error ? (
              <CardBody>
                <Alert tone={usage.error.isForbidden ? "info" : "danger"}>
                  {usage.error.isForbidden
                    ? "Your role does not permit the usage lookup."
                    : usage.error.userMessage()}
                </Alert>
              </CardBody>
            ) : usageItems.length === 0 ? (
              <EmptyState
                illustration={<EmptyRecords />}
                title="Not attached to any notice"
                description="Nobody has been asked to consent to this purpose yet."
              />
            ) : (
              <Table>
                <caption className="sr-only">Notices using {record.name}</caption>
                <thead>
                  <tr>
                    <Th>Notice</Th>
                    <Th>Project</Th>
                    <Th>Status</Th>
                    <Th>Required</Th>
                    <Th>Published</Th>
                  </tr>
                </thead>
                <tbody>
                  {usageItems.map((item) => (
                    <Tr key={item.notice_uuid}>
                      <Td>
                        <Link
                          href={`/notices/${item.notice_uuid}`}
                          className="font-medium text-accent-text hover:underline"
                        >
                          {item.notice_code}
                        </Link>
                        <p className="text-xs text-text-subtle">version {item.version}</p>
                      </Td>
                      <Td>{item.project_name}</Td>
                      <Td>
                        <StatusBadge kind="notice" value={item.status} />
                      </Td>
                      <Td>
                        {item.is_mandatory ? (
                          <Badge tone="warning">Mandatory</Badge>
                        ) : (
                          <span className="text-text-subtle">Optional</span>
                        )}
                      </Td>
                      <Td className="whitespace-nowrap text-text-muted">
                        {item.published_at ? formatDateTime(item.published_at) : "—"}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </TabPanel>

        {/* Versions are DPO/admin only, so the tab is drawn under the same gate
            the card had (showHistory). */}
        {showHistory && (
          <TabPanel value="history">
            <Card>
              <CardHeader>
                <CardTitle>Version history</CardTitle>
              </CardHeader>
              <CardBody>
                <ul className="space-y-2.5">
                  {versions.data?.map((version) => (
                    <li
                      key={version.purpose_uuid}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="text-text-muted">
                        Version {version.version}
                        {version.purpose_uuid === record.purpose_uuid && (
                          <span className="ml-1.5 text-xs text-accent-text">current</span>
                        )}
                      </span>
                      <StatusBadge kind="purpose" value={version.status} dot={false} />
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          </TabPanel>
        )}
      </Tabs>

      <Dialog open={editing} onOpenChange={(o) => !o && setEditing(false)}>
        <DialogContent title="Edit purpose" description="Drafts only." size="lg">
          {editing && <PurposeForm purpose={record} onDone={() => setEditing(false)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={retiring}
        onOpenChange={(o) => !o && setRetiring(false)}
        title={`Retire ${record.name}?`}
        confirmLabel="Retire purpose"
        loading={retire.isPending}
        consequence={
          <p>
            It can no longer be attached to a notice. Existing notices that already carry it
            are unaffected — and if any published notice references it, the server will
            refuse, because retiring it would leave a live notice offering something the
            registry says no longer exists.
          </p>
        }
        onConfirm={async () => {
          try {
            await retire.mutateAsync(record.purpose_uuid);
            toast.success("Purpose retired");
            setRetiring(false);
          } catch (err) {
            toast.error("Could not retire", said(err, "Please try again."));
          }
        }}
      />
    </>
  );
}

function BackLink() {
  return (
    <Link href="/purposes" className="inline-flex items-center gap-1.5 hover:text-text">
      <ArrowLeft className="size-3.5" aria-hidden="true" />
      All purposes
    </Link>
  );
}
