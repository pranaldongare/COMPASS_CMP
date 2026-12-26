/**
 * One account, to read (2026-10-09).
 *
 * The register only offered Edit, so reading an account meant opening a form
 * that could change it. This is the account as it stands - name, contacts,
 * role, person type, status - and how its person type has changed. An
 * administrator edits from here, and since 2026-11-11 does everything else the
 * register's row menu offers too - change the role, reset MFA, resend an
 * invitation, end or restore access - through the same `useAccountActions`.
 *
 * Laid out as the other record pages (2026-10-10): a summary card over
 * underline tabs - the account, whom a collection owner collects for (their
 * roles only, as before), an HR PoC's categories (0052), and the person
 * type's history. The fragment names
 * the tab, so each can be linked to.
 */
"use client";

import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CalendarClock,
  CalendarDays,
  FolderTree,
  Hash,
  History as HistoryIcon,
  IdCard,
  LayoutGrid,
  Mail,
  Pencil,
  Phone,
  Tags,
  UserPen,
  UserRound,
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
import { Th } from "@/components/data-display/column-head";
import { Button, Skeleton, Table, Td, Tr } from "@/components/ui/primitives";
import { StatusBadge, statusLabel } from "@/components/ui/status";
import { Tab, TabList, TabPanel, Tabs, useHashTab } from "@/components/ui/tabs";
import { AuditTrailLink } from "@/components/data-display/audit-link";
import { UserCategoriesForm } from "@/features/hr-categories/components/user-categories";
import { useAccountActions } from "@/features/users/components/account-actions";
import { UserForm } from "@/features/users/components/forms";
import { ProcessorsForm } from "@/features/users/components/processors";
import { usePersonTypeHistory, useUser } from "@/features/users";
import { formatDate, formatDateTime, humanise } from "@/lib/format";
import { useAuth } from "@/providers";

const TABS = ["overview", "collects", "categories", "history"] as const;

export default function UserDetailPage() {
  const { uuid } = useParams<{ uuid: string }>();
  const { me } = useAuth();
  const user = useUser(uuid);
  const history = usePersonTypeHistory(uuid);
  const [editing, setEditing] = React.useState(false);
  const [settingProcessors, setSettingProcessors] = React.useState(false);
  const [settingCategories, setSettingCategories] = React.useState(false);
  const [tab, setTab] = useHashTab(TABS, "overview");
  const isAdmin = me?.role === "admin";
  const account = useAccountActions();

  if (user.error && (!user.data || !user.error.isTransient)) {
    return (
      <ErrorFor
        error={user.error}
        what="account"
        back={{ href: "/users", label: "All accounts" }}
      />
    );
  }
  if (user.isLoading || !user.data) {
    return (
      <>
        <PageHeader title="Account" breadcrumb={<BackLink />} />
        <Skeleton className="h-80" />
      </>
    );
  }

  const u = user.data;
  const changes = history.data ?? [];
  // A DCO's or an RCO's processors; every other role collects for nobody.
  const collects = u.role === "dco" || u.role === "rco";
  const processors = u.processors ?? [];
  // The tab is for collection owners alone; an address naming it on any
  // other account opens the account instead of an empty panel.
  // An HR PoC's categories (0052): the ones they may run activities in.
  const runs = u.role === "hr_user";
  const categories = u.categories ?? [];
  const shown =
    (tab === "collects" && !collects) || (tab === "categories" && !runs) ? "overview" : tab;
  return (
    <>
      <PageHeader heading={false} title={u.full_name} breadcrumb={<BackLink />} />
      <RecordHeader
        icon={UserRound}
        person={u.full_name}
        title={u.full_name}
        meta={
          <>
            <span className="text-2xs font-semibold text-accent-text">Account</span>
            <StatusBadge kind="user" value={u.status} />
          </>
        }
        actions={
          <>
            <AuditTrailLink entityType="auth_user" uuid={u.uuid} label={u.full_name} />
            {isAdmin && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                  <Pencil className="size-4" />
                  Edit
                </Button>
                {/* The register's row menu, as buttons; the destructive one last. */}
                {[...account.actionsFor(u)]
                  .sort(
                    (a, b) =>
                      Number(Boolean(a.destructive)) - Number(Boolean(b.destructive)),
                  )
                  .map((a) => (
                    <Button
                      key={a.label}
                      variant={a.destructive ? "danger" : "secondary"}
                      size="sm"
                      disabled={a.disabled}
                      onClick={a.onSelect}
                    >
                      {a.icon && <a.icon className="size-4" />}
                      {a.label}
                    </Button>
                  ))}
              </>
            )}
          </>
        }
        facts={[
          { label: "Role", value: statusLabel("role", u.role), icon: BadgeCheck },
          {
            label: "Person type",
            value: u.person_type ? humanise(u.person_type) : "Not set",
            icon: IdCard,
          },
          collects
            ? {
                label: "Collects for",
                value: `${processors.length} ${processors.length === 1 ? "processor" : "processors"}`,
                icon: Building2,
                href: "#collects",
              }
            : runs
              ? {
                  label: "Categories",
                  value: `${categories.length} ${categories.length === 1 ? "category" : "categories"}`,
                  icon: Tags,
                  href: "#categories",
                }
              : {
                  label: "Organisation id",
                  value: u.organization_id ?? "None",
                  icon: Hash,
                },
          {
            label: "Registered",
            value: formatDate(u.created_at),
            icon: CalendarDays,
          },
          { label: "Email", value: u.email ?? "None", icon: Mail },
          { label: "Mobile", value: u.mobile ?? "None", icon: Phone },
        ]}
      />

      <Tabs
        value={shown}
        onValueChange={setTab}
        label="Account sections"
        layout="underline"
      >
        <TabList className="tabs-line">
          <Tab value="overview" icon={LayoutGrid}>
            Overview
          </Tab>
          {collects && (
            <Tab value="collects" icon={Building2} count={processors.length}>
              Collects for
            </Tab>
          )}
          {runs && (
            <Tab value="categories" icon={Tags} count={categories.length}>
              Categories
            </Tab>
          )}
          <Tab value="history" icon={HistoryIcon} count={history.data?.length}>
            Person type history
          </Tab>
        </TabList>

        <TabPanel value="overview" className="rb-body">
          {/* Email, mobile, role and person type are in the head's card. */}
          <Section icon={IdCard} title="The account">
            <Facts columns={3}>
              <FactOf icon={Hash} label="Person ID">
                {u.person_no ?? "—"}
              </FactOf>
              <FactOf icon={UserRound} label="Username">
                {u.username ?? "None"}
              </FactOf>
              <FactOf icon={BadgeCheck} label="Organisation ID">
                {u.organization_id ?? "None"}
              </FactOf>
              {/* ADR 0032: whose records this account reads. */}
              <FactOf icon={Building2} label="Office">
                {u.office_name ?? "Across both offices"}
              </FactOf>
              <FactOf icon={CalendarDays} label="Registered">
                {formatDateTime(u.created_at)}
              </FactOf>
              <FactOf icon={CalendarClock} label="Last changed">
                {formatDateTime(u.updated_at)}
              </FactOf>
            </Facts>
          </Section>
        </TabPanel>

        {collects && (
          <TabPanel value="collects" className="rb-body">
            <Section
              icon={Building2}
              title="Collects for"
              open
              actions={
                isAdmin && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSettingProcessors(true)}
                  >
                    <Pencil className="size-4" />
                    Change processors
                  </Button>
                )
              }
            >
              {!u.processors?.length ? (
                <Nothing icon={Building2}>
                  No processor yet, so they see no data sources and cannot add one.
                </Nothing>
              ) : (
                <Rows>
                  {u.processors.map((p) => (
                    <Row
                      key={p.processor_uuid}
                      icon={Building2}
                      title={p.legal_name}
                      href={`/processors/${p.processor_uuid}`}
                    />
                  ))}
                </Rows>
              )}
            </Section>
          </TabPanel>
        )}

        {runs && (
          <TabPanel value="categories" className="rb-body">
            <Section
              icon={Tags}
              title="Runs activities in"
              open
              actions={
                isAdmin && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSettingCategories(true)}
                  >
                    <Pencil className="size-4" />
                    Change categories
                  </Button>
                )
              }
            >
              {categories.length === 0 ? (
                <Nothing icon={Tags}>No category yet, so they see no HR activity.</Nothing>
              ) : (
                <Rows>
                  {categories.map((c) => (
                    <Row
                      key={c.category_uuid}
                      icon={Tags}
                      title={c.name}
                      line={c.category_code}
                      href={`/hr-categories/${c.category_uuid}`}
                    />
                  ))}
                </Rows>
              )}
            </Section>
          </TabPanel>
        )}

        <TabPanel value="history" className="rb-body">
          <Section icon={HistoryIcon} title="Person type, over time" open>
            {history.isLoading ? (
              <Skeleton className="h-16" />
            ) : changes.length === 0 ? (
              <Nothing icon={HistoryIcon}>Never changed since the account was made</Nothing>
            ) : (
              <Table>
                <caption className="sr-only">
                  How this account&apos;s person type changed
                </caption>
                <thead>
                  <tr>
                    <Th>When</Th>
                    <Th>From</Th>
                    <Th>To</Th>
                    <Th>By</Th>
                  </tr>
                </thead>
                <tbody>
                  {changes.map((c) => (
                    <Tr key={c.history_uuid}>
                      <Td className="whitespace-nowrap text-text-muted">
                        {formatDateTime(c.changed_at)}
                      </Td>
                      <Td>{c.from_type ? humanise(c.from_type) : "Not set"}</Td>
                      <Td>{humanise(c.to_type)}</Td>
                      <Td className="text-text-muted">{c.changed_by_name}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Section>
        </TabPanel>
      </Tabs>

      <Dialog
        open={settingProcessors}
        onOpenChange={(o) => !o && setSettingProcessors(false)}
      >
        <DialogContent icon={Building2} title="Processors they collect for" size="lg">
          {settingProcessors && (
            <ProcessorsForm user={u} onDone={() => setSettingProcessors(false)} />
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={settingCategories}
        onOpenChange={(o) => !o && setSettingCategories(false)}
      >
        <DialogContent
          icon={FolderTree}
          title="Categories they run activities in"
          size="lg"
        >
          {settingCategories && (
            <UserCategoriesForm user={u} onDone={() => setSettingCategories(false)} />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={editing} onOpenChange={(o) => !o && setEditing(false)}>
        <DialogContent icon={UserPen} title="Edit account" size="lg">
          {editing && <UserForm user={u} onDone={() => setEditing(false)} />}
        </DialogContent>
      </Dialog>
      {account.dialogs}
    </>
  );
}

function BackLink() {
  return (
    <Link
      href="/users"
      className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Users
    </Link>
  );
}
