/**
 * One consent, in full: how much of it she agreed to and what is known of it, then
 * its purposes, its notice and its history as three tabs. The head is the staff
 * console's record head.
 */
"use client";

import {
  CalendarDays,
  Database,
  FileCheck,
  FileDown,
  History as HistoryIcon,
  Hourglass,
  Languages,
  ListChecks,
  ScrollText,
  Share2,
  ShieldOff,
} from "lucide-react";
import * as React from "react";

import { ActivityFeed } from "@/components/data-display/activity-feed";
import { LinkedText } from "@/components/data-display/linked-text";
import { RecordHeader } from "@/components/layout/record-header";
import { Alert, Badge, Button, Card, Mono, Skeleton } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tabs";
import { downloadMyConsentRecord } from "@/features/my-consents/api";
import { LoadFailed } from "@/features/my-consents/components/load-failed";
import { WithdrawDialog } from "@/features/my-consents/components/withdraw-dialog";
import {
  useMyConsentGrants,
  useMyConsentNotice,
  useMyConsentTrail,
  useMyDisclosures,
} from "@/features/my-consents/queries";
import { actOf, canWithdraw, stateOf, times } from "@/features/my-consents/state";
import { langTag } from "@/features/public-consent/components/languages";
import { ApiError } from "@/lib/errors";
import {
  formatDate,
  formatDateTime,
  formatDuration,
  humanise,
  saveBlob,
  shortHash,
} from "@/lib/format";
import { useToast } from "@/providers";
import type { MyConsent, PurposeGrant } from "@/types";

type RecordTab = "purposes" | "notice" | "history";

export function ConsentRecord({
  consent,
  onReplaced,
}: {
  consent: MyConsent;
  /** A withdrawal is a new record that takes this one's place. */
  onReplaced: (uuid: string) => void;
}) {
  const [tab, setTab] = React.useState<RecordTab>("purposes");
  const disclosures = useMyDisclosures();
  const shared = disclosures.data?.filter(
    (d) => d.project_uuid === consent.project_uuid,
  ).length;
  // What she is about to withdraw, while she is asked: all of it, or one purpose.
  const [withdrawing, setWithdrawing] = React.useState<"all" | PurposeGrant | null>(null);
  const active = canWithdraw(consent);

  return (
    <div id="consent-detail">
      <RecordHeader
        icon={FileCheck}
        title={consent.project_name}
        meta={<StatusBadge kind="consent" value={stateOf(consent)} />}
        actions={
          <>
            <DownloadRecord consentUuid={consent.consent_uuid} />
            {active && (
              <Button
                variant="secondary"
                aria-label="Withdraw consent"
                onClick={() => setWithdrawing("all")}
              >
                <ShieldOff aria-hidden="true" />
                Withdraw
              </Button>
            )}
          </>
        }
        lead={{
          label: consent.purpose_count === 1 ? "Purpose allowed" : "Purposes allowed",
          value: `${consent.granted_count} of ${consent.purpose_count}`,
          share:
            consent.purpose_count > 0 ? consent.granted_count / consent.purpose_count : 0,
        }}
        facts={[
          {
            label: actOf(consent),
            value: formatDate(consent.affirmative_action_at),
            icon: CalendarDays,
          },
          {
            label: "Notice",
            value: `${consent.notice_code} v${consent.version}`,
            icon: ScrollText,
          },
          { label: "Language", value: humanise(consent.language_code), icon: Languages },
          {
            label: "Data shared",
            value: shared === undefined ? "—" : shared === 0 ? "Never" : times(shared),
            icon: Share2,
            href: shared
              ? `/my-consents?view=sharing&project=${consent.project_uuid}`
              : undefined,
          },
        ]}
      />

      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next as RecordTab)}
        label="This consent"
        layout="underline"
      >
        <TabList className="tabs-line">
          <Tab value="purposes" icon={ListChecks} count={consent.purpose_count}>
            Purposes
          </Tab>
          <Tab value="notice" icon={ScrollText}>
            Notice
          </Tab>
          <Tab value="history" icon={HistoryIcon}>
            History
          </Tab>
        </TabList>

        <TabPanel value="purposes">
          <PurposeCards
            consentUuid={consent.consent_uuid}
            onWithdraw={active ? setWithdrawing : undefined}
          />
        </TabPanel>

        <TabPanel value="notice">
          {tab === "notice" && (
            <ServedNotice
              consentUuid={consent.consent_uuid}
              languageCode={consent.language_code}
            />
          )}
        </TabPanel>

        {/* Every consent has a history, refused ones included. That is the
            point: "freely given" is not demonstrable if somebody cannot see
            that their refusal was recorded, when, and against which notice. */}
        <TabPanel value="history">
          {tab === "history" && <History consentUuid={consent.consent_uuid} />}
        </TabPanel>
      </Tabs>

      {withdrawing && (
        <WithdrawDialog
          consent={consent}
          purpose={withdrawing === "all" ? undefined : withdrawing}
          onClose={() => setWithdrawing(null)}
          onDone={onReplaced}
        />
      )}
    </div>
  );
}

/** A card to each purpose: what it is for, the data it takes, how long that is
 *  kept, what she said, and the way to take it back. */
function PurposeCards({
  consentUuid,
  onWithdraw,
}: {
  consentUuid: string;
  /** Left out where nothing is left to withdraw. */
  onWithdraw?: (grant: PurposeGrant) => void;
}) {
  const grants = useMyConsentGrants(consentUuid);
  if (grants.isLoading) return <Skeleton className="h-28 rounded-2xl" />;
  if (!grants.data) {
    return (
      <LoadFailed
        what="your purposes"
        error={grants.error}
        retry={() => grants.refetch()}
      />
    );
  }
  return (
    <ul className="grid gap-2" aria-label="Purposes">
      {grants.data.map((grant) => (
        <li key={grant.purpose_uuid} className="purpose-card">
          <div className="min-w-0">
            <h2>{grant.name}</h2>
            <p>{grant.description}</p>
            <dl>
              <div>
                <Database aria-hidden="true" />
                <dt className="sr-only">Data</dt>
                <dd>{grant.data_categories.map(humanise).join(", ")}</dd>
              </div>
              <div>
                <Hourglass aria-hidden="true" />
                <dt>Kept for</dt>
                <dd>{formatDuration(grant.retention_period)}</dd>
              </div>
            </dl>
          </div>
          <div className="purpose-end">
            <span className="state">
              <StatusBadge
                kind="consent"
                value={grant.granted ? "consented" : "declined"}
              />
            </span>
            {grant.granted && onWithdraw && (
              <button
                type="button"
                className="row-btn"
                aria-label={`Withdraw ${grant.name}`}
                onClick={() => onWithdraw(grant)}
              >
                <ShieldOff className="size-3.5" aria-hidden="true" />
                Withdraw
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function History({ consentUuid }: { consentUuid: string }) {
  const trail = useMyConsentTrail(consentUuid);
  if (trail.error && !trail.data) {
    return (
      <LoadFailed
        what="the history of this consent"
        error={trail.error}
        retry={() => trail.refetch()}
      />
    );
  }
  return (
    <Card className="rounded-2xl p-5 max-sm:p-4">
      <ActivityFeed
        entries={trail.data}
        isLoading={trail.isLoading}
        order="oldest"
        emptyTitle="Nothing recorded yet"
        emptyDescription="Entries appear here as things happen to this record."
      />
    </Card>
  );
}

/** Her copy of the record, as a PDF to keep. */
function DownloadRecord({ consentUuid }: { consentUuid: string }) {
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);

  async function download() {
    setBusy(true);
    try {
      const got = await downloadMyConsentRecord(consentUuid);
      saveBlob(got.blob, got.filename);
    } catch (err) {
      toast.error(
        "Could not make the PDF",
        err instanceof ApiError ? err.userMessage() : "Try again in a minute.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant="secondary"
      aria-label="Download record"
      loading={busy}
      onClick={download}
    >
      <FileDown aria-hidden="true" />
      Download
    </Button>
  );
}

/** The exact notice she was given, as it was when she decided. */
function ServedNotice({
  consentUuid,
  languageCode,
}: {
  consentUuid: string;
  /** The rendition she was shown, so the text is marked as that language. */
  languageCode: string;
}) {
  const served = useMyConsentNotice(consentUuid);
  if (served.isLoading) return <Skeleton className="h-48 rounded-2xl" />;
  if (!served.data) {
    return (
      <LoadFailed
        what="the notice you were given"
        error={served.error}
        retry={() => served.refetch()}
      />
    );
  }
  const data = served.data;
  return (
    <Card className="rounded-2xl p-5 max-sm:p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-text-muted">Shown {formatDateTime(data.served_at)}</p>
        <Badge tone={data.hash_matches ? "success" : "danger"} dot>
          {data.hash_matches ? "Integrity verified" : "Integrity check failed"}
        </Badge>
      </div>
      <div
        lang={langTag(languageCode)}
        className="max-w-[80ch] text-sm leading-relaxed whitespace-pre-wrap"
      >
        <LinkedText text={data.rendered_text} />
      </div>
      <p className="mt-4 text-xs">
        <span className="text-text-subtle">Notice hash: </span>
        <Mono>{shortHash(data.notice_content_hash, 12)}</Mono>
      </p>
      {!data.hash_matches && (
        <Alert tone="danger" className="mt-3">
          {data.integrity}
        </Alert>
      )}
    </Card>
  );
}
