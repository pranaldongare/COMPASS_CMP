/**
 * Project detail.
 *
 * The transition controls are the interesting part. They are rendered entirely
 * from `GET /projects/{uuid}/transitions`: which transitions exist for this role,
 * whether each is currently allowed, and what is blocking the ones that are not.
 *
 * A blocked transition is shown as a *disabled button with its reason*, not
 * hidden. Hiding it leaves the user wondering why the thing they were told to do
 * is not there; showing the blocker tells them what to fix.
 */
"use client";

import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Check,
  Copy,
  Database,
  Download,
  FileCheck,
  FileStack,
  Fingerprint,
  FolderKanban,
  Hash,
  History as HistoryIcon,
  Info,
  Layers,
  LayoutGrid,
  Link2,
  Lock,
  type LucideIcon,
  MapPin,
  PencilLine,
  PieChart,
  Plus,
  RefreshCw,
  ScrollText,
  Send,
  Settings2,
  Tag,
  Target,
  Upload,
  UserCog,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import { ActionMenu, type MenuChoice } from "@/components/data-display/action-menu";
import { AuditTrailLink } from "@/components/data-display/audit-link";
import { counted } from "@/components/data-display/record-card";
import { ErrorFor } from "@/components/errors";
import { useReturnTo, withFrom } from "@/lib/navigation/return-to";
import { PageHeader } from "@/components/layout/app-shell";
import {
  FactOf,
  Facts,
  Moment,
  Nothing,
  Quote,
  Row,
  Rows,
  Section,
  Strip,
  Timeline,
} from "@/components/layout/record-body";
import { RecordHeader } from "@/components/layout/record-header";
import { Tab, TabList, TabPanel, Tabs, useHashTab } from "@/components/ui/tabs";
import { TransitionControls } from "@/features/projects/components/transition-controls";
import {
  AgentForm,
  ApprovalForm,
  AssignSiteDcoDialog,
  AssignSiteOwnerDialog,
  ConsentShares,
  ProjectForm,
  ProjectProcessors,
  SiteForm,
  SiteRowActions,
  SiteRunner,
} from "@/features/projects/components";
import type { ConsentLink, SiteWithOwner } from "@/types";
import { ExportForm } from "@/features/exchange/components/export-form";
import {
  ProjectCollectionsCard as CollectionsCard,
  ProjectExportsCard as ExportsCard,
} from "@/features/exchange/components/project-exchanges";
import {
  NoticeCopyForm,
  NoticeForm,
  NoticeImportForm,
  NoticeRowActions,
} from "@/features/notices/components";
import { UseTemplateForm } from "@/features/notice-templates/components/use-template-form";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { RowActions } from "@/components/ui/overlay";
import { Alert, Button, Mono, Skeleton } from "@/components/ui/primitives";
import { StatusBadge, statusLabel } from "@/components/ui/status";
import { useLinks } from "@/features/consent";
import { useNotices, type ExtractedNoticeText } from "@/features/notices";
import {
  CopyLinkButton,
  ProjectConsents,
  LinkTermsDialog,
  ReplaceLinkDialog,
} from "@/features/consent/components";
import {
  downloadApprovalProof,
  useApprovals,
  useProject,
  useProjectHistory,
  useProjectSummary,
  useSites,
} from "@/features/projects";
import { formatDate, formatDateTime, humanise, saveBlob, shortHash } from "@/lib/format";
import { useAuth, useToast } from "@/providers";

type Sheet =
  | { kind: "edit" }
  | { kind: "site" }
  | { kind: "notice"; text?: ExtractedNoticeText }
  | { kind: "notice-copy" }
  | { kind: "notice-template" }
  | { kind: "notice-import" }
  | { kind: "approval" }
  | { kind: "export" }
  | { kind: "agent"; siteUuid: string; siteLabel: string };

/**
 * The project as one workspace (UX review 2026-10-05). The fragment names the
 * tab, so a tab can be linked to and survives a reload; the anchors of the
 * cards inside a tab open it too, which keeps every `#notices` and `#sites`
 * written before the tabs - the dashboard's rows, a notice's way back -
 * landing on the card they meant.
 */
/** The counts the head's card does not show. */
const COUNTS = [
  { key: "approvals", label: "Approvals", icon: FileCheck },
  { key: "purposes", label: "Purposes", icon: Target },
  { key: "collections", label: "Collections", icon: Layers },
  { key: "exports", label: "Exports", icon: Upload },
] as const;

const MOVE_ICON: Partial<Record<string, LucideIcon>> = {
  in_draft: PencilLine,
  under_process: PencilLine,
  pending_approval: Send,
  approved: Check,
  closed: Lock,
};

const TABS = ["overview", "setup", "consent", "exchanges", "activity"] as const;
type ProjectTab = (typeof TABS)[number];
const SECTIONS: Record<string, ProjectTab> = {
  notices: "setup",
  approvals: "setup",
  sites: "consent",
  links: "consent",
  consents: "consent",
  collections: "exchanges",
  exports: "exchanges",
  history: "activity",
};
/** Where each figure's records are. */
const COUNT_SECTION: Record<string, string> = {
  purposes: "notices",
  approvals: "approvals",
  collections: "collections",
  exports: "exports",
};

export default function ProjectDetailPage() {
  const params = useParams<{ uuid: string }>();
  const uuid = params.uuid;
  const { me } = useAuth();
  // The list this project was opened from, as it was filtered; a link from
  // anywhere else falls back to every project.
  const fromList = useReturnTo(["/projects"]);
  const allProjects =
    fromList && !fromList.startsWith("/projects/") ? fromList : "/projects";
  const [sheet, setSheet] = React.useState<Sheet | null>(null);
  const close = () => setSheet(null);

  const project = useProject(uuid);
  const summary = useProjectSummary(uuid);
  const history = useProjectHistory(uuid);
  const notices = useNotices(uuid);
  const sites = useSites(uuid);
  // Only for the roles that may read them. An R&D User owns the project but
  // holds no grant on `link`, so asking anyway answered 403 on every visit to
  // every project page - a red line in their console and an audited denial in
  // ours, for a card they cannot see. `writes` comes from the server, so this
  // is not a second copy of the permission matrix.
  const canReadLinks = me?.writes.includes("link") ?? false;
  // The project's consents, listed on its Consent tab, for whoever reads them.
  const canReadConsents = me?.nav.includes("consents") ?? false;
  const [consentStatus, setConsentStatus] = React.useState("");
  const links = useLinks(canReadLinks ? uuid : undefined);

  /** The live link for a site, if it has one. At most one by design. */
  const activeLinkFor = React.useCallback(
    (siteUuid: string) =>
      (links.data ?? []).find((l) => l.site_uuid === siteUuid && l.status === "active"),
    [links.data],
  );

  // Above the early returns: a hook after one runs in a different order on
  // the render that takes the branch, which React refuses.
  const [assigning, setAssigning] = React.useState<SiteWithOwner | null>(null);
  const [namingDco, setNamingDco] = React.useState<SiteWithOwner | null>(null);
  const [replacing, setReplacing] = React.useState<ConsentLink | null>(null);
  const [changing, setChanging] = React.useState<ConsentLink | null>(null);

  const [tab, setTab, hash] = useHashTab(TABS, "overview", SECTIONS);
  const loaded = Boolean(project.data);
  // A fragment naming a card, not a tab: the tab is open by now, so bring the
  // card itself into view - the browser's own jump ran before it existed.
  React.useEffect(() => {
    if (!loaded || !Object.hasOwn(SECTIONS, hash)) return;
    document.getElementById(hash)?.scrollIntoView?.({ block: "start" });
  }, [hash, loaded]);

  if (project.isLoading) return <DetailSkeleton />;

  if (project.error && (!project.data || !project.error.isTransient)) {
    return (
      <ErrorFor
        error={project.error}
        what="project"
        back={{ href: "/projects", label: "All projects" }}
      />
    );
  }

  const p = project.data!;

  // Mirrors the server's permission matrix. The API is the authority - these
  // only decide whether a control is worth rendering, never whether it is
  // permitted, and every one of them is re-checked server-side.
  const isDpo = me?.role === "dpo";
  const isOwner = me?.role === "rnd_user";
  // The R&D User is included because they are the one who knows where collection
  // will physically happen. Leaving it to the DPO meant the DPO inventing a site
  // to get past their own publication screen.
  // The R&D User knows where collection will happen; the DCO Admin and the RCO
  // register the sites they are about to route. Widened on the API first, and
  // this is the button that had to follow it — without it the DCO Admin's whole
  // job was unreachable from the project they were meant to do it on.
  const canAddSite =
    isDpo ||
    me?.role === "dco" ||
    me?.role === "dco_admin" ||
    me?.role === "rco" ||
    isOwner;
  // Minting a Field Agent link stays with the DPO and DCO: it is a credential
  // for the collection floor, not a project-setup step.
  // Whoever is accountable for collection at a site. Three roles now, not one:
  // an RCO was refused a consent link for their own lab because this list — and
  // the API gate behind it — predated them. Which *site* each may act on is
  // enforced server-side by the site scope, so this only decides whether the
  // control is worth rendering.
  const isCollectionOwner =
    me?.role === "dco" || me?.role === "rco" || me?.role === "dco_admin";
  const canManageSites = isDpo || isCollectionOwner;
  // Mirrors the server's rule in `projects.service.add_approval`. Draft is
  // where an approval is attached now: submitting for review *requires* one, so
  // it has to be possible before submitting. Still open while pending, because
  // a DPO asking for a second sign-off should not need the project sent back.
  const canUploadApproval =
    p.project_status === "in_draft" ||
    p.project_status === "under_process" ||
    p.project_status === "pending_approval";
  // Attaching a source is the routing step. The DCO Admin does it on
  // third-party collection, the R&D owner on in-house; the DPO and an
  // administrator can correct either. A DCO is deliberately absent - reassigning
  // their own sites would let them hand themselves somebody else's project.
  const canAssignSiteOwner =
    isDpo || me?.role === "admin" || me?.role === "dco_admin" || isOwner;
  const canExport = isDpo || isCollectionOwner;
  // An R&D User reads their own project's collections; `nav` is the server's
  // word on it, as `writes` is for links above.
  const canReadCollections = me?.nav.includes("collections") ?? false;
  // The R&D User writes the notice now: they are the one who knows what the
  // study collects and why. The DPO keeps the same control and reviews it.
  const canAuthorNotice = isDpo || isOwner;
  const noticePublished = Boolean(p.current_notice_uuid);

  // Only the project's own controls sit under the title. Every other action
  // lives on the card it changes - a notice upload on the notices card, a site
  // on the sites card - and nowhere else: the page used to carry each one up to
  // three times (header, card, and a repeat at the foot), which read as three
  // different things to choose between (UX review 2026-10-05).
  const projectActions = (
    <div className="flex flex-wrap items-center gap-2">
      <AuditTrailLink entityType="project" uuid={p.project_uuid} label={p.project_name} />
      {/* Editing is permitted only while the project is in draft. */}
      {isOwner && p.project_status === "in_draft" && (
        <Button variant="secondary" size="sm" onClick={() => setSheet({ kind: "edit" })}>
          Edit
        </Button>
      )}
    </div>
  );

  // How a notice arrives, in the order it usually does. The first is how one
  // actually comes: drafted in Word by the people whose job that is; typing it
  // in again is where the notice and the document it was approved as start to
  // differ. Most projects are a variation on one that already exists, and the
  // server copies rather than shares - a notice belongs to one project.
  // Composing one from nothing is the Privacy Office's alone; the API refuses
  // it to anybody else either way.
  const noticeWays: MenuChoice[] = [
    {
      label: "Upload a notice document",
      icon: Upload,
      onSelect: () => setSheet({ kind: "notice-import" }),
    },
    {
      label: "Copy an existing notice",
      icon: Copy,
      onSelect: () => setSheet({ kind: "notice-copy" }),
    },
    {
      label: "Use a notice template",
      icon: FileStack,
      onSelect: () => setSheet({ kind: "notice-template" }),
    },
    ...(isDpo
      ? [
          {
            label: "New notice",
            icon: ScrollText,
            onSelect: () => setSheet({ kind: "notice" }),
          },
        ]
      : []),
  ];

  const addSite = (
    <Button variant="secondary" size="sm" onClick={() => setSheet({ kind: "site" })}>
      <MapPin className="size-4" />
      Add site
    </Button>
  );

  // Which of the overview's figures lead somewhere this person can see. A count
  // whose records sit in a card their role does not get stays a number.
  const reachable = new Set<string>([
    "notices",
    "approvals",
    "sites",
    ...(canReadLinks ? ["links"] : []),
    ...(canReadCollections ? ["collections"] : []),
    ...(canExport ? ["exports"] : []),
  ]);

  return (
    <>
      {/* The trail, then the project's summary card (2026-10-10, the detail
          look the user settled on): its name, status and controls over four
          key figures, each opening the records it counts. */}
      <PageHeader
        heading={false}
        breadcrumb={
          <Link
            href={allProjects}
            className="inline-flex items-center gap-1 hover:text-text"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            All projects
          </Link>
        }
        title={p.project_name}
      />
      <RecordHeader
        icon={FolderKanban}
        title={p.project_name}
        meta={
          <>
            <span className="text-2xs font-semibold text-accent-text">Project</span>
            <StatusBadge kind="project" value={p.project_status} />
            {p.internal_project_name && <span>{p.internal_project_name}</span>}
          </>
        }
        actions={projectActions}
        lead={{
          label: "Consents",
          value: summary.data?.consents.total ?? "—",
          href: canReadConsents ? "#consents" : undefined,
        }}
        facts={[
          {
            label: "Notices",
            value: summary.data?.counts.notices ?? "—",
            icon: ScrollText,
            href: "#notices",
          },
          {
            label: "Active links",
            value: summary.data?.counts.active_links ?? "—",
            icon: Link2,
            href: canReadLinks ? "#links" : undefined,
          },
          {
            label: "Sites",
            value: summary.data?.counts.sites ?? "—",
            icon: MapPin,
            href: "#sites",
          },
          { label: "Team", value: p.requesting_team || "—", icon: Users },
          { label: "Created by", value: p.created_by_name || "—", icon: UserRound },
          { label: "Created", value: formatDate(p.created_at), icon: CalendarDays },
        ]}
      />

      <Tabs value={tab} onValueChange={setTab} label="Project sections" layout="underline">
        <TabList className="tabs-line">
          <Tab value="overview" icon={LayoutGrid}>
            Overview
          </Tab>
          <Tab value="setup" icon={Settings2}>
            Setup
          </Tab>
          <Tab value="consent" icon={FileCheck}>
            Consent
          </Tab>
          <Tab value="exchanges" icon={ArrowLeftRight}>
            Collections &amp; exchanges
          </Tab>
          <Tab value="activity" icon={HistoryIcon} count={history.data?.length}>
            Activity
          </Tab>
        </TabList>

        <TabPanel value="overview" className="rb-body">
          {/* How far it has come, and the move this person can make next, or exactly
              what blocks it. */}
          <TransitionControls
            projectUuid={uuid}
            currentStatus={p.project_status}
            noticeUuid={p.current_notice_uuid ?? notices.data?.[0]?.notice_uuid}
            history={history.data}
          />

          <div className="rb-two">
            {/* Each figure opens the records it counts (UX review 2026-10-05); a
                number that goes nowhere invites a search. */}
            <Section
              icon={PieChart}
              title="Consents"
              actions={
                canReadConsents && (
                  <a
                    href="#consents"
                    className="rb-way"
                    onClick={() => setConsentStatus("")}
                  >
                    See all
                    <ArrowRight aria-hidden="true" />
                  </a>
                )
              }
            >
              {summary.data ? (
                <ConsentShares
                  consents={summary.data.consents}
                  onPick={canReadConsents ? setConsentStatus : undefined}
                />
              ) : (
                <Skeleton className="h-44" />
              )}
            </Section>

            <Section icon={Info} title="Project details">
              {p.description && <p className="rb-text">{p.description}</p>}
              <Facts>
                <FactOf icon={Hash} label="Project ID">
                  {p.project_no ?? "—"}
                </FactOf>
                <FactOf icon={Tag} label="Internal name">
                  {p.internal_project_name ?? "—"}
                </FactOf>
                <FactOf icon={UserCog} label="Data Collection Owner">
                  {p.dco_name ?? "Not assigned"}
                </FactOf>
                <FactOf icon={CalendarClock} label="Last changed">
                  {formatDateTime(p.updated_at)}
                </FactOf>
                <FactOf icon={Fingerprint} label="Reference" wide>
                  <Mono>{p.project_uuid}</Mono>
                </FactOf>
              </Facts>
            </Section>
          </div>

          {/* Notices, sites and links are in the head's card; not counted twice. */}
          <Strip
            items={COUNTS.map(({ key, label, icon }) => {
              const section = COUNT_SECTION[key];
              return {
                icon,
                label,
                value: summary.data?.counts[key] ?? "—",
                href: reachable.has(section) ? `#${section}` : undefined,
              };
            })}
          />
        </TabPanel>

        <TabPanel value="setup" className="rb-body">
          {/* `#notices`: where a notice opened from this project comes back to. */}
          <Section
            id="notices"
            icon={ScrollText}
            title="Notices"
            open
            actions={
              canAuthorNotice &&
              Boolean(notices.data?.length) && (
                <ActionMenu label="Add notice" icon={Plus} choices={noticeWays} />
              )
            }
          >
            {notices.isLoading ? (
              <Skeleton className="h-16" />
            ) : notices.isError ? (
              /* A failed query is not an empty project. Without this branch the
                 two were the same screen, and a 500 on this list read as "the
                 notice you just uploaded was not saved" - which sent people
                 looking for the fault in the upload. */
              <Alert tone="danger" title="Could not load this project's notices">
                {notices.error.userMessage()}
              </Alert>
            ) : !notices.data?.length ? (
              <Nothing
                icon={ScrollText}
                action={
                  canAuthorNotice && (
                    <ActionMenu label="Add notice" icon={Plus} choices={noticeWays} />
                  )
                }
              >
                No notice yet
              </Nothing>
            ) : (
              <Rows facts={3}>
                {notices.data.map((notice) => (
                  <Row
                    key={notice.notice_uuid}
                    icon={ScrollText}
                    title={notice.notice_code}
                    href={withFrom(
                      `/notices/${notice.notice_uuid}`,
                      `/projects/${uuid}#notices`,
                    )}
                    line={`Version ${notice.version}`}
                    facts={[
                      { label: "Purposes", value: notice.purpose_count ?? 0 },
                      { label: "Languages", value: notice.language_count ?? 0 },
                      {
                        label: "Published",
                        value: notice.published_at
                          ? formatDate(notice.published_at)
                          : "Not yet",
                      },
                    ]}
                    status={<StatusBadge kind="notice" value={notice.status} />}
                    actions={
                      /* Edit or delete a draft; start the next version of a
                         published one (testing, 2026-12-11). */
                      <NoticeRowActions
                        notice={notice}
                        projectUuid={uuid}
                        canEdit={isDpo}
                        canAuthor={canAuthorNotice}
                        draftOpen={notices.data.some(
                          (o) =>
                            o.notice_code === notice.notice_code &&
                            (o.status === "draft" || o.status === "approved"),
                        )}
                      />
                    }
                  />
                ))}
              </Rows>
            )}
          </Section>

          <ApprovalsCard
            projectUuid={uuid}
            canUpload={isOwner && canUploadApproval}
            // Passed so the empty state can say *why* there is no upload
            // control, rather than leaving somebody to conclude the feature is
            // missing or that they lack the permission.
            projectStatus={p.project_status}
            onUpload={() => setSheet({ kind: "approval" })}
          />

          <ProjectProcessors
            projectUuid={uuid}
            projectStatus={p.project_status}
            canRequest={isOwner}
            canDecide={isDpo}
          />
        </TabPanel>

        <TabPanel value="consent" className="rb-body">
          {/* `#sites`: where a dashboard row about a site lands. */}
          <Section
            id="sites"
            icon={MapPin}
            title="Collection sites"
            open
            actions={canAddSite && Boolean(sites.data?.length) && addSite}
          >
            {sites.isLoading ? (
              <Skeleton className="h-16" />
            ) : !sites.data?.length ? (
              <Nothing icon={MapPin} action={canAddSite ? addSite : undefined}>
                No sites yet
              </Nothing>
            ) : (
              <Rows facts={3}>
                {sites.data.map((site) => {
                  const active = site.status === "active";
                  const link = activeLinkFor(site.site_uuid);
                  // A link may only exist for an approved project, so the
                  // controls are absent until it is.
                  const linkable =
                    canManageSites && active && p.project_status === "approved";
                  return (
                    <Row
                      key={site.site_uuid}
                      icon={MapPin}
                      title={site.site_label}
                      line={site.location ?? "Location not recorded"}
                      facts={[
                        {
                          label: "Operated by",
                          value: site.processor_name ?? "Our own team",
                        },
                        {
                          label: "Data source",
                          value: site.source_name ?? site.source_code ?? "None attached",
                        },
                        // Who is accountable, and whether this is the site the
                        // project follows. A project spanning three campuses run by
                        // three people needs to say which one decides.
                        {
                          label: "Run by",
                          value: <SiteRunner site={site} several={sites.data.length > 1} />,
                        },
                      ]}
                      status={<StatusBadge kind="record" value={site.status} />}
                      actions={
                        <>
                          {/* Only where there is no live link: a second for a site
                              that has one leaves two working URLs and only one of
                              them tracked. */}
                          {linkable && !link && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setSheet({
                                  kind: "agent",
                                  siteUuid: site.site_uuid,
                                  siteLabel: site.site_label,
                                })
                              }
                            >
                              <Link2 className="size-4" />
                              Create link
                            </Button>
                          )}
                          {/* Correct the name or location, or close the site
                              (testing, 2026-12-11). Closing is for whoever is
                              accountable for collection; the server scopes which
                              sites each of them reaches.

                              Two of the rest are deliberately worded apart. "Data
                              source" attaches the rig and picks its owner; "Who runs
                              it" names somebody for this site alone and leaves the
                              rig where it is. Somebody reaching for the wrong one
                              would move three studies believing they had moved one.
                              A DCO holds neither: reassigning their own sites would
                              let them hand themselves somebody else's project. */}
                          <SiteRowActions
                            site={site}
                            canEdit={canAddSite}
                            canDeactivate={canManageSites}
                            more={[
                              ...(canAssignSiteOwner && active
                                ? [
                                    {
                                      label: site.source_uuid
                                        ? "Change source"
                                        : "Attach source",
                                      icon: Database,
                                      onSelect: () => setAssigning(site),
                                    },
                                    {
                                      // Attach a data source first: that picks the owner.
                                      label: "Who runs it",
                                      icon: UserCog,
                                      disabled: !site.source_uuid,
                                      onSelect: () => setNamingDco(site),
                                    },
                                  ]
                                : []),
                            ]}
                          />
                        </>
                      }
                    />
                  );
                })}
              </Rows>
            )}
          </Section>

          {canReadLinks && (
            <Section id="links" icon={Link2} title="Consent links" open>
              {links.isLoading ? (
                <Skeleton className="h-16" />
              ) : !links.data?.length ? (
                <Nothing icon={Link2}>
                  {p.project_status === "approved"
                    ? "No link yet. Create one from a site above."
                    : "A link can be created once the project is approved."}
                </Nothing>
              ) : (
                <Rows facts={3}>
                  {links.data.map((link) => (
                    <Row
                      key={link.link_uuid}
                      icon={Link2}
                      title={link.site_label}
                      line={`Created ${formatDate(link.created_at)}`}
                      facts={[
                        { label: "Used", value: counted(link.use_count, "time") },
                        {
                          label: "Limit",
                          value: link.max_uses === null ? "No limit" : link.max_uses,
                        },
                        { label: "Expires", value: formatDateTime(link.expires_at) },
                      ]}
                      status={<StatusBadge kind="link" value={link.status} />}
                      actions={
                        canManageSites &&
                        link.status === "active" && (
                          <>
                            {/* Falls back to "URL not kept" for a link minted before
                                they were recoverable, which offers the replace. */}
                            <CopyLinkButton
                              link={link}
                              onReplace={() => setReplacing(link)}
                            />
                            <RowActions
                              label={`Actions for the link of ${link.site_label}`}
                              actions={[
                                {
                                  // Revokes this one and issues a fresh one, for a URL
                                  // that has gone further than intended.
                                  label: "Replace link",
                                  icon: RefreshCw,
                                  onSelect: () => setReplacing(link),
                                },
                                {
                                  // Or its use limit. The URL stays the same.
                                  label: "Change expiry",
                                  icon: CalendarClock,
                                  onSelect: () => setChanging(link),
                                },
                              ]}
                            />
                          </>
                        )
                      }
                    />
                  ))}
                </Rows>
              )}
            </Section>
          )}

          {canReadConsents && (
            <ProjectConsents
              projectUuid={uuid}
              sites={sites.data ?? []}
              status={consentStatus}
              onStatus={setConsentStatus}
            />
          )}
        </TabPanel>

        <TabPanel value="exchanges" className="rb-body">
          {canReadCollections && (
            <CollectionsCard projectUuid={uuid} from={`/projects/${uuid}#collections`} />
          )}
          {canExport && (
            <ExportsCard
              projectUuid={uuid}
              canGenerate={p.project_status === "approved"}
              onGenerate={() => setSheet({ kind: "export" })}
            />
          )}
          {!canReadCollections && !canExport && (
            <Nothing icon={ArrowLeftRight}>
              The collection owners look after this project&apos;s collections and exports.
            </Nothing>
          )}
        </TabPanel>

        <TabPanel value="activity" className="rb-body">
          <Section id="history" icon={HistoryIcon} title="Activity">
            {history.isLoading ? (
              <Skeleton className="h-24" />
            ) : (
              <Timeline>
                {history.data?.map((entry) => (
                  <Moment
                    key={entry.history_uuid}
                    icon={MOVE_ICON[entry.to_status] ?? Check}
                    title={
                      <>
                        {entry.from_status ? "Moved to" : "Created as"}{" "}
                        <StatusBadge kind="project" value={entry.to_status} />
                        {entry.from_status && (
                          <span className="rb-line">
                            from {statusLabel("project", entry.from_status)}
                          </span>
                        )}
                      </>
                    }
                    by={`${entry.actor_name} · ${statusLabel("role", entry.actor_role)}`}
                    at={formatDateTime(entry.occurred_at)}
                  >
                    {entry.reason && <Quote>{entry.reason}</Quote>}
                  </Moment>
                ))}
              </Timeline>
            )}
          </Section>
        </TabPanel>
      </Tabs>

      <Dialog open={sheet?.kind === "edit"} onOpenChange={(o) => !o && close()}>
        <DialogContent title="Edit project" description="Drafts only.">
          <ProjectForm project={p} onDone={close} />
        </DialogContent>
      </Dialog>

      <Dialog open={sheet?.kind === "notice"} onOpenChange={(o) => !o && close()}>
        <DialogContent
          title="New notice"
          description="Every Rule 3 element is required before it can be published."
          size="lg"
        >
          <NoticeForm
            projectUuid={uuid}
            onDone={close}
            initialText={sheet?.kind === "notice" ? sheet.text?.rendered_text : undefined}
            initialWarnings={sheet?.kind === "notice" ? sheet.text?.warnings : undefined}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={sheet?.kind === "site"} onOpenChange={(o) => !o && close()}>
        <DialogContent title="Add a collection site">
          <SiteForm projectUuid={uuid} noticePublished={noticePublished} onDone={close} />
        </DialogContent>
      </Dialog>

      <Dialog open={sheet?.kind === "notice-import"} onOpenChange={(o) => !o && close()}>
        <DialogContent
          title="Upload a notice document"
          description="The filled-in .docx template, whose purpose table becomes the notice's purposes - or a PDF or text file of the wording alone."
          size="lg"
        >
          <NoticeImportForm
            projectUuid={uuid}
            onDone={close}
            // Composing from bare wording is the Privacy Office's (testing,
            // 2026-12-11): the file's text opens the New notice form.
            onPlainText={isDpo ? (text) => setSheet({ kind: "notice", text }) : undefined}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={sheet?.kind === "notice-copy"} onOpenChange={(o) => !o && close()}>
        <DialogContent
          title="Copy an existing notice"
          description="Copies the wording, the purposes and every language rendition into this project as a fresh draft."
        >
          <NoticeCopyForm projectUuid={uuid} onDone={close} />
        </DialogContent>
      </Dialog>

      <Dialog open={sheet?.kind === "notice-template"} onOpenChange={(o) => !o && close()}>
        <DialogContent
          title="Use a notice template"
          description="A notice the Privacy Office wrote ahead of the project. Enter the ID they gave you."
        >
          <UseTemplateForm projectUuid={uuid} onDone={close} />
        </DialogContent>
      </Dialog>

      <Dialog open={sheet?.kind === "approval"} onOpenChange={(o) => !o && close()}>
        <DialogContent
          title="Upload an approval"
          description="The proof file is mandatory - an approval without one does not unlock the transition."
        >
          <ApprovalForm projectUuid={uuid} onDone={close} />
        </DialogContent>
      </Dialog>

      <Dialog open={sheet?.kind === "export"} onOpenChange={(o) => !o && close()}>
        <DialogContent title="Generate an export">
          <ExportForm projectUuid={uuid} onDone={close} />
        </DialogContent>
      </Dialog>

      <Dialog open={sheet?.kind === "agent"} onOpenChange={(o) => !o && close()}>
        <DialogContent
          title={
            sheet?.kind === "agent" ? `Consent link for ${sheet.siteLabel}` : "Consent link"
          }
          description="The token is shown once and cannot be retrieved again."
        >
          {sheet?.kind === "agent" && (
            <AgentForm siteUuid={sheet.siteUuid} onDone={close} />
          )}
        </DialogContent>
      </Dialog>
      <AssignSiteOwnerDialog
        site={assigning}
        projectUuid={uuid}
        onClose={() => setAssigning(null)}
      />
      <AssignSiteDcoDialog site={namingDco} onClose={() => setNamingDco(null)} />
      <ReplaceLinkDialog link={replacing} onClose={() => setReplacing(null)} />
      <LinkTermsDialog link={changing} onClose={() => setChanging(null)} />
    </>
  );
}

/** The page's own places, held. */
function DetailSkeleton() {
  return (
    <div className="min-w-0 space-y-5">
      <Skeleton className="h-8 w-52" />
      <Skeleton className="h-52" />
      <Skeleton className="h-9 w-full max-w-xl" />
      <Skeleton className="h-32" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-60" />
        <Skeleton className="h-60" />
      </div>
    </div>
  );
}

/* ==================================================================== approvals */

/**
 * The approvals already on this project, and their proof files.
 *
 * The R&D User uploads a security approval to unlock `in_draft ->
 * pending_approval`, and until now the page gave them an upload button and no
 * way to see what they had already uploaded — so the honest reading of the
 * screen was "nothing is here", which sent people uploading it twice.
 *
 * The proof download compares the hash the server served against the one
 * recorded at upload. A mismatch means the stored file is not the file that was
 * approved, and that is worth interrupting somebody about.
 */
function ApprovalsCard({
  projectUuid,
  canUpload,
  projectStatus,
  onUpload,
}: {
  projectUuid: string;
  canUpload: boolean;
  projectStatus: string;
  onUpload: () => void;
}) {
  const approvals = useApprovals(projectUuid);
  const toast = useToast();
  const [busy, setBusy] = React.useState<string | null>(null);

  const items = approvals.data ?? [];

  async function download(uuid: string, reference: string, recorded: string) {
    setBusy(uuid);
    try {
      const file = await downloadApprovalProof(uuid);
      saveBlob(file.blob, file.filename || `approval-${reference}`);

      if (file.contentHash && recorded && file.contentHash !== recorded) {
        toast.error(
          "Proof does not match its recorded hash",
          "The stored file differs from what was uploaded. Report this to the Privacy Office.",
        );
      } else {
        toast.success("Proof downloaded", "Hash matches the record.");
      }
    } catch (err) {
      toast.error(
        "Could not download the proof",
        err && typeof err === "object" && "userMessage" in err
          ? (err as { userMessage: () => string }).userMessage()
          : "The request failed.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    // `#approvals`: where "No approval with a proof file" leads.
    <Section
      id="approvals"
      icon={FileCheck}
      title="Approvals"
      open
      actions={
        // With none yet, the empty state below offers it instead.
        canUpload &&
        items.length > 0 && (
          <Button variant="secondary" size="sm" onClick={onUpload}>
            <Upload className="size-4" />
            Upload an approval
          </Button>
        )
      }
    >
      {approvals.isLoading ? (
        <Skeleton className="h-16" />
      ) : approvals.error ? (
        <Alert tone={approvals.error.isForbidden ? "info" : "danger"}>
          {approvals.error.isForbidden
            ? "Your role does not permit the approvals list."
            : approvals.error.userMessage()}
        </Alert>
      ) : items.length === 0 ? (
        <Nothing
          icon={FileCheck}
          action={
            canUpload ? (
              <Button variant="primary" size="sm" onClick={onUpload}>
                Upload an approval
              </Button>
            ) : undefined
          }
        >
          {canUpload || projectStatus !== "in_draft"
            ? "No approval uploaded"
            : "The project's owner has not uploaded an approval yet"}
        </Nothing>
      ) : (
        <Rows facts={3}>
          {items.map((approval) => (
            <Row
              key={approval.approval_uuid}
              icon={FileCheck}
              title={humanise(approval.approval_type)}
              line={approval.reference_no}
              facts={[
                { label: "Approved on", value: formatDate(approval.approved_on) },
                {
                  label: "Uploaded",
                  value: approval.uploaded_by_name
                    ? `${formatDate(approval.uploaded_at)} by ${approval.uploaded_by_name}`
                    : formatDate(approval.uploaded_at),
                },
                {
                  label: "File check",
                  value: (
                    <span className="font-mono">{shortHash(approval.proof_file_hash)}</span>
                  ),
                },
              ]}
              actions={
                <Button
                  variant="secondary"
                  size="sm"
                  loading={busy === approval.approval_uuid}
                  onClick={() =>
                    download(
                      approval.approval_uuid,
                      approval.reference_no,
                      approval.proof_file_hash,
                    )
                  }
                >
                  <Download className="size-4" />
                  Proof
                </Button>
              }
            />
          ))}
        </Rows>
      )}
    </Section>
  );
}
