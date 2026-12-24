/**
 * The one thing a role starts from scratch, at the top of its dashboard
 * (2026-10-06).
 *
 * The DPO logs an incident: the organisation's board is owed word within
 * thirty minutes of its being first noticed, so the button must not be a
 * menu and a page away. So does the Legal PoC, on the Legal office's
 * register (0055); an HR PoC starts an activity (ADR 0033). An R&D user registers a project, an administrator
 * provisions an account - each the start of that role's work, needing no
 * record to hang off. Collection owners and the DCO Admin get none: what they
 * begin - a link, a site, a source - belongs to a project or a site, which
 * their queues below already lead to.
 *
 * The same forms, and the same rule for who sees them, as the pages they
 * come from; the server refuses anyone else regardless.
 */
"use client";

import {
  Database,
  FolderPlus,
  Link2,
  type LucideIcon,
  ShieldAlert,
  Sparkles,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/primitives";
import { ShortLabel } from "@/components/ui/short-label";
import { RecordBreachForm } from "@/features/breach/components/record-breach";
import { ActivityWizard } from "@/features/hr-activities/components/activity-wizard";
import { NewTemplateButton } from "@/features/notice-templates/components/templates-panel";
import { ProjectForm } from "@/features/projects/components";
import { UserForm } from "@/features/users/components/forms";
import type { Me } from "@/types";

type Action = "incident" | "project" | "account" | "link" | "source" | "activity";

function actionFor(me: Me | null | undefined): Action | null {
  if (!me) return null;
  // The breach register is the DPO's write alone; read off the grants the
  // server sent, as the Breaches page is.
  if (me.writes.includes("breach")) return "incident";
  if (me.role === "rnd_user") return "project";
  if (me.role === "hr_user" && me.nav.includes("hr-activities")) return "activity";
  if (me.role === "admin") return "account";
  // The collection roles' starts (2026-10-10, the role-dashboard design): a
  // DCO Admin registers a source; a DCO or RCO issues a consent link from the
  // links register, where a link is minted for a chosen site.
  if (me.role === "dco_admin" && me.nav.includes("sources")) return "source";
  if ((me.role === "dco" || me.role === "rco") && me.nav.includes("links")) return "link";
  return null;
}

export function QuickAction({ me }: { me: Me | null | undefined }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const action = actionFor(me);
  if (!action) return null;

  const copy: { label: string; short?: string; icon: LucideIcon } = {
    incident: { label: "Log an incident", short: "Log incident", icon: ShieldAlert },
    project: { label: "New project", icon: FolderPlus },
    account: { label: "New account", icon: UserPlus },
    link: { label: "New consent link", short: "New link", icon: Link2 },
    source: { label: "New source", icon: Database },
    activity: { label: "New activity", icon: Sparkles },
  }[action];
  const Icon = copy.icon;

  // These two start on their own register, which holds the form.
  if (action === "link" || action === "source") {
    return (
      <Button variant="primary" asChild>
        <Link href={action === "link" ? "/links" : "/sources?new=1"}>
          <Icon className="size-4" />
          <ShortLabel short={copy.short ?? copy.label}>{copy.label}</ShortLabel>
        </Link>
      </Button>
    );
  }

  return (
    <>
      {/* The DPO's second start (2026-10-07): a notice written before the
          project that will use it exists. Secondary, and before the main
          button, which closes the row at the right (2026-10-11, the design). */}
      {me?.role === "dpo" && <NewTemplateButton variant="secondary" size="md" />}
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Icon className="size-4" />
        <ShortLabel short={copy.short ?? copy.label}>{copy.label}</ShortLabel>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        {action === "incident" && (
          <DialogContent
            title="Log an incident"
            description="As it was noticed. Every time is entered, not filled in: the clocks run from what you type."
            size="lg"
          >
            {/* Lands on the incident itself once logged. */}
            <RecordBreachForm onDone={() => setOpen(false)} />
          </DialogContent>
        )}
        {action === "project" && (
          <DialogContent
            title="Register a project"
            description="Add the project details and select the teams involved. You can set up collection sites next."
          >
            <ProjectForm
              onDone={(created) => {
                setOpen(false);
                if (created) router.push(`/projects/${created.project_uuid}`);
              }}
            />
          </DialogContent>
        )}
        {action === "activity" && (
          <DialogContent
            title="New activity"
            description="From a template version Legal approved. It is live, with its link, the moment you create it."
            size="lg"
          >
            {open && <ActivityWizard onDone={() => setOpen(false)} />}
          </DialogContent>
        )}
        {action === "account" && (
          <DialogContent
            title="Provision an account"
            description="No password is set here - an email invites them to set their own."
            size="lg"
          >
            <UserForm onDone={() => setOpen(false)} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
