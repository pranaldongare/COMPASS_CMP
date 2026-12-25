/**
 * What stands at a site, who that makes accountable, and the control that
 * changes it.
 *
 * The control picks a **data source**, not a person, and that is the whole
 * design. A source carries its own owner, so choosing CIT is choosing whoever
 * runs CIT — one answer to "who is accountable for CIT", recorded once, rather
 * than one per project that used it. When those were separate fields the same
 * rig could be recorded under three different owners on three projects and
 * nothing noticed.
 *
 * It is worth its own component rather than a dropdown inline because the
 * consequence is not obvious from the control. Attaching a source to the
 * *primary* site moves the whole project into somebody else's list — including
 * out of the list of the person doing it, if they own the source coming off.
 * So the component says so before the change and confirms what happened after.
 * A dropdown that silently rehomes a project is a dropdown people learn to
 * distrust.
 */
"use client";

import { ArrowRightLeft, type LucideIcon, Star, UserRoundCog } from "lucide-react";
import * as React from "react";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Alert, Button, Field, Select } from "@/components/ui/primitives";
import { useAssignSiteSource } from "@/features/projects/mutations";
import { useProjectProcessors } from "@/features/projects/queries";
import { useAllSources } from "@/features/registry";
import { formatDate } from "@/lib/format";
import { useToast } from "@/providers";
import type { SiteWithOwner, Uuid } from "@/types";

/** Who is accountable at a site, and the two things about them that a name does not
 *  say: that they were named for this site alone, and that the project follows this
 *  site. Each is a mark with its words under the pointer and read out. */
export function SiteRunner({
  site,
  several,
}: {
  site: SiteWithOwner;
  /** The project has other sites, so it is worth saying which one it follows. */
  several: boolean;
}) {
  if (!site.dco_name) return <>Nobody yet</>;
  const instead = [
    site.source_owner_name
      ? `Runs this site instead of ${site.source_owner_name}, who owns the data source`
      : "Assigned for this site directly",
    site.override_by_name && `set by ${site.override_by_name}`,
    site.override_at && formatDate(site.override_at),
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <>
      {site.dco_name}
      {site.owner_overridden && <Mark icon={UserRoundCog} says={instead} />}
      {several && site.is_primary && (
        <Mark icon={Star} says="The project follows this site's owner" />
      )}
    </>
  );
}

function Mark({ icon: Icon, says }: { icon: LucideIcon; says: string }) {
  return (
    <span className="rb-mark" title={says}>
      <Icon aria-hidden="true" />
      <span className="sr-only">({says})</span>
    </span>
  );
}

/**
 * The attachment dialog.
 *
 * Restricted at the API to the DPO, an administrator, a DCO Admin and the R&D
 * owner. The button that opens it is gated the same way — not as a security
 * measure, which it could not be, but so nobody is offered a control that would
 * 403.
 */
export function AssignSiteOwnerDialog({
  site,
  projectUuid,
  onClose,
}: {
  site: SiteWithOwner | null;
  projectUuid: Uuid;
  onClose: () => void;
}) {
  if (!site) return null;
  // Keyed on the site, so opening a different one remounts the body and its
  // selection starts from that site's source. An effect syncing state to the
  // prop would do the same thing one render later, and cascade.
  return (
    <AssignSiteOwnerBody
      key={site.site_uuid}
      site={site}
      projectUuid={projectUuid}
      onClose={onClose}
    />
  );
}

function AssignSiteOwnerBody({
  site,
  projectUuid,
  onClose,
}: {
  site: SiteWithOwner;
  projectUuid: Uuid;
  onClose: () => void;
}) {
  const toast = useToast();
  const processors = useProjectProcessors(projectUuid);
  const sources = useAllSources({ status: "active" });
  const assign = useAssignSiteSource();
  const [selected, setSelected] = React.useState<string>(site.source_uuid ?? "");

  // Only sources under a processor this project named. Anything else would mean
  // collecting through an organisation the DPO did not approve, and the server
  // refuses it — so offering it would produce an error where an absence is
  // clearer.
  const named = new Set((processors.data ?? []).map((p) => p.processor_uuid));
  const eligible = (sources.data ?? []).filter(
    (s) => s.processor_uuid && named.has(s.processor_uuid),
  );

  const changing = selected !== (site.source_uuid ?? "");
  const chosen = eligible.find((s) => s.source_uuid === selected);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      const result = await assign.mutateAsync({
        siteUuid: site.site_uuid,
        sourceUuid: selected || null,
      });
      // The server says whether the project actually moved. Repeating its
      // answer rather than inferring one means the toast cannot be wrong about
      // a rule the toast does not implement.
      toast[result.project_moved ? "warning" : "success"](
        result.project_moved ? "Project reassigned" : "Source attached",
        result.message,
      );
      onClose();
    } catch {
      toast.error("Could not attach this source", "Nothing has been changed.");
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={`What collects at ${site.site_label}?`}>
        <form method="post" onSubmit={submit} className="space-y-4" noValidate>
          <Field
            label="Data source"
            hint="Whoever owns the source becomes accountable for this site. Leave unattached if nothing has been decided yet."
          >
            {(props) => (
              <Select
                {...props}
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                <option value="">Nothing — leave unattached</option>
                {eligible.map((source) => (
                  <option key={source.source_uuid} value={source.source_uuid}>
                    {source.name} ({source.source_code})
                    {source.owner_name ? ` · ${source.owner_name}` : " · unowned"}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          {!processors.isLoading && !eligible.length && (
            <Alert tone="info">
              None of this project&rsquo;s processors have a data source registered yet. A
              collection owner registers one - the DCO Admin for a third party&rsquo;s, the
              R&amp;D Collection Owner for collection the team runs itself - and it appears
              here once they have.
            </Alert>
          )}

          {/* An unowned source is attachable and is not an error — a rig can be
              registered before anyone has taken it on. But it will not route the
              project, and somebody expecting it to should find that out here
              rather than by watching a queue stay empty. */}
          {chosen && !chosen.owner_name && (
            <Alert tone="warning" title="Nobody owns this source yet">
              You can attach it, but the project will stay unassigned until somebody is made
              accountable for {chosen.source_code}.
            </Alert>
          )}

          {/* Said before the change, not after. The whole project moving is a
              larger consequence than the control suggests, and somebody who
              finds out afterwards has already lost the project from their list. */}
          {changing && site.is_primary && (
            <Alert tone="warning" title="This will move the project">
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <ArrowRightLeft className="size-3.5 shrink-0" aria-hidden="true" />
                {site.site_label} is the site this project follows, so the project moves to{" "}
                <strong>{chosen?.owner_name ?? "nobody"}</strong>
                {chosen?.owner_name ? " and leaves its current owner's list." : "."}
              </span>
            </Alert>
          )}

          {changing && !site.is_primary && (
            <Alert tone="info">The project stays with its current owner.</Alert>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={assign.isPending}
              disabled={!changing}
            >
              {selected ? "Attach" : "Detach"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
