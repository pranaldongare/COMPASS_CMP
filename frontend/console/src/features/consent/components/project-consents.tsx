/**
 * A project's consents, on the project's own page (2026-10-09).
 *
 * The project showed how many consents it holds and nothing more: to see them
 * meant going to Consents and filtering. Here they are - the current decision
 * of each person, at which site, how much was agreed and when - filtered by
 * site and status, each opening its record.
 */
"use client";

import { FileCheck } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { When } from "@/components/data-display/cell-parts";
import { Pager, useLocalStack } from "@/components/data-display/pager";
import { FilterBar, FilterSelect } from "@/components/data-display/resource-list";
import { Th } from "@/components/data-display/column-head";
import { Nothing, Section, SectionLink } from "@/components/layout/record-body";
import { Alert, Skeleton, Table, Td, Tr } from "@/components/ui/primitives";
import { softBreak } from "@/components/ui/soft-break";
import { StatusBadge } from "@/components/ui/status";
import { useConsents } from "@/features/consent/queries";
import type { Uuid } from "@/types";

const STATUS_OPTIONS = [
  { value: "consented", label: "Full - every purpose" },
  { value: "partial", label: "Partial - some purposes" },
  { value: "declined", label: "Declined - no purpose" },
  { value: "withdrawn", label: "Withdrawn" },
];

/**
 * The status filter is the page's, so a figure on the overview can open the
 * card already narrowed to what it counted.
 */
export function ProjectConsents({
  projectUuid,
  sites,
  status,
  onStatus,
}: {
  projectUuid: Uuid;
  sites: { site_uuid: Uuid; site_label: string }[];
  status: string;
  onStatus: (status: string) => void;
}) {
  const [site, setSite] = React.useState("");
  const stack = useLocalStack(`${status}|${site}`);
  const query = useConsents(projectUuid, {
    status: status || undefined,
    site: site || undefined,
    cursor: stack.cursor,
    limit: stack.limit,
  });
  const rows = query.data?.items ?? [];

  return (
    <Section
      id="consents"
      icon={FileCheck}
      title="Consents"
      open
      actions={
        <SectionLink href={`/consents?project=${projectUuid}`}>
          Open in Consents
        </SectionLink>
      }
    >
      <FilterBar>
        <FilterSelect
          label="Site"
          value={site}
          onChange={setSite}
          options={sites.map((s) => ({ value: s.site_uuid, label: s.site_label }))}
          allLabel="All sites"
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={onStatus}
          options={STATUS_OPTIONS}
          allLabel="All statuses"
        />
      </FilterBar>

      {query.error ? (
        <Alert tone="danger">{query.error.userMessage()}</Alert>
      ) : query.isLoading ? (
        <Skeleton className="h-32" />
      ) : rows.length === 0 ? (
        <Nothing icon={FileCheck}>
          {status || site ? "No consent matches these filters" : "No consent yet"}
        </Nothing>
      ) : (
        <>
          <Table>
            <caption className="sr-only">This project&apos;s consents</caption>
            <thead>
              <tr>
                <Th>Consent ID</Th>
                <Th>Data subject</Th>
                <Th>Person ID</Th>
                <Th>Site</Th>
                <Th>Status</Th>
                <Th>Purposes</Th>
                <Th>Given</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <Tr key={c.consent_uuid}>
                  <Td className="tabular whitespace-nowrap text-text-muted">
                    {c.consent_no}
                  </Td>
                  <Td>
                    <Link
                      href={`/consents/${c.consent_uuid}`}
                      className="font-medium text-text hover:text-accent-text hover:underline"
                    >
                      {c.subject_name}
                    </Link>
                    <p className="mt-0.5 text-xs text-text-subtle">
                      {softBreak(c.subject_email ?? c.subject_mobile)}
                    </p>
                  </Td>
                  <Td className="tabular whitespace-nowrap text-text-muted">
                    {c.person_no}
                  </Td>
                  <Td className="text-text-muted">{c.site_label}</Td>
                  <Td>
                    <StatusBadge kind="consent" value={c.consent_status} />
                  </Td>
                  <Td className="tabular text-text-muted">
                    {c.granted_count} of {c.granted_count + c.refused_count}
                  </Td>
                  <Td className="whitespace-nowrap text-text-muted">
                    <When at={c.affirmative_action_at} />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <Pager
            stack={stack}
            shown={rows.length}
            total={query.data?.total ?? null}
            hasNext={Boolean(query.data?.next_cursor)}
            onNext={() => stack.next(query.data?.next_cursor ?? null)}
          />
        </>
      )}
    </Section>
  );
}
