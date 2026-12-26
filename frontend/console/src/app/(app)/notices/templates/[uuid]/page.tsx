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
  Copy,
  FileStack,
  FileText,
  Hash,
  Languages as LanguagesIcon,
  ListChecks,
  Pencil,
  Plus,
  ScrollText,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import * as React from "react";

import { PageHeader } from "@/components/layout/app-shell";
import { RecordHeader } from "@/components/layout/record-header";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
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
  Field,
  Mono,
  Select,
  Skeleton,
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
import { formatDateTime } from "@/lib/format";
import { useAuth, useToast } from "@/providers";
import type { LanguageCode, NoticeTemplateDetail, NoticeTemplateLanguage } from "@/types";
import { RichText } from "@/components/data-display/rich-text";
import { RichEditor } from "@/components/rich-editor";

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
  if (template.error) {
    return (
      <Alert tone="danger" title="Could not load this template">
        {template.error.userMessage()}
      </Alert>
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
            href={t.office_code === "rnd" ? "/notices?tab=templates" : "/notices/templates"}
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
            <span className="text-2xs font-semibold tracking-wider text-accent-text uppercase">
              Notice template
            </span>
            <TemplateStatusBadge status={t.status} />
            <Mono className="font-semibold text-text">{t.template_code}</Mono>
            <CopyIdButton template={t} />
          </>
        }
        actions={
          <>
            <AuditTrailLink entityType="notice_template" uuid={t.template_uuid} label={t.title} />
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="size-4" />
              Edit details
            </Button>
            <RetireButton template={t} />
          </>
        }
        facts={
          versioned
            ? [
                { label: "Template ID", value: t.template_code, icon: Hash, tint: 0 },
                { label: "Category", value: t.category_code ?? "—", icon: ListChecks, tint: 1 },
                {
                  label: "Versions",
                  value: t.version_count ?? 0,
                  icon: LanguagesIcon,
                  tint: 2,
                  href: "#versions",
                },
              ]
            : [
                { label: "Template ID", value: t.template_code, icon: Hash, tint: 0 },
                {
                  label: "Purposes",
                  value: t.purposes.length,
                  icon: ListChecks,
                  tint: 1,
                  href: "#purposes",
                },
                {
                  label: "Languages",
                  value: t.languages.length,
                  icon: LanguagesIcon,
                  tint: 2,
                  href: "#text",
                },
                {
                  label: "Used by",
                  value: `${t.notices.length} notice${t.notices.length === 1 ? "" : "s"}`,
                  icon: FileText,
                  tint: 3,
                  href: "#used-by",
                },
              ]
        }
      />

      <Tabs value={shown} onValueChange={setTab} label="Template sections" layout="underline">
        <TabList>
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

        <TabPanel value="details" className="space-y-5">
          {/* What the ID card said, now that the ID sits on the summary card. */}
          <div className="space-y-1 text-sm text-text-muted">
            <p>
              {versioned
                ? "A notice written before any activity exists. Never shown to anybody until an activity uses it."
                : "A notice written before any project exists. Never shown to anybody until a project uses it."}
            </p>
            <p className="max-w-3xl">
              {t.office_code !== "rnd"
                ? t.status === "active"
                  ? `For the ${t.category_name ?? "category"}'s activities: an HR PoC uses it when they start one.`
                  : "Retired: no new activity can use it. Bring it back to use it again."
                : t.status === "active"
                  ? "Give its ID to the study's R&D User. On their project they choose Use a notice template and enter it; the project gets its own draft notice from it, to approve and publish."
                  : "Retired: it can no longer be used. Notices already made from it are unaffected. Bring it back to use it again."}
            </p>
          </div>
          <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
            <Details template={t} />
            {versioned ? (
              <CurrentText template={t} onVersions={() => setTab("versions")} />
            ) : (
              <div id="purposes" className="scroll-mt-20">
                <Purposes template={t} />
              </div>
            )}
          </div>
        </TabPanel>
        {versioned && (
          <TabPanel value="versions" className="space-y-5">
            <VersionsPanel
              template={t}
              canWrite={me?.writes.includes("notice_template") ?? false}
            />
          </TabPanel>
        )}
        <TabPanel value="text" className="space-y-5">
          <div id="languages" className="scroll-mt-20">
            <Languages template={t} />
          </div>
        </TabPanel>
        <TabPanel value="used-by" className="space-y-5">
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
    <Card>
      <CardHeader>
        <CardTitle>Details</CardTitle>
        <p className="mt-1 text-xs text-text-muted">
          Written by {t.created_by_name} on {formatDateTime(t.created_at)} · last changed{" "}
          {formatDateTime(t.updated_at)}
        </p>
      </CardHeader>
      <CardBody>
        <DescriptionList>
          {t.category_uuid && (
            <DescriptionItem term="Category">
              <Link
                href={`/hr-categories/${t.category_uuid}`}
                className="hover:text-accent-text hover:underline"
              >
                <Mono>{t.category_code}</Mono> · {t.category_name}
              </Link>
            </DescriptionItem>
          )}
          <DescriptionItem term="Applies to">
            {audience ?? "Not decided yet"}
          </DescriptionItem>
          <DescriptionItem term="DPO contact">{t.dpo_contact}</DescriptionItem>
          <DescriptionItem term="Withdraw consent">
            <span className="break-all">{t.withdraw_url}</span>
          </DescriptionItem>
          <DescriptionItem term="Exercise rights">
            <span className="break-all">{t.exercise_rights_url}</span>
          </DescriptionItem>
          <DescriptionItem term="Board complaint">
            <span className="break-all">{t.board_complaint_url}</span>
          </DescriptionItem>
          {t.note && (
            <DescriptionItem term="Note for the collector">{t.note}</DescriptionItem>
          )}
        </DescriptionList>
      </CardBody>
    </Card>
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
    <Card>
      <CardHeader>
        <CardTitle>Purposes · {t.purposes.length}</CardTitle>
        <p className="mt-1 text-xs text-text-muted">
          From the purpose register. A draft purpose can be put here; a notice made from the
          template cannot be published until the purpose is activated.
        </p>
      </CardHeader>
      <CardBody className="space-y-3">
        {t.purposes.length === 0 ? (
          <p className="text-sm text-text-muted">No purposes yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {t.purposes.map((p) => (
              <li
                key={p.purpose_uuid}
                className="flex flex-wrap items-center gap-2 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {p.name}{" "}
                    <Mono className="text-xs text-text-subtle">{p.purpose_code}</Mono>
                  </p>
                  <p className="text-xs text-text-muted">
                    {p.is_mandatory ? "Mandatory" : "Optional"}
                    {p.data_categories.length > 0 && ` · ${p.data_categories.join(", ")}`}
                  </p>
                </div>
                {p.status !== "active" && <Badge tone="warning">{p.status}</Badge>}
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
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-end gap-2">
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
      </CardBody>
    </Card>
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
    <Card>
      <CardHeader className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>
            Text · {t.languages.length} language{t.languages.length === 1 ? "" : "s"}
          </CardTitle>
          <p className="mt-1 text-xs text-text-muted">
            What a data principal will read once a project uses it. Each language is
            approved on the project&apos;s notice, not here.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={enums !== undefined && missing.length === 0}
          onClick={() => setEditing("new")}
        >
          <Plus className="size-4" />
          Add a language
        </Button>
      </CardHeader>
      <CardBody className="space-y-3">
        {t.languages.length === 0 ? (
          <p className="text-sm text-text-muted">No text yet. Add English first.</p>
        ) : (
          t.languages.map((l) => (
            <div key={l.language_code} className="rounded-md border border-border">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
                <p className="text-sm font-medium">
                  {labels.get(l.language_code) ?? l.language_code}
                  <span className="ml-2 text-xs font-normal text-text-muted">
                    {l.updated_by_name} · {formatDateTime(l.updated_at)}
                  </span>
                </p>
                <div className="flex gap-1">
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
                  </Button>
                </div>
              </div>
              <RichText
                text={l.rendered_text}
                className="max-h-64 overflow-y-auto px-3 py-2 text-sm leading-relaxed text-text-muted"
              />
            </div>
          ))
        )}
      </CardBody>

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
    </Card>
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
        hint="Paste from Word: bold, highlight, alignment, lists and tables are kept. Notices already made from this template keep their own text."
        required
      >
        {(p) => (
          <RichEditor
            {...p}
            label="Notice text"
            value={text}
            onChange={setText}
            rows={14}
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
    <Card>
      <CardHeader>
        <CardTitle>Used by · {t.notices.length}</CardTitle>
        <p className="mt-1 text-xs text-text-muted">
          Project notices made from this template. Each is the project&apos;s own copy,
          approved and published there.
        </p>
      </CardHeader>
      <CardBody>
        {t.notices.length === 0 ? (
          <p className="text-sm text-text-muted">No project has used it yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {t.notices.map((n) => (
              <li
                key={n.notice_uuid}
                className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm"
              >
                <Link
                  href={`/notices/${n.notice_uuid}`}
                  className="font-medium text-accent-text hover:underline"
                >
                  {n.notice_code} v{n.version}
                </Link>
                <Link
                  href={`/projects/${n.project_uuid}`}
                  className="text-text-muted hover:text-text hover:underline"
                >
                  {n.project_name}
                </Link>
                <StatusBadge kind="notice" value={n.status} />
                <span className="ml-auto text-xs text-text-muted">
                  {formatDateTime(n.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
