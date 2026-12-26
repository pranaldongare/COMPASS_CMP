/**
 * The account register.
 *
 * Two columns that look similar and are not: `role` is authorisation, and
 * `person_type` is identity. They are separate because a DPO is *also* an
 * employee, and a change of employment status must never silently alter what
 * somebody is permitted to do.
 *
 * There is no delete control, because there is no delete endpoint. Accounts
 * deactivate: deleting one orphans every audit row that names it as actor, and
 * an audit entry whose actor cannot be resolved proves nothing.
 */
"use client";

import { Eye, IdCard, Pencil, UserPen, UserPlus } from "lucide-react";
import * as React from "react";

import {
  Fact,
  RecordCard,
  StateFact,
  WhenFact,
  When,
} from "@/components/data-display/record-card";
import { PageHeader } from "@/components/layout/app-shell";
import {
  FilterBar,
  FilterSelect,
  useFilterParam,
  ResourceList,
  SearchBox,
  useCursorStack,
} from "@/components/data-display/resource-list";
import { RowActions } from "@/components/data-display/row-actions";
import { useAccountActions } from "@/features/users/components/account-actions";
import { UserForm } from "@/features/users/components/forms";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyRecords } from "@/components/ui/graphics";
import { Alert, Button, Skeleton } from "@/components/ui/primitives";
import { StatusBadge, statusLabel } from "@/components/ui/status";
import { useEnums } from "@/features/meta";
import { useUsers } from "@/features/users";
import type { User } from "@/types";
import { humanise } from "@/lib/format";
import { useAuth } from "@/providers";

function UsersPageView() {
  const { me } = useAuth();
  const stack = useCursorStack();
  // In the address, so a link from the dashboard ("accounts awaiting
  // activation") opens the register already filtered.
  const [role, setRole] = useFilterParam("role");
  const [status, setStatus] = useFilterParam("status");
  const [q, setQ] = useFilterParam("q");
  // One account, by uuid: where a link names somebody - the requester on a
  // rights request - it opens them, not the whole register (UX review).
  const [person, setPerson] = useFilterParam("person");

  // Change role, reset MFA, invitations and access: shared with the
  // account's own page (2026-11-11).
  const account = useAccountActions();

  const [creating, setCreating] = React.useState(false);
  const [editing, setEditing] = React.useState<User | null>(null);

  const { data: enums } = useEnums();
  const query = useUsers({
    role: role || undefined,
    status: status || undefined,
    q: q || undefined,
    person: person || undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });

  // The DPO reads this register; only an administrator provisions.
  const isAdmin = me?.role === "admin";

  return (
    <>
      <PageHeader
        title="Users"
        description="Manage accounts, roles, and invitations."
        actions={
          isAdmin ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <UserPlus className="size-4" />
              New account
            </Button>
          ) : null
        }
      />

      {person && (
        <Alert tone="info" className="mb-4">
          <span className="flex flex-wrap items-center justify-between gap-2">
            Showing one person.
            <Button variant="ghost" size="sm" onClick={() => setPerson("")}>
              Show everyone
            </Button>
          </span>
        </Alert>
      )}

      <FilterBar>
        <SearchBox
          value={q}
          instant={false}
          placeholder="Name, or a whole email, mobile or id"
          onSubmit={(term) => {
            setQ(term);
            stack.reset();
          }}
        />
        <FilterSelect
          label="Role"
          value={role}
          onChange={(v) => {
            setRole(v);
            stack.reset();
          }}
          options={enums?.user_role ?? []}
          allLabel="All roles"
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            stack.reset();
          }}
          options={enums?.user_status ?? []}
          allLabel="All statuses"
        />
      </FilterBar>

      <ResourceList<User>
        query={query}
        stack={stack}
        caption="Registered accounts"
        keyOf={(u) => u.uuid}
        empty={{
          illustration: <EmptyRecords />,
          title: role || status || q ? "No accounts match" : "No accounts",
          description:
            "Staff are provisioned by an administrator; data subjects self-register through a consent link.",
        }}
        asList
        row={(u) => (
          <RecordCard
            person={u.full_name}
            title={u.full_name}
            href={`/users/${u.uuid}`}
            line={u.email ?? u.mobile}
            lineWidth={[14.2, 15]}
            lineLeast={14}
            cols={[[10.8, 17], 6.6, 9.75]}
            endWidth={4.2}
            details={[
              ["Email", u.email],
              ["Mobile", u.mobile],
              ["Username", u.username],
              ["Role", statusLabel("role", u.role)],
              ["Person type", u.person_type && humanise(u.person_type)],
              ["Organisation ID", u.organization_id],
              ["Office", u.office_name],
              ["Person number", u.person_no],
              ["Registered", <When key="r" at={u.created_at} />],
              ["Last changed", <When key="c" at={u.updated_at} />],
            ]}
            openLabel="Open account"

            end={
              // Everything a row can do, in one menu (2026-10-10); the guards
              // are `useAccountActions`', shared with the account's page.
              <RowActions
                onCard
                label={`Actions for ${u.full_name}`}
                actions={[
                  { label: "View", icon: Eye, href: `/users/${u.uuid}` },
                  ...(isAdmin
                    ? [{ label: "Edit", icon: Pencil, onSelect: () => setEditing(u) }]
                    : []),
                  ...account.actionsFor(u),
                ]}
              />
            }
          >
            <Fact
              icon={IdCard}
              label={u.person_type ? humanise(u.person_type) : "No person type"}
              both="wide"
            >
              {statusLabel("role", u.role)}
            </Fact>
            <StateFact>
              <StatusBadge kind="user" value={u.status} />
            </StateFact>
            <WhenFact at={u.created_at} label="Registered" dateOnly />
          </RecordCard>
        )}
      />

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent
          icon={UserPlus}
          title="Provision an account"
          description="They are sent an email to set their own password."
          size="lg"
        >
          <UserForm onDone={() => setCreating(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent icon={UserPen} title="Edit account" size="lg">
          {editing && <UserForm user={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>

      {account.dialogs}
    </>
  );
}

/**
 * `useFilterParam` reads the query string, which forces client rendering, so
 * Next wants a boundary around the view.
 */
export default function UsersPage() {
  return (
    <React.Suspense fallback={<Skeleton className="h-96" />}>
      <UsersPageView />
    </React.Suspense>
  );
}
