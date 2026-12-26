/**
 * What each dashboard figure is called, where it links, and how it reads.
 *
 * Data rather than code, and in its own file, because these tables are
 * the whole vocabulary of the screen — a count the API adds appears as a tile
 * the moment it is named here, and one that is not named still appears, with a
 * humanised key. Nothing breaks; it just reads less well until somebody writes
 * the label.
 */

/** Counts worth surfacing, and what they mean. Anything not listed is rendered
 *  with a humanised key - a new backend count appears rather than disappearing. */
export const COUNT_LABELS: Record<string, string> = {
  in_draft: "In draft",
  pending_approval: "Pending approval",
  approved: "Approved",
  closed: "Closed",
  total: "Total projects",
  draft_notices: "Draft notices",
  draft_purposes: "Draft purposes",
  total_consents: "Consent records",
  withdrawals: "Withdrawals",
  consents_full: "Agreed to all purposes",
  consents_partial: "Agreed to some",
  consents_declined: "Declined",
  consents_withdrawn: "Withdrawn",
  unapproved_languages: "Unapproved translations",
  access_denials_7d: "Access denials (7d)",
  staff_invites_pending: "Staff invitations pending",
  grievances_to_escalate: "Grievances to escalate",
  approved_projects: "Approved projects",
  pending_processors: "Collectors awaiting your decision",
  projects: "Third-party projects",
  sites_awaiting_source: "Sites awaiting a data source",
  sources_without_owner: "Sources without an owner",
  active_links: "Active links",
  consents: "Consents",
  exports: "Exports",
  flagged_assets: "Assets with unmapped subjects",
  times_shared: "Times shared",
  active: "Active consents",
  withdrawn: "Withdrawn",
  declined: "Declined",
  requests_open: "Open rights requests",
  requests_overdue: "Requests overdue",
  requests_due_7d: "Requests due in 7 days",
  requests_unverified: "Requests to verify",
  grievances_about_dpo: "Grievances about the DPO",
  requests_closed: "Closed requests",
  tickets_for_me: "Tickets addressed to you",
  // The Legal office and the HR PoC (increment 8).
  requests_in_intake: "Requests in the shared intake",
  open_breaches: "Open breaches",
  activities_live: "Live activities",
  activities_closed: "Closed activities",
  versions_in_draft: "Template versions in draft",
  links_expiring_7d: "Activity links ending within 7 days",
  withdrawals_7d: "Withdrawals (7d)",
  breach_duties_outstanding: "Breach duties to do",
  breach_duties_late: "Breach duties late",
  incident_reports_waiting: "Reported incidents",
  breach_tickets_returned: "Breach tickets returned",
  breach_tickets_overdue: "Breach tickets overdue",
};

/**
 * Where the rows behind each figure live.
 *
 * A dashboard number that cannot be clicked is a dead end: the reader's next
 * question is always "which ones", and making them find the list by hand is the
 * difference between a dashboard and a poster.
 *
 */
export const COUNT_LINKS: Record<string, string> = {
  total: "/projects",
  in_draft: "/projects?status=in_draft",
  pending_approval: "/projects?status=pending_approval",
  approved: "/projects?status=approved",
  closed: "/projects?status=closed",
  approved_projects: "/projects?status=approved",
  projects: "/projects",
  sites_awaiting_source: "/sites",
  // Straight to the queue rather than the whole registry: the count is the
  // number of rows behind this filter, so the link should land on them.
  sources_without_owner: "/sources?unowned=1",

  draft_notices: "/notices?status=draft",
  unapproved_languages: "/notices?languages=unapproved",
  draft_purposes: "/purposes?status=draft",

  total_consents: "/consents",
  consents: "/consents",
  withdrawals: "/consents?status=withdrawn",
  active_links: "/links?status=active",

  exports: "/exports",
  flagged_assets: "/collections",
  access_denials_7d: "/audit?event_type=auth.access_denied",

  requests_open: "/requests",
  requests_overdue: "/requests?overdue=1",
  requests_due_7d: "/requests?due_soon=1",
  requests_unverified: "/requests?status=received",
  grievances_about_dpo: "/requests?type=grievance",
  tickets_for_me: "/tickets",
  requests_in_intake: "/requests?intake=1",
  open_breaches: "/breaches",
  activities_live: "/hr-activities",
  activities_closed: "/hr-activities",
  versions_in_draft: "/notices/templates",
  links_expiring_7d: "/hr-activities",
  withdrawals_7d: "/consents?status=withdrawn",
  breach_duties_outstanding: "/breaches",
  breach_duties_late: "/breaches",
  incident_reports_waiting: "/breaches",
  breach_tickets_returned: "/breaches",
  breach_tickets_overdue: "/breaches",
  suspended_registry_rows: "/sources?status=suspended",
  staff_invites_pending: "/users?status=pending",
  grievances_to_escalate: "/requests?type=grievance",
};

/** The project state machine, in the order it is walked.
 *
 *  Four steps, not five. `under_process` sat between the first two and belonged
 *  to the DPO, which put a second person's step in the middle of one person's
 *  work; assembly is one state now. The value still exists for history rows and
 *  is deliberately absent here — a progress bar with a step nothing can reach
 *  shows every project as permanently stalled at it. */
export const LIFECYCLE = ["in_draft", "pending_approval", "approved", "closed"] as const;
