/**
 * One notice template (0044): the DPO's, or the Legal office's under one of
 * its categories (0052).
 *
 * It leads with its ID, because handing that to a study's R&D User is what a
 * template is for: on the summary card, with Copy ID beside it (2026-10-10).
 * Then what a notice made from it will carry - its details, its purposes, its
 * text in each language - each edited in place, and last the project notices
 * already made from it. Those are copies: nothing here changes them, and the
 * page says so wherever an edit might look as if it would.
 */
"use client";

import {
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  Copy,
  FileStack,
  FileText,
  Landmark,
  Languages as LanguagesIcon,
  ListChecks,
  Mail,
  Pencil,
  Plus,
  Scale,
  ScrollText,
  StickyNote,
  Tags,
  Target,
  Trash2,
  Undo2,
  UserRound,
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
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import {
  Alert,
  Badge,
  Button,
  Field,
  Mono,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { StatusBadge } from "@/components/ui/status";
import { Tab, TabList, TabPanel, Tabs, useHashTab } from "@/components/ui/tabs";
import { AuditTrailLink } from "@/components/data-display/audit-link";
import { useEnums } from "@/features/meta";
import { TemplateForm } from "@/features/notice-templates/components/template-form";
import { TemplateStatusBadge } from "@/features/notice-templates/components/templates-panel";
import {
  useAttachTemplatePurpose,
  useDetachTemplatePurpose,
  useRemoveTemplateLanguage,
  useSetNoticeTemplateStatus,
  useSetTemplateLanguage,
} from "@/features/notice-templates/mutations";
import { useNoticeTemplate } from "@/features/notice-templates/queries";
import {
  CurrentText,
  VersionsPanel,
} from "@/features/notice-templates/components/versions-panel";
import { AUDIENCES } from "@/features/notices/components/notice-form";
import { usePurposes } from "@/features/registry";
import { copyText } from "@/lib/browser";
import { formatDate, formatDateTime, humanise } from "@/lib/format";
import { useAuth, useToast } from "@/providers";
import type { LanguageCode, NoticeTemplateDetail, NoticeTemplateLanguage } from "@/types";
import { LinkedText } from "@/components/data-display/linked-text";

function messageOf(err: unknown, fallback: string): string {
  return err && typeof err === "object" && "userMessage" in err
    ? (err as { userMessage: () => string }).userMessage()
    : fallback;
}

const TABS = ["details", "text", "used-by", "versions"] as const;
type TemplateTab = (typeof TABS)[number];
/** Card anchors inside a tab, so a link can name the card it means. */
const SECTIONS: Record<string, TemplateTab> = {
  purposes: "details",
  languages: "text",
  notices: "used-by",
};

export default function NoticeTemplatePage() {
  const params = useParams<{ uuid: string }>();
  const { me } = useAuth();
  const template = useNoticeTemplate(params?.uuid);
  const [editing, setEditing] = React.useState(false);
  const [tab, setTab, hash] = useHashTab(TABS, "details", SECTIONS);
  const loaded = Boolean(template.data);
  // A fragment naming a card, not a tab: the tab is open by now, so bring the
  // card itself into view - the browser's own jump ran before it existed.
  React.useEffect(() => {
    if (!loaded || !Object.hasOwn(SECTIONS, hash)) return;
    document.getElementById(hash)?.scrollIntoView?.({ block: "start" });
  }, [hash, loaded]);

  if (template.isLoading) return <Skeleton className="h-96" />;
  if (template.error && (!template.data || !template.error.isTransient)) {
    return (
      <ErrorFor
        error={template.error}
        what="template"
        back={{ href: "/notices/templates", label: "Notice templates" }}
      />
    );
  }
  const t = template.data;
  if (!t) return null;
  // A Legal office template is versioned (0053): what its activities serve is
  // a version's text and purposes, not the template's own.
  const versioned = t.office_code !== "rnd";
  const shown = versioned && (tab === "text" || tab === "used-by") ? "versions" : tab;

  return (
    <>
      {/* The trail, then the template's summary card (2026-10-10, the detail
          look): its ID to give out sits on the status line with Copy ID, which
          replaces the card that held it big; the tabs below hold what a notice
          made from it will carry, and who has used it. */}
      <PageHeader
        heading={false}
        breadcrumb={
          <Link
            href="/notices/templates"
            className="inline-flex items-center gap-1 hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Notice templates
          </Link>
        }
        title={t.title}
      />
      <RecordHeader
        icon={FileStack}
        title={t.title}
        meta={
          <>
            <span className="text-2xs font-semibold text-accent-text">Notice template</span>
            <TemplateStatusBadge status={t.status} />
            <Mono className="font-semibold text-text">{t.template_code}</Mono>
            <CopyIdButton template={t} />
          </>
        }
        actions={
          <>
            <AuditTrailLink
              entityType="notice_template"
              uuid={t.template_uuid}
              label={t.title}
            />
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="size-4" />
              Edit details
            </Button>
            <RetireButton template={t} />
          </>
        }
        lead={
          versioned
            ? {
                label: t.version_count === 1 ? "Version" : "Versions",
                value: t.version_count ?? 0,
                href: "#versions",
              }
            : {
                label: t.notices.length === 1 ? "Notice uses it" : "Notices use it",
                value: t.notices.length,
                href: "#used-by",
              }
        }
        facts={
          versioned
            ? [
                {
                  label: "Category",
                  value: t.category_code ?? "—",
                  icon: ListChecks,
                },
                { label: "Made by", value: t.created_by_name, icon: UserRound },
                { label: "Created", value: formatDate(t.created_at), icon: CalendarDays },
              ]
            : [
                {
                  label: "Purposes",
                  value: t.purposes.length,
                  icon: ListChecks,
                  href: "#purposes",
                },
                {
                  label: "Languages",
                  value: t.languages.length,
                  icon: LanguagesIcon,
                  href: "#text",
                },
                { label: "Made by", value: t.created_by_name, icon: UserRound },
                { label: "Created", value: formatDate(t.created_at), icon: CalendarDays },
              ]
        }
      />

      <Tabs
        value={shown}
        onValueChange={setTab}
        label="Template sections"
        layout="underline"
      >
        <TabList className="tabs-line">
          <Tab value="details" icon={ScrollText}>
            Details
          </Tab>
          {versioned ? (
            <Tab value="versions" icon={LanguagesIcon} count={t.version_count ?? 0}>
              Versions
            </Tab>
          ) : (
            <>
              <Tab value="text" icon={LanguagesIcon} count={t.languages.length}>
                Text
              </Tab>
              <Tab value="used-by" icon={FileText} count={t.notices.length}>
                Used by
              </Tab>
            </>
          )}
        </TabList>

        <TabPanel value="details" className="rb-body">
          <Details template={t} />
          {versioned ? (
            <CurrentText template={t} onVersions={() => setTab("versions")} />
          ) : (
            <div id="purposes" className="scroll-mt-20">
              <Purposes template={t} />
            </div>
          )}
        </TabPanel>
        {versioned && (
          <TabPanel value="versions" className="rb-body">
            <VersionsPanel
              template={t}
              canWrite={me?.writes.includes("notice_template") ?? false}
            />
          </TabPanel>
        )}
        <TabPanel value="text" className="rb-body">
          <div id="languages" className="scroll-mt-20">
            <Languages template={t} />
          </div>
        </TabPanel>
        <TabPanel value="used-by" className="rb-body">
          <div id="notices" className="scroll-mt-20">
            <UsedBy template={t} />
          </div>
        </TabPanel>
      </Tabs>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent title="Edit the template" size="lg">
          <TemplateForm template={t} onDone={() => setEditing(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Puts the ID on the clipboard - handing it out is what a template is for. */
function CopyIdButton({ template: t }: { template: NoticeTemplateDetail }) {
  const toast = useToast();
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-7 px-2"
      onClick={async () => {
        const ok = await copyText(t.template_code);
        if (ok) toast.success(`${t.template_code} copied`);
        else toast.error("Could not copy", "Select the ID and copy it by hand.");
      }}
    >
      <Copy className="size-3.5" />
      Copy ID
    </Button>
  );
}

function RetireButton({ template: t }: { template: NoticeTemplateDetail }) {
  const toast = useToast();
  const status = useSetNoticeTemplateStatus(t.template_uuid);
  const retiring = t.status === "active";
  return (
    <Button
      variant={retiring ? "subtle" : "secondary"}
      size="sm"
      loading={status.isPending}
      onClick={async () => {
        try {
          await status.mutateAsync(retiring ? "retired" : "active");
          toast.success(
            retiring ? `${t.template_code} retired` : `${t.template_code} is back in use`,
            retiring ? "It can no longer be attached to a project." : undefined,
          );
        } catch (err) {
          toast.error("Not done", messageOf(err, "The server refused."));
        }
      }}
    >
      {retiring ? "Retire" : "Bring back"}
    </Button>
  );
}

function Details({ template: t }: { template: NoticeTemplateDetail }) {
  const audience = AUDIENCES.find((a) => a.value === t.applicable_to)?.label;
  return (
    <Section icon={ScrollText} title="Details">
      <Facts>
        {t.category_uuid && (
          <FactOf icon={Tags} label="Category">
            <Link
              href={`/hr-categories/${t.category_uuid}`}
              className="text-accent-text hover:underline"
            >
              {t.category_name}
            </Link>
          </FactOf>
        )}
        <FactOf icon={Users} label="Applies to">
          {audience ?? "Not decided yet"}
        </FactOf>
        <FactOf icon={Mail} label="DPO contact">
          {t.dpo_contact}
        </FactOf>
        <FactOf icon={Undo2} label="Withdraw consent">
          <span className="break-all">{t.withdraw_url}</span>
        </FactOf>
        <FactOf icon={Scale} label="Exercise rights">
          <span className="break-all">{t.exercise_rights_url}</span>
        </FactOf>
        <FactOf icon={Landmark} label="Board complaint">
          <span className="break-all">{t.board_complaint_url}</span>
        </FactOf>
        <FactOf icon={CalendarClock} label="Last changed">
          {formatDateTime(t.updated_at)}
        </FactOf>
        {t.note && (
          <FactOf icon={StickyNote} label="Note for the collector" text wide>
            {t.note}
          </FactOf>
        )}
      </Facts>
    </Section>
  );
}

function Purposes({ template: t }: { template: NoticeTemplateDetail }) {
  const toast = useToast();
  const attach = useAttachTemplatePurpose(t.template_uuid);
  const detach = useDetachTemplatePurpose(t.template_uuid);
  const purposes = usePurposes({ limit: 200, sort: "name" });
  const [chosen, setChosen] = React.useState("");
  const [mandatory, setMandatory] = React.useState(false);
  const attached = new Set(t.purposes.map((p) => p.purpose_uuid));
  const options = (purposes.data?.items ?? []).filter(
    (p) => p.status !== "retired" && !attached.has(p.purpose_uuid),
  );

  async function add() {
    try {
      await attach.mutateAsync({ purpose_uuid: chosen, is_mandatory: mandatory });
      setChosen("");
      setMandatory(false);
    } catch (err) {
      toast.error("Not added", messageOf(err, "The server refused."));
    }
  }

  return (
    <Section icon={ListChecks} title="Purposes" open>
      {t.purposes.length === 0 ? (
        <Nothing icon={ListChecks}>No purposes yet</Nothing>
      ) : (
        <Rows facts={2}>
          {t.purposes.map((p) => (
            <Row
              key={p.purpose_uuid}
              icon={Target}
              title={p.name}
              line={p.purpose_code}
              facts={[
                {
                  label: "On the notice",
                  value: p.is_mandatory ? "Mandatory" : "Optional",
                },
                {
                  label: "Data used",
                  value: p.data_categories.map(humanise).join(", ") || "None",
                },
              ]}
              status={
                p.status !== "active" ? <Badge tone="warning">{p.status}</Badge> : undefined
              }
              actions={
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove ${p.name}`}
                  loading={detach.isPending && detach.variables === p.purpose_uuid}
                  onClick={() =>
                    detach
                      .mutateAsync(p.purpose_uuid)
                      .catch((err) =>
                        toast.error("Not removed", messageOf(err, "Refused.")),
                      )
                  }
                >
                  <Trash2 className="size-4" />
                  Remove
                </Button>
              }
            />
          ))}
        </Rows>
      )}
      <div className="rb-ask">
        <div className="flex w-full flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <Field label="Add a purpose">
              {(p) => (
                <Select
                  {...p}
                  value={chosen}
                  disabled={purposes.isLoading}
                  onChange={(e) => setChosen(e.target.value)}
                >
                  <option value="">Choose a purpose…</option>
                  {options.map((o) => (
                    <option key={o.purpose_uuid} value={o.purpose_uuid}>
                      {o.name} ({o.purpose_code}){o.status === "draft" ? " - draft" : ""}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <label className="flex h-9.5 items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 rounded border-border-strong accent-[var(--accent)]"
              checked={mandatory}
              onChange={(e) => setMandatory(e.target.checked)}
            />
            Mandatory
          </label>
          <Button
            variant="secondary"
            size="sm"
            className="h-9.5"
            disabled={!chosen}
            loading={attach.isPending}
            onClick={add}
          >
            <Plus className="size-4" />
            Add
          </Button>
        </div>
      </div>
    </Section>
  );
}

function Languages({ template: t }: { template: NoticeTemplateDetail }) {
  const toast = useToast();
  const { data: enums } = useEnums();
  const remove = useRemoveTemplateLanguage(t.template_uuid);
  const [editing, setEditing] = React.useState<NoticeTemplateLanguage | "new" | null>(null);
  const labels = new Map((enums?.language_code ?? []).map((o) => [o.value, o.label]));
  const missing = (enums?.language_code ?? []).filter(
    (o) => !t.languages.some((l) => l.language_code === o.value),
  );

  return (
    <Section
      icon={LanguagesIcon}
      title="Text"
      open
      actions={
        <Button
          variant="secondary"
          size="sm"
          disabled={enums !== undefined && missing.length === 0}
          onClick={() => setEditing("new")}
        >
          <Plus className="size-4" />
          Add a language
        </Button>
      }
    >
      {t.languages.length === 0 ? (
        <Nothing icon={LanguagesIcon}>No text yet. Add English first.</Nothing>
      ) : (
        <Rows facts={2}>
          {t.languages.map((l) => (
            <Row
              key={l.language_code}
              icon={LanguagesIcon}
              title={labels.get(l.language_code) ?? l.language_code}
              facts={[
                { label: "Last changed by", value: l.updated_by_name },
                { label: "Last changed", value: formatDateTime(l.updated_at) },
              ]}
              actions={
                <>
                  <Button variant="ghost" size="sm" onClick={() => setEditing(l)}>
                    <Pencil className="size-4" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove ${labels.get(l.language_code) ?? l.language_code}`}
                    loading={remove.isPending && remove.variables === l.language_code}
                    onClick={() =>
                      remove
                        .mutateAsync(l.language_code)
                        .catch((err) =>
                          toast.error("Not removed", messageOf(err, "Refused.")),
                        )
                    }
                  >
                    <Trash2 className="size-4" />
                    Remove
                  </Button>
                </>
              }
            >
              <p className="rb-words">
                <LinkedText text={l.rendered_text} />
              </p>
            </Row>
          ))}
        </Rows>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent
          title={editing === "new" ? "Add a language" : "Edit the text"}
          size="lg"
        >
          {editing !== null && (
            <LanguageEditor
              template={t}
              existing={editing === "new" ? undefined : editing}
              choices={editing === "new" ? missing : []}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </Section>
  );
}

function LanguageEditor({
  template: t,
  existing,
  choices,
  onDone,
}: {
  template: NoticeTemplateDetail;
  existing?: NoticeTemplateLanguage;
  choices: { value: string; label: string }[];
  onDone: () => void;
}) {
  const toast = useToast();
  const save = useSetTemplateLanguage(t.template_uuid);
  const [code, setCode] = React.useState<string>(
    existing?.language_code ?? choices[0]?.value ?? "english",
  );
  const [text, setText] = React.useState(existing?.rendered_text ?? "");
  const [error, setError] = React.useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await save.mutateAsync({ language_code: code as LanguageCode, rendered_text: text });
      toast.success("Text saved");
      onDone();
    } catch (err) {
      setError(messageOf(err, "The server refused."));
    }
  }

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      {!existing && (
        <Field label="Language" required>
          {(p) => (
            <Select {...p} value={code} onChange={(e) => setCode(e.target.value)}>
              {choices.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <Field
        label="Notice text"
        hint="Notices already made from this template keep their own text."
        required
      >
        {(p) => (
          <Textarea
            {...p}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={16}
            className="font-mono text-xs leading-relaxed"
          />
        )}
      </Field>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={!text.trim()}
          loading={save.isPending}
        >
          Save text
        </Button>
      </DialogFooter>
    </form>
  );
}

function UsedBy({ template: t }: { template: NoticeTemplateDetail }) {
  return (
    <Section icon={ScrollText} title="Used by" open>
      {t.notices.length === 0 ? (
        <Nothing icon={ScrollText}>No project has used it yet</Nothing>
      ) : (
        <Rows facts={2}>
          {t.notices.map((n) => (
            <Row
              key={n.notice_uuid}
              icon={ScrollText}
              title={`${n.notice_code} v${n.version}`}
              href={`/notices/${n.notice_uuid}`}
              facts={[
                {
                  label: "Project",
                  value: (
                    <Link
                      href={`/projects/${n.project_uuid}`}
                      className="text-accent-text hover:underline"
                    >
                      {n.project_name}
                    </Link>
                  ),
                },
                { label: "Made", value: formatDateTime(n.created_at) },
              ]}
              status={<StatusBadge kind="notice" value={n.status} />}
            />
          ))}
        </Rows>
      )}
    </Section>
  );
}
