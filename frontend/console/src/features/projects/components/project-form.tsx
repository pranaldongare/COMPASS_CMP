/**
 * Creating and editing a project.
 *
 * The processor selection is the field worth knowing about, and it replaced a
 * DCO nomination. Who *collects* is the first decision and it is knowable on
 * day one; who is *accountable* follows from the data sources chosen under that
 * processor, and those do not exist yet. Asking an R&D User to name a DCO here
 * was asking them to answer on behalf of a decision nobody had taken — and the
 * answer then had to survive until somebody noticed it was wrong.
 *
 * It is a multi-select because a study running at a partner campus and in-house
 * at the same time is ordinary rather than exceptional, and because the mix is
 * what decides the routing: any third party puts the project in a DCO Admin's
 * queue, and an in-house one sends it back to the author to name an RCO.
 */
"use client";

import { Building2, Home } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { FormError, useApiForm } from "@/components/forms";
import { FormGrid, FormSection, FormSections, PickList } from "@/components/forms/layout";
import { DialogFooter } from "@/components/ui/dialog";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";
import { useCreateProject, useUpdateProject } from "@/features/projects";
import { projectSchema, registerProjectSchema } from "@/features/projects/schemas";
import { useAllProcessors } from "@/features/registry";
import { useToast } from "@/providers";
import type { Project } from "@/types";
import { RichField } from "@/components/rich-editor/rich-field";

export function ProjectForm({
  project,
  onDone,
}: {
  project?: Project;
  /** Handed the project when one was registered, so the caller can open it. */
  onDone: (created?: Project) => void;
}) {
  const toast = useToast();
  const create = useCreateProject();
  const update = useUpdateProject(project?.project_uuid ?? "");

  // Active only. A suspended processor is one the organisation has stopped
  // collecting through, so offering it would let somebody schedule collection
  // that must not happen — and the server refuses it anyway, which would show
  // up as an error on submit rather than an option that was never there.
  // Every active processor, not the first page of them: this is a list of
  // checkboxes, and a processor on page two is one nobody can pick.
  const { data: processors } = useAllProcessors({ status: "active" });

  // Judged by what this form actually asks for: registering names who will
  // collect, editing does not show that field at all.
  const form = useApiForm(project ? projectSchema : registerProjectSchema, {
    project_name: project?.project_name ?? "",
    description: project?.description ?? "",
    processor_uuids: [] as string[],
    internal_project_name: project?.internal_project_name ?? "",
    requesting_team: project?.requesting_team ?? "",
  });

  const chosen = form.watch("processor_uuids") ?? [];
  const busy = create.isPending || update.isPending;

  const onSubmit = form.submit(async (values) => {
    const payload = {
      ...values,
      internal_project_name: values.internal_project_name || null,
      requesting_team: values.requesting_team || null,
    };
    if (project) {
      // Editing is permitted only while the project is in draft.
      await update.mutateAsync({
        project_name: payload.project_name,
        description: payload.description,
        internal_project_name: payload.internal_project_name,
        requesting_team: payload.requesting_team,
      });
      toast.success("Project updated");
      onDone();
      return;
    }

    const created = await create.mutateAsync(payload);
    toast.success(
      "Project registered",
      "It starts in draft. Attach a notice and an approval, then send it to the DPO.",
    );
    // Handed back so the caller can open it. Closing the dialog onto the list
    // and leaving somebody to find the row they just made is a step nobody
    // needs, and the toast tells them to do something on a page they are not on.
    onDone(created);
  });

  const details = (
    <>
      <Field
        label="Project name"
        hint="What a data subject would recognise it as."
        error={form.formState.errors.project_name?.message}
        required
        wide
      >
        {(p) => (
          <Input
            {...p}
            {...form.register("project_name")}
            placeholder="Gait Identification Study 2026"
          />
        )}
      </Field>

      <Field
        label="Description"
        error={form.formState.errors.description?.message}
        required
        wide
      >
        {(p) => (
          <RichField
            {...p}
            control={form.control}
            name="description"
            label="Description"
            rows={4}
            placeholder="Collection of gait video and facial images for model training."
          />
        )}
      </Field>

      <Field label="Internal name" hint="Optional. Not shown to data subjects.">
        {(p) => (
          <Input
            {...p}
            {...form.register("internal_project_name")}
            placeholder="GAIT-2026"
          />
        )}
      </Field>

      <Field label="Requesting team" hint="Optional.">
        {(p) => (
          <Input
            {...p}
            {...form.register("requesting_team")}
            placeholder="Computer Vision"
          />
        )}
      </Field>
    </>
  );

  return (
    <form method="post" onSubmit={onSubmit} noValidate>
      <FormError message={form.formError} />

      {project ? (
        <FormGrid>{details}</FormGrid>
      ) : (
        <FormSections>
          <FormSection title="The project">{details}</FormSection>

          <FormSection title="Who will collect" columns={1}>
            {!processors?.length ? (
              <Alert tone="info">
                No active processors are registered yet, and a project cannot be registered
                without one. Ask the Privacy Office to register them. You can see the
                register at{" "}
                <Link
                  href="/processors"
                  className="font-medium underline underline-offset-2"
                >
                  Processors
                </Link>
                .
              </Alert>
            ) : (
              <PickList
                label="Processors"
                hint="Choose one or more: a partner site, in-house, or both."
                error={form.formState.errors.processor_uuids?.message}
                required
                find="Find a processor"
                items={processors.map((pr) => ({
                  value: pr.processor_uuid,
                  label: pr.legal_name,
                  icon: pr.is_in_house ? Home : Building2,
                  note: pr.is_in_house ? "In-house" : "Third party",
                }))}
                value={chosen}
                onChange={(next) =>
                  form.setValue("processor_uuids", next, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              />
            )}
          </FormSection>
        </FormSections>
      )}

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={() => onDone()}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={busy}>
          {project ? "Save changes" : "Register project"}
        </Button>
      </DialogFooter>
    </form>
  );
}
