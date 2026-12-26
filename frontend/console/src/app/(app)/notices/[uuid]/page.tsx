/**
 * Notice detail and publication.
 *
 * The publication checklist is the centrepiece. `GET /notices/{uuid}/checklist`
 * returns exactly what is blocking publication, so the DPO sees a list of things
 * to fix rather than a submit button that rejects her with one error at a time.
 *
 * Publication is presented as irreversible, because it is: the text and its hash
 * freeze at that moment, and every consent captured afterwards is consent to
 * exactly those words. A correction is a new version, never an edit.
 *
 * Under the summary card, tabs (2026-10-10): the checklist and the Rule 3
 * elements on Overview, then the text, the purposes and the sign-off. The
 * fragment names the tab, and the cards' old anchors open the tab that holds
 * them, so every "fix this" on the checklist still lands on its card.
 */
"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  FileStack,
  FileText,
  FolderKanban,
  Globe,
  Landmark,
  Languages as LanguagesIcon,
  LayoutGrid,
  ListChecks,
  ListTodo,
  Lock,
  Mail,
  MapPin,
  Pencil,
  PencilLine,
  Plus,
  Scale,
  ScrollText,
  Send,
  SlidersHorizontal,
  StickyNote,
  Target,
  Undo2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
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
import { useReturnTo } from "@/lib/navigation/return-to";
import { PageHeader } from "@/components/layout/app-shell";
import { RecordHeader } from "@/components/layout/record-header";
import { Tab, TabList, TabPanel, Tabs, useHashTab } from "@/components/ui/tabs";
import {
  LanguageForm,
  NoticeForm,
  NoticePurposesForm,
  NoticeRowActions,
} from "@/features/notices/components";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Badge, Button, Skeleton } from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import {
  useNotice,
  useNoticeChecklist,
  useNoticeLanguages,
  useNoticePurposes,
  usePublishNotice,
} from "@/features/notices";
import { useApproveLanguage } from "@/features/notices";
import type { LanguageCode } from "@/types";
import { formatDateTime, formatDuration, humanise, shortHash } from "@/lib/format";
import { useActivatePurpose } from "@/features/registry";
import { ApiError } from "@/lib/errors";
import { useAuth, useToast } from "@/providers";
import {
  Rule3Badge,
  Rule3OverrideDialog,
} from "@/features/notices/components/rule3-override";
import { NoticeText } from "@/features/notices/components/notice-text";
import type { PurposeOnNotice } from "@/types";
import { RichText } from "@/components/data-display/rich-text";

/**
 * Which card on this page clears a checklist line.
 *
 * The checklist arrives as sentences, and until this existed every one of them
 * was dead text: a DPO read "the purpose X is draft, not activated" and had to
 * work out for themselves that the Purposes card below could fix it. Matching
 * the server's wording is a compromise, and a deliberate one - the only
 * alternative is a section name per line in the API, and this list is the only
 * caller that would ever read it. A line that stops matching loses its link and
 * nothing else.
 */
function sectionFor(item: string): string | null {
  if (/purpose/i.test(item)) return "notice-purposes";
  if (/text is not legally approved|no text yet/i.test(item)) return "notice-languages";
  if (/URL|DPO contact|who it addresses/i.test(item)) return "notice-rule3";
  return null;
}

const TABS = ["overview", "text", "purposes", "approval"] as const;
type NoticeTab = (typeof TABS)[number];
/** The cards' own anchors - the checklist's "fix this" links, and any link
 *  written before the tabs - open the tab that holds the card. */
const SECTIONS: Record<string, NoticeTab> = {
  "notice-purposes": "purposes",
  "notice-languages": "approval",
  "notice-rule3": "overview",
};

export default function NoticeDetailPage() {
  const { uuid } = useParams<{ uuid: string }>();
  const toast = useToast();
  // Opened from the notices register: offer that list back, as it was filtered.
  // Opened from the project, the hierarchy below already leads there.
  const fromRegister = useReturnTo(["/notices"]);
  const { me } = useAuth();
  const router = useRouter();

  const notice = useNotice(uuid);
  const checklist = useNoticeChecklist(uuid);
  const purposes = useNoticePurposes(uuid);
  const [narrowing, setNarrowing] = React.useState<PurposeOnNotice | null>(null);
  const languages = useNoticeLanguages(uuid);
  const publish = usePublishNotice(uuid);
  const approve = useApproveLanguage(uuid);
  const activatePurpose = useActivatePurpose();
  const [activating, setActivating] = React.useState<string | null>(null);

  /** The officer's sign-off on one purpose, taken from the notice that carries it. */
  async function onActivate(purpose: PurposeOnNotice) {
    setActivating(purpose.purpose_uuid);
    try {
      await activatePurpose.mutateAsync(purpose.purpose_uuid);
      toast.success(`${purpose.name} activated`, "It no longer blocks publication.");
    } catch (err) {
      toast.error(
        "Could not activate that purpose",
        err instanceof ApiError ? err.userMessage() : "Try again.",
      );
    } finally {
      setActivating(null);
    }
  }

  const [confirming, setConfirming] = React.useState(false);
  const [editingNotice, setEditingNotice] = React.useState(false);
  const [editingPurposes, setEditingPurposes] = React.useState(false);
  const [languageSheet, setLanguageSheet] = React.useState<{
    code?: LanguageCode;
    approved?: boolean;
  } | null>(null);

  // Above the early returns, like every hook here.
  const [tab, setTab, hash] = useHashTab(TABS, "overview", SECTIONS);
  const loaded = Boolean(notice.data);
  // A fragment naming a card, not a tab: the tab is open by now, so bring the
  // card itself into view - the browser's own jump ran before it existed.
  React.useEffect(() => {
    if (!loaded || !Object.hasOwn(SECTIONS, hash)) return;
    document.getElementById(hash)?.scrollIntoView?.({ block: "start" });
  }, [hash, loaded]);

  if (notice.isLoading) return <Skeleton className="h-96" />;
  if (notice.error && (!notice.data || !notice.error.isTransient)) {
    return (
      <ErrorFor
        error={notice.error}
        what="notice"
        back={{ href: "/notices", label: "All notices" }}
      />
    );
  }

  const n = notice.data!;
  const isDpo = me?.role === "dpo";
  // Assembly belongs to the author. The R&D User writes the notice because they
  // are the one who knows what the study collects and why; asking the DPO to
  // author it meant the DPO transcribing an email and then reviewing their own
  // transcription, which is not a review.
  //
  // The server confines an R&D User to their own projects, so this flag being
  // role-wide is not a widening: a notice they cannot reach does not load.
  // Who may *read* this notice's working surface: the checklist, which is
  // usually blocking the author rather than the officer. Composing it is no
  // longer theirs - the wording, the purposes and each rendition's text are the
  // Privacy Office's, and every control that changes one is gated on `isDpo`.
  // The author brings a notice by uploading a document or picking an approved
  // one, both from the project page.
  const canAuthor = isDpo || me?.role === "rnd_user";
  const isDraft = n.status === "draft" || n.status === "approved";
  const showChecklist = canAuthor && isDraft && Boolean(checklist.data);
  const approvedCount = (languages.data ?? []).filter((l) => l.approved_at).length;

  async function onPublish() {
    try {
      await publish.mutateAsync();
      toast.success(
        "Notice published",
        "The text and its hash are frozen. Edits now require a new version.",
      );
      setConfirming(false);
    } catch (err) {
      const message =
        err && typeof err === "object" && "userMessage" in err
          ? (err as { userMessage: () => string }).userMessage()
          : "Publication failed.";
      toast.error("Could not publish", message);
    }
  }

  return (
    <>
      <PageHeader
        // Back to where it was opened from: the register, as it was filtered,
        // or else its project's notices. The two are different places (UX
        // review); the project itself is linked from the card below.
        breadcrumb={
          <Link href={fromRegister ?? `/projects/${n.project_uuid}#notices`}>
            <ArrowLeft aria-hidden="true" />
            {fromRegister ? "Notices" : "Project notices"}
          </Link>
        }
        heading={false}
        title={`${n.notice_code} · version ${n.version}`}
      />
      {/* The notice's summary card (2026-10-10, the detail look the user
          settled on): what it is and whether it is frozen, over the four
          figures that say how far it is from publication - or when it got
          there. */}
      <RecordHeader
        icon={ScrollText}
        title={`${n.notice_code} · version ${n.version}`}
        meta={
          <>
            <span className="text-2xs font-semibold text-accent-text">Notice</span>
            <StatusBadge kind="notice" value={n.status} />
            <span>
              {n.published_at
                ? `Published ${formatDateTime(n.published_at)}. This text is frozen.`
                : "Draft. Nothing here has been shown to a data subject yet."}
            </span>
          </>
        }
        actions={
          <>
            <AuditTrailLink
              entityType="notice"
              uuid={n.notice_uuid}
              label={`${n.notice_code} v${n.version}`}
            />
            {isDpo && isDraft && (
              <Button variant="secondary" size="sm" onClick={() => setEditingNotice(true)}>
                <Pencil className="size-4" />
                Edit
              </Button>
            )}
            {/* Delete a draft; start the next version of a published one
                (testing, 2026-12-11). Edit stays the button above. */}
            <NoticeRowActions
              notice={n}
              projectUuid={n.project_uuid}
              canEdit={false}
              canAuthor={canAuthor}
              draftOpen={false}
              onDeleted={() => router.push(`/projects/${n.project_uuid}#notices`)}
            />
          </>
        }
        lead={{
          label: "Languages approved",
          value: languages.data ? `${approvedCount} of ${languages.data.length}` : "—",
          share: languages.data?.length ? approvedCount / languages.data.length : 0,
          href: "#notice-languages",
        }}
        facts={[
          {
            label: "Purposes",
            value: purposes.data?.length ?? "—",
            icon: ListChecks,
            href: "#notice-purposes",
          },
          {
            // The checklist is the only thing that counts the project's
            // sites; a reader it does not load for sees a dash.
            label: "Sites",
            value: checklist.data?.site_count ?? "—",
            icon: MapPin,
          },
          isDraft
            ? {
                label: "Blocking publication",
                value: checklist.data?.blocking.length ?? "—",
                icon: AlertTriangle,
                href: showChecklist ? "#overview" : undefined,
              }
            : {
                label: "Published",
                value: n.published_at ? formatDateTime(n.published_at) : "—",
                icon: Lock,
              },
          {
            label: "Project",
            value: n.project_name,
            icon: FolderKanban,
            href: `/projects/${n.project_uuid}`,
          },
        ]}
      />

      <Tabs value={tab} onValueChange={setTab} label="Notice sections" layout="underline">
        <TabList className="tabs-line">
          <Tab value="overview" icon={LayoutGrid}>
            Overview
          </Tab>
          <Tab value="text" icon={FileText} count={languages.data?.length}>
            Text
          </Tab>
          <Tab value="purposes" icon={ListChecks} count={purposes.data?.length}>
            Purposes
          </Tab>
          <Tab value="approval" icon={Globe} count={languages.data?.length}>
            Legal approval
          </Tab>
        </TabList>

        <TabPanel value="overview" className="rb-body">
          {showChecklist && checklist.data && (
            <Section
              icon={checklist.data.publishable ? CheckCircle2 : ListTodo}
              title="Publication checklist"
              // The officer's, and only theirs: the endpoint is DPO-only, so
              // offering this to an author was a button that always failed.
              actions={
                isDpo &&
                checklist.data.publishable && (
                  <Button variant="primary" size="sm" onClick={() => setConfirming(true)}>
                    <Lock className="size-4" />
                    Publish this notice
                  </Button>
                )
              }
            >
              {checklist.data.publishable ? (
                <p className="text-sm">
                  {isDpo
                    ? "This notice is complete and ready to publish."
                    : "This notice is complete. The Privacy Office publishes it."}
                </p>
              ) : (
                <div className="path-needs is-alone">
                  <p>
                    {checklist.data.blocking.length === 1
                      ? "One thing blocks publication"
                      : `${checklist.data.blocking.length} things block publication`}
                  </p>
                  <ul>
                    {checklist.data.blocking.map((item) => (
                      <li key={item}>
                        <AlertTriangle aria-hidden="true" />
                        <span>{item}</span>
                        {/* Each line points at the card that fixes it, on this
                            page. Matched on the server's own wording, which is
                            the same trade the transitions card makes. */}
                        {sectionFor(item) && (
                          <a href={`#${sectionFor(item)}`}>
                            fix this
                            <ArrowRight aria-hidden="true" />
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Section>
          )}

          <Section id="notice-rule3" icon={FileText} title="Rule 3 elements">
            <Facts>
              <FactOf icon={Undo2} label="Withdraw consent">
                <a
                  href={n.withdraw_url}
                  className="wrap-anywhere text-accent-text hover:underline"
                >
                  {n.withdraw_url}
                </a>
              </FactOf>
              <FactOf icon={Scale} label="Exercise rights">
                <a
                  href={n.exercise_rights_url}
                  className="wrap-anywhere text-accent-text hover:underline"
                >
                  {n.exercise_rights_url}
                </a>
              </FactOf>
              <FactOf icon={Landmark} label="Board complaint">
                <a
                  href={n.board_complaint_url}
                  className="wrap-anywhere text-accent-text hover:underline"
                >
                  {n.board_complaint_url}
                </a>
              </FactOf>
              <FactOf icon={Mail} label="DPO contact">
                {n.dpo_contact}
              </FactOf>
              <FactOf icon={Users} label="Applies to">
                {n.applicable_to ? (
                  humanise(n.applicable_to)
                ) : (
                  // Named as blocking rather than left blank, because it is:
                  // publication refuses without it, and "—" would read as a
                  // field nobody needed to fill in.
                  <span className="text-warning-text">
                    Not set — publication is blocked until this says who the notice
                    addresses
                  </span>
                )}
              </FactOf>
              {n.template_code && (
                <FactOf icon={FileStack} label="Made from">
                  Template {n.template_code}
                </FactOf>
              )}
              <FactOf icon={Building2} label="Recipients" wide={Boolean(n.recipients_text)}>
                {n.recipients_text ?? "Generated from the project's sites at publication"}
              </FactOf>
            </Facts>
          </Section>

          {/* Its own card rather than a fact in the list above, because it is
              addressed to a different reader. Everything above describes the
              notice; this is an instruction to whoever collects against it.

              Never served to a data principal: the public endpoints name their
              columns explicitly, so it cannot reach them by being shown here. */}
          {n.note && (
            <Section icon={StickyNote} title="For whoever collects against this notice">
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{n.note}</p>
              <p className="mt-2 text-xs text-text-subtle">
                Not part of the notice. The data principal never sees this.
              </p>
            </Section>
          )}
        </TabPanel>

        <TabPanel value="text" className="rb-body">
          <NoticeText
            languages={languages.data}
            isLoading={languages.isLoading}
            canEdit={isDpo && isDraft}
            onEdit={(lang) =>
              setLanguageSheet({
                code: lang.language_code,
                approved: Boolean(lang.approved_at),
              })
            }
          />
        </TabPanel>

        <TabPanel value="purposes" className="rb-body">
          <Section
            id="notice-purposes"
            icon={ListChecks}
            title="Purposes"
            open
            actions={
              isDpo &&
              isDraft && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditingPurposes(true)}
                >
                  <Plus className="size-4" />
                  Manage
                </Button>
              )
            }
          >
            {purposes.isLoading ? (
              <Skeleton className="h-24" />
            ) : !purposes.data?.length ? (
              <Nothing icon={ListChecks}>No purposes attached</Nothing>
            ) : (
              <Rows facts={3}>
                {purposes.data.map((purpose) => (
                  <Row
                    key={purpose.purpose_uuid}
                    icon={Target}
                    title={purpose.name}
                    facts={[
                      {
                        label: "Basis",
                        value:
                          purpose.lawful_basis === "consent_s6"
                            ? "Consent (s.6)"
                            : `s.7 ${purpose.s7_clause ?? ""}`,
                      },
                      {
                        label: "Kept for",
                        value: formatDuration(purpose.retention_period),
                      },
                      {
                        label: "On this notice",
                        value: purpose.is_mandatory ? "Cannot be refused" : "Optional",
                      },
                    ]}
                    status={
                      <>
                        <StatusBadge kind="purpose" value={purpose.status} />
                        <Rule3Badge purpose={purpose} />
                      </>
                    }
                    // Draft only. A published notice is frozen and hashed; changing
                    // what it says is a new version, not an edit, and the API
                    // refuses it either way.
                    actions={
                      isDpo &&
                      isDraft && (
                        <>
                          {/* One decision per purpose, deliberately, and taken
                              here rather than in the register: the set is what
                              the officer is reading, so this is where they
                              should be able to act on it. */}
                          {purpose.status === "draft" && (
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={activating === purpose.purpose_uuid}
                              onClick={() => onActivate(purpose)}
                              title="Activate purpose"
                            >
                              <CheckCircle2 className="size-4" />
                              Activate
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Customise for this notice"
                            onClick={() => setNarrowing(purpose)}
                            title="State Rule 3(b) more narrowly on this notice"
                          >
                            <SlidersHorizontal className="size-4" />
                            Customise
                          </Button>
                        </>
                      )
                    }
                  >
                    <RichText text={purpose.description} />
                    <p>
                      Data used: {purpose.data_categories.map(humanise).join(", ")}
                      {/* Named where they differ, because otherwise a reviewer
                          comparing this against the purpose register would find
                          two lists and no explanation. */}
                      {purpose.is_overridden && (
                        <span className="text-accent-text"> (this notice only)</span>
                      )}
                    </p>
                  </Row>
                ))}
              </Rows>
            )}
          </Section>
        </TabPanel>

        <TabPanel value="approval" className="rb-body">
          <Section
            id="notice-languages"
            icon={Globe}
            title="Legal approval, per language"
            open
            actions={
              isDpo &&
              isDraft && (
                <Button variant="secondary" size="sm" onClick={() => setLanguageSheet({})}>
                  <Plus className="size-4" />
                  Add language
                </Button>
              )
            }
          >
            {languages.isLoading ? (
              <Skeleton className="h-20" />
            ) : !languages.data?.length ? (
              <Nothing icon={Globe}>No text yet</Nothing>
            ) : (
              <Rows facts={2}>
                {languages.data.map((lang) => (
                  <Row
                    key={lang.notice_language_uuid}
                    icon={LanguagesIcon}
                    title={<span className="capitalize">{lang.language_code}</span>}
                    line={<>Fingerprint {shortHash(lang.content_hash)}</>}
                    facts={[
                      {
                        label: "Approved by",
                        value: lang.approved_by_name ?? "Nobody yet",
                      },
                      {
                        label: "Approved",
                        value: lang.approved_at
                          ? formatDateTime(lang.approved_at)
                          : "Not yet",
                      },
                    ]}
                    status={
                      <Badge tone={lang.approved_at ? "success" : "warning"} dot>
                        {lang.approved_at ? "Approved" : "Not legally approved"}
                      </Badge>
                    }
                    actions={
                      isDpo &&
                      isDraft && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setLanguageSheet({
                                code: lang.language_code,
                                approved: Boolean(lang.approved_at),
                              })
                            }
                          >
                            <Pencil className="size-4" />
                            Edit
                          </Button>
                          {/* Approving stays with the DPO. An author who could
                              sign off their own text would make the review a
                              formality — and the approved hash is what a data
                              subject's consent is matched against. */}
                          {!lang.approved_at && (
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={approve.isPending}
                              onClick={async () => {
                                try {
                                  await approve.mutateAsync(lang.language_code);
                                  toast.success(
                                    `${lang.language_code} approved`,
                                    "Its hash is what a data subject's consent will be matched against.",
                                  );
                                } catch (err) {
                                  toast.error(
                                    "Could not approve",
                                    err && typeof err === "object" && "userMessage" in err
                                      ? (err as { userMessage: () => string }).userMessage()
                                      : "Please try again.",
                                  );
                                }
                              }}
                            >
                              <Check className="size-4" />
                              Approve
                            </Button>
                          )}
                        </>
                      )
                    }
                  />
                ))}
              </Rows>
            )}
          </Section>
        </TabPanel>
      </Tabs>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent icon={Send} title="Publish this notice?">
          <p className="text-sm leading-relaxed">
            Publishing is not reversible. Every language is hashed and frozen, and the
            recipient list is made from the project&apos;s active sites. From then on,
            everyone who consents is consenting to exactly this text; a correction means a
            new version.
          </p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={publish.isPending} onClick={onPublish}>
              Publish and freeze
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editingNotice} onOpenChange={setEditingNotice}>
        <DialogContent
          icon={PencilLine}
          title="Edit notice"
          description="Drafts only."
          size="lg"
        >
          <NoticeForm notice={n} onDone={() => setEditingNotice(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={editingPurposes} onOpenChange={setEditingPurposes}>
        <DialogContent
          icon={ListChecks}
          title="Purposes on this notice"
          description="Active purposes only, while the notice is a draft."
          size="lg"
        >
          <NoticePurposesForm noticeUuid={uuid} />
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(languageSheet)}
        onOpenChange={(o) => !o && setLanguageSheet(null)}
      >
        <DialogContent
          icon={LanguagesIcon}
          title={
            languageSheet?.code
              ? `Edit ${humanise(languageSheet.code)} text`
              : "Add language"
          }
          description="This exact text is hashed at publication and becomes the record of what was agreed to."
          size="lg"
        >
          {languageSheet && (
            <LanguageForm
              noticeUuid={uuid}
              existingCode={languageSheet.code}
              existingText={
                languages.data?.find((l) => l.language_code === languageSheet.code)
                  ?.rendered_text
              }
              wasApproved={languageSheet.approved}
              onDone={() => setLanguageSheet(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Rule3OverrideDialog
        noticeUuid={uuid}
        purpose={narrowing}
        onClose={() => setNarrowing(null)}
      />
    </>
  );
}
