/**
 * Your account.
 *
 * The session list is the part that earns its place. A session you do not
 * recognise is the earliest signal available that credentials have leaked, and
 * being able to end it without calling support is the difference between a
 * five-minute problem and a five-day one.
 */
"use client";

import {
  Building2,
  CalendarCheck,
  CircleCheck,
  Clock,
  IdCard,
  type LucideIcon,
  Mail,
  Monitor,
  Phone,
  UserRound,
  UsersRound,
} from "lucide-react";
import * as React from "react";

import { PageHeader } from "@/components/layout/app-shell";
import { DialogFooter } from "@/components/ui/dialog";
import { Tab, TabList, TabPanel, Tabs, useHashTab } from "@/components/ui/tabs";
import { Landscape } from "@/features/account/components/landscape";
import { NameEditor } from "@/features/account/components/name-editor";
import { SessionsCard } from "@/features/account/components/sessions-card";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  DescriptionItem,
  DescriptionList,
  Field,
  Input,
  Skeleton,
} from "@/components/ui/primitives";
import { softBreak } from "@/components/ui/soft-break";
import { StatusBadge } from "@/components/ui/status";
import { ApiError } from "@/lib/errors";
import {
  useRemoveSecondaryEmail,
  useRequestContactCode,
  useSessions,
  useUpdateMe,
  useVerifyContact,
} from "@/features/account";
import { cn, formatDate, formatDateTime, humanise } from "@/lib/format";
import { useAuth, useToast } from "@/providers";

const TABS = ["contacts", "sessions"] as const;

export default function AccountPage() {
  const { me } = useAuth();
  const sessions = useSessions();
  // In the address, so "your sessions" can be linked to and survives a reload.
  const [tab, setTab] = useHashTab(TABS, "contacts");

  if (!me) return <Skeleton className="h-64" />;
  // A contact of hers has been confirmed: the tick on her circle.
  const known = Boolean(me.email_verified_at || me.mobile_verified_at);

  return (
    <>
      <PageHeader
        title="My profile"
        description="Who you are signed in as, and where else you are signed in."
      />

      <div className="grid items-start gap-4 lg:grid-cols-3">
        {/* `min-w-0`: a grid item's automatic minimum is its content's width, so
            one unbreakable line - a session's user-agent string, truncated on
            one line - stretched this column to 811px on a 412px phone and
            panned the whole page. Only with a minimum of zero can `truncate`
            below actually truncate. */}
        <div className="min-w-0 lg:col-span-2">
          <Tabs value={tab} onValueChange={setTab} label="My profile" layout="underline">
            <TabList className="tabs-line">
              <Tab value="contacts" icon={Mail}>
                Contacts
              </Tab>
              <Tab value="sessions" icon={Monitor} count={sessions.data?.length}>
                Active sessions
              </Tab>
            </TabList>
            <TabPanel value="contacts">
              <ContactsCard me={me} />
            </TabPanel>
            <TabPanel value="sessions">
              <SessionsCard
                sessions={sessions.data}
                loading={sessions.isLoading}
                onChanged={() => sessions.refetch()}
                warning="End anything you do not recognise. A session you cannot account for is the earliest sign that somebody else has your sign-in code."
              />
            </TabPanel>
          </Tabs>
        </div>

        <Card className="chosen order-first min-w-0 lg:order-none">
          <div className="me-head picture-band">
            <Avatar name={me.full_name} className={cn("me-face", known && "is-known")} />
            {/* A phone's: who she is in words beside the circle, on a landscape, and
                in place of the rows for her mobile and email. */}
            <div className="me-words">
              <p className="me-name">{me.full_name}</p>
              {me.mobile && <p>{me.mobile}</p>}
              {me.email && <p>{softBreak(me.email)}</p>}
            </div>
            <Landscape />
            <h2 className="part-name justify-center">
              <UserRound aria-hidden="true" />
              Identity
            </h2>
          </div>
          <CardBody className="me-facts">
            <DescriptionList>
              <DescriptionItem term="Name">
                <RowIcon of={UserRound} />
                <NameEditor name={me.full_name} />
              </DescriptionItem>
              <DescriptionItem term="Mobile">
                <span className="me-told">{me.mobile ?? "—"}</span>
              </DescriptionItem>
              <DescriptionItem term="Email">
                <span className="me-told">
                  {softBreak(me.email) ?? (
                    <span className="text-text-muted">None given</span>
                  )}
                </span>
              </DescriptionItem>
              <DescriptionItem term="Role">
                <RowIcon of={IdCard} />
                <StatusBadge kind="role" value={me.role} dot={false} />
              </DescriptionItem>
              {me.account_role !== "data_subject" && (
                <DescriptionItem term="Account">
                  {/* The session acts as a data principal whatever the row says;
                      the row's role is shown so the person knows which account
                      this is, and decides nothing here. */}
                  <RowIcon of={Building2} />
                  {me.account_role === "breach_holder"
                    ? "The account you hold a breach ticket with, used here as a data principal."
                    : "Your staff account, used here as a data principal."}
                </DescriptionItem>
              )}
              <DescriptionItem term="Person type">
                <RowIcon of={UsersRound} />
                {/* Separate from role on purpose: a DPO is also an employee, and
                    a change of employment must not alter permissions. */}
                {me.person_type ? humanise(me.person_type) : "—"}
              </DescriptionItem>
              <DescriptionItem term="Status">
                <RowIcon of={CircleCheck} />
                <StatusBadge kind="user" value={me.status} />
              </DescriptionItem>
              {/* The input to s.9 (0078): her confirmation of being over 18,
                  in place of the date of birth asked until 2026-12-03. Until
                  a guardian route exists no consent is recorded from a child,
                  and the badge says so without suggesting a route that is not
                  there (S2-01). */}
              <DescriptionItem term="Over 18">
                <RowIcon of={CalendarCheck} />
                {me.is_minor ? (
                  <Badge tone="warning">Under 18 — we cannot record consent from you</Badge>
                ) : me.adult_confirmed_at ? (
                  <span>Confirmed on {formatDate(me.adult_confirmed_at)}</span>
                ) : (
                  // Absent rather than assumed: an unanswered question must not
                  // read as an answered one. The page above asks for it.
                  <span className="text-text-muted">Not yet confirmed.</span>
                )}
              </DescriptionItem>
              <DescriptionItem term="Session expires">
                <RowIcon of={Clock} />
                {formatDateTime(me.session_expires_at)}
              </DescriptionItem>
            </DescriptionList>
          </CardBody>
        </Card>
      </div>
    </>
  );
}

/** A phone's row has the icon of what it is before it. */
function RowIcon({ of: Icon }: { of: LucideIcon }) {
  return (
    <span aria-hidden="true" className="me-icon">
      <Icon />
    </span>
  );
}

/* ------------------------------------------------------------- contacts */

type Me = NonNullable<ReturnType<typeof useAuth>["me"]>;

/**
 * How she is reached, and how she signs in.
 *
 * A contact she adds works only once a code sent to it has come back - a typed
 * address is a claim, and a claim is not a way in. The second email is the row
 * that earns its place: a member of staff is also a data principal, and the
 * day they leave, the corporate mailbox goes with them while their consents do
 * not. A personal address confirmed now is how they reach those later.
 */
function ContactsCard({ me }: { me: Me }) {
  const staff = me.account_role !== "data_subject";
  const updateMe = useUpdateMe();
  const removeSecondary = useRemoveSecondaryEmail();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="size-4" aria-hidden="true" />
          Contacts
        </CardTitle>
      </CardHeader>
      <CardBody className="space-y-2.5">
        {me.email && (
          <ContactRow
            testId="contact-email"
            label="Email"
            value={me.email}
            verifiedAt={me.email_verified_at}
            hint={
              staff
                ? "Your staff address, managed by your organisation. If you may lose it one day, add a personal one below."
                : undefined
            }
            inputType="email"
          />
        )}
        <ContactRow
          testId="contact-mobile"
          label="Mobile"
          value={me.mobile}
          verifiedAt={me.mobile_verified_at}
          inputType="tel"
          placeholder="+91 ..."
          onSave={async (mobile) =>
            (await updateMe.mutateAsync({ mobile })).mobile_verified_at === null
          }
        />
        <ContactRow
          testId="contact-secondary_email"
          label={me.email ? "Second email" : "Email"}
          value={me.secondary_email}
          verifiedAt={me.secondary_email_verified_at}
          hint="A personal address that stays yours. Once confirmed it can sign you in, even if the first no longer can."
          inputType="email"
          placeholder="you@example.org"
          onSave={async (secondary_email) =>
            (await updateMe.mutateAsync({ secondary_email }))
              .secondary_email_verified_at === null
          }
          onRemove={() => removeSecondary.mutateAsync()}
        />
      </CardBody>
    </Card>
  );
}

function ContactRow({
  testId,
  label,
  value,
  verifiedAt,
  hint,
  inputType,
  placeholder,
  onSave,
  onRemove,
}: {
  testId: string;
  label: string;
  value: string | null;
  verifiedAt: string | null;
  hint?: string;
  inputType: "email" | "tel";
  placeholder?: string;
  /** Absent means the contact is not hers to change from here. Resolves to
   *  whether a code was sent to it, which decides what the row says next. */
  onSave?: (value: string) => Promise<boolean>;
  onRemove?: () => Promise<unknown>;
}) {
  const toast = useToast();
  const requestCode = useRequestContactCode();
  const verify = useVerifyContact();
  const [mode, setMode] = React.useState<"view" | "edit" | "code">("view");
  const [draft, setDraft] = React.useState("");
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const fail = (err: unknown, fallback: string) =>
    setError(err instanceof ApiError ? err.userMessage() : fallback);

  async function save() {
    if (!onSave) return;
    setBusy(true);
    setError(null);
    try {
      // Whether a code went out is the server's answer, read off the saved
      // row. This used to be assumed, and the assumption was wrong in the one
      // case that mattered: re-saving a number already on the account, which
      // sent nothing while the screen said it had and offered a code box.
      const sent = await onSave(draft.trim());
      setCode("");
      setMode(sent ? "code" : "view");
      toast.success(
        "Saved",
        sent
          ? `We have sent a code to ${draft.trim()}.`
          : "That contact is already confirmed, so no code was needed.",
      );
    } catch (err) {
      fail(err, "Could not save that contact.");
    } finally {
      setBusy(false);
    }
  }

  async function sendCode() {
    if (!value) return;
    setError(null);
    try {
      await requestCode.mutateAsync(value);
      setCode("");
      setMode("code");
    } catch (err) {
      fail(err, "Could not send a code.");
    }
  }

  async function confirm() {
    if (!value) return;
    setError(null);
    try {
      await verify.mutateAsync({ contact: value, code });
      setMode("view");
      toast.success("Confirmed", `${value} can now sign you in.`);
    } catch (err) {
      fail(err, "That code was not accepted.");
    }
  }

  async function remove() {
    if (!onRemove) return;
    setBusy(true);
    setError(null);
    try {
      await onRemove();
      toast.success("Removed");
    } catch (err) {
      fail(err, "Could not remove that contact.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-testid={testId} className="space-y-3 rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <span aria-hidden="true" className="fact-disc">
          {inputType === "tel" ? <Phone /> : <Mail />}
        </span>
        <div className="min-w-0 flex-1 basis-40">
          <p className="text-xs font-medium text-text-muted">{label}</p>
          {/* A long address wraps inside its box rather than running under the
              buttons, where on a phone it caught the tap meant for them. */}
          <p className="text-sm font-semibold wrap-anywhere">
            {softBreak(value) ?? (
              <span className="font-normal text-text-muted">None given</span>
            )}
          </p>
          {hint && <p className="mt-0.5 max-w-prose text-xs text-text-subtle">{hint}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {value &&
            (verifiedAt ? (
              <Badge tone="success" dot>
                Confirmed
              </Badge>
            ) : (
              <Badge tone="warning" dot>
                Not confirmed
              </Badge>
            ))}
          {value && !verifiedAt && mode === "view" && (
            <Button
              size="sm"
              variant="secondary"
              onClick={sendCode}
              loading={requestCode.isPending}
            >
              Send a code
            </Button>
          )}
          {onSave && mode === "view" && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setDraft(value ?? "");
                setError(null);
                setMode("edit");
              }}
            >
              {value ? "Change" : "Add"}
            </Button>
          )}
          {onRemove && value && mode === "view" && (
            <Button size="sm" variant="ghost" onClick={remove} loading={busy}>
              Remove
            </Button>
          )}
        </div>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      {/* Field above, buttons in a row below. Side by side on a phone put the
          field's hint under the buttons and swallowed the tap. `method="post"`:
          before React attaches its handler the browser would submit natively,
          and HTML's default is GET, which puts the contact in the URL. */}
      {mode === "edit" && (
        <form
          method="post"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="form-box form-stack"
          noValidate
        >
          <Field label={label} required>
            {(p) => (
              <Input
                {...p}
                type={inputType}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={placeholder}
                autoComplete={inputType === "tel" ? "tel" : "email"}
                autoFocus
              />
            )}
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={() => setMode("view")}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={busy}
              disabled={!draft.trim()}
            >
              Save and send a code
            </Button>
          </DialogFooter>
        </form>
      )}

      {mode === "code" && value && (
        <form
          method="post"
          onSubmit={(e) => {
            e.preventDefault();
            void confirm();
          }}
          className="form-box form-stack"
          noValidate
        >
          <Field
            label="Six-digit code"
            hint="Sent to the contact above. It expires in ten minutes."
            required
          >
            {(p) => (
              <Input
                {...p}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                className="font-mono tracking-[0.3em]"
                autoFocus
              />
            )}
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={() => setMode("view")}>
              Later
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={verify.isPending}
              disabled={code.length !== 6}
            >
              Confirm
            </Button>
          </DialogFooter>
        </form>
      )}
    </div>
  );
}
