/**
 * Rights requests: the DPO's register, thin.
 *
 * The register is gated on the `rights_request` resource. The public form,
 * the nominee's entry points and the data principal's own calls live on her
 * portal, a separate deployment. Nothing here decides anything - the clock,
 * the gates and the early exits are the server's, and these functions carry
 * the answer back.
 */

import { BACKGROUND, apiDelete, apiDownload, apiGet, apiHref, apiPost, apiPut, queryString } from "@/lib/api";
import type { ListFilters } from "@/lib/query";
import type {
  AuditEntry,
  GrievanceDecisionResult,
  LegalHold,
  Page,
  RightsHolder,
  RightsRequest,
  RightsRequestDetail,
  RightsRequestRow,
  RightsPublicReports,
  RightsRequestType,
  RightsScopeDecision,
  RightsScopeItem,
  RightsTransitionOption,
  Uuid,
  MyTicket,
  HolderThread,
  TicketDetail,
  ReturnOutcome,
} from "@/types";

/* ==========================================================================
   The DPO's register - /requests
   ========================================================================== */

export interface RequestFilters extends ListFilters {
  overdue?: boolean;
  /** Only requests a team has written on and the office has not read. */
  unread?: boolean;
  /** Open and due within seven days - the window the dashboard counts. */
  due_soon?: boolean;
  /** Open and in the shared intake, claimed by no office yet (0055). */
  intake?: boolean;
  /** Received (or, with `date: "closed"`, closed) on or after; ISO. */
  from?: string;
  to?: string;
  date?: "received" | "closed";
}

export function listRequests(filters: RequestFilters = {}): Promise<Page<RightsRequestRow>> {
  return apiGet<Page<RightsRequestRow>>(`/requests${queryString(filters)}`);
}

export function getRequest(uuid: Uuid): Promise<RightsRequestDetail> {
  return apiGet<RightsRequestDetail>(`/requests/${uuid}`);
}

export function getRequestTransitions(
  uuid: Uuid,
): Promise<{ current: string; available: RightsTransitionOption[] }> {
  return apiGet(`/requests/${uuid}/transitions`);
}

/** The number on the office's bell: open tickets a team has written on and nobody has read. */
/** A standing count, polled: never activity. */
export function requestsAttention(): Promise<{ threads_unread: number }> {
  return apiGet<{ threads_unread: number }>("/requests/attention", BACKGROUND);
}

export function getRequestTrail(uuid: Uuid): Promise<AuditEntry[]> {
  return apiGet<AuditEntry[]>(`/requests/${uuid}/trail`);
}

/** The trail of the request this one is about, reached through this one:
 * whoever may decide a grievance may read how the original was handled. */
export function getLinkedTrail(uuid: Uuid): Promise<AuditEntry[]> {
  return apiGet<AuditEntry[]>(`/requests/${uuid}/linked/trail`);
}

export interface LogRequestInput {
  request_type: RightsRequestType;
  contact: string;
  name?: string | null;
  request_text: string;
  subject_uuid?: Uuid | null;
  about_dpo?: boolean;
}

/** A request that arrived by email. Same record as the other channels. */
export function logRequest(body: LogRequestInput): Promise<RightsRequest> {
  return apiPost<RightsRequest>("/requests", body);
}

const action = (uuid: Uuid, name: string) => `/requests/${uuid}/${name}`;

export const acknowledge = (uuid: Uuid) => apiPost<RightsRequest>(action(uuid, "acknowledge"), {});
export const sendVerificationCode = (uuid: Uuid) =>
  apiPost<RightsRequest>(action(uuid, "verification/code"), {});
export const confirmVerificationCode = (uuid: Uuid, code: string) =>
  apiPost<RightsRequest>(action(uuid, "verification/confirm"), { code });
export const verifyManually = (uuid: Uuid, note: string) =>
  apiPost<RightsRequest>(action(uuid, "verification/manual"), { note });
export const failVerification = (uuid: Uuid, note?: string | null) =>
  apiPost<RightsRequest>(action(uuid, "verification/fail"), { note: note ?? null });
export const classify = (uuid: Uuid, body: { request_type: RightsRequestType; note?: string | null }) =>
  apiPost<RightsRequest>(action(uuid, "classify"), body);
/** A form, as a response is: the reason, and any documents that go with it
 *  (2026-11-12). */
export function refuse(uuid: Uuid, body: { reason: string; files?: File[] }): Promise<RightsRequest> {
  const form = new FormData();
  form.set("reason", body.reason);
  for (const f of body.files ?? []) form.append("files", f);
  return apiPost<RightsRequest>(action(uuid, "refuse"), form);
}
export const treatAsWithdrawal = (uuid: Uuid, note?: string | null) =>
  apiPost<RightsRequest>(action(uuid, "withdrawal"), { note: note ?? null });
export const confirmIntent = (uuid: Uuid) => apiPost<RightsRequest>(action(uuid, "intent"), {});
export const recordEvent = (uuid: Uuid, body: { evidenced: boolean; note?: string | null }) =>
  apiPost<RightsRequest>(action(uuid, "event"), body);
export const escalate = (uuid: Uuid) => apiPost<RightsRequest>(action(uuid, "escalate"), {});
export const assignReviewer = (uuid: Uuid, reviewer_uuid: Uuid) =>
  apiPost<RightsRequest>(action(uuid, "reviewer"), { reviewer_uuid });
/** Out of the shared intake into my office's queue (0055). */
export const claimRequest = (uuid: Uuid) => apiPost<RightsRequest>(action(uuid, "claim"), {});
/** To the other office, with the reason. What comes back is all this office
 *  still sees of it. */
export const transferRequest = (uuid: Uuid, body: { office: "rnd" | "hr"; reason: string }) =>
  apiPost<{ request_uuid: Uuid; reference: string; office: string }>(action(uuid, "transfer"), body);
export const transitionRequest = (uuid: Uuid, body: { to: string; reason?: string | null }) =>
  apiPost<RightsRequest>(action(uuid, "transition"), body);

export const deriveHolders = (uuid: Uuid) =>
  apiPost<RightsHolder[]>(action(uuid, "holders/derive"), {});
export interface HolderInput {
  label?: string | null;
  processor_uuid?: Uuid | null;
  responder_name?: string | null;
  responder_contact?: string | null;
}
export const addHolder = (uuid: Uuid, body: HolderInput) =>
  apiPost<RightsHolder>(action(uuid, "holders"), body);
export interface ConfirmHolderInput {
  responder_name?: string | null;
  responder_contact?: string | null;
  /** One of the processor's registered respondents; decides the channel. */
  respondent_uuid?: Uuid | null;
  /** An account chosen to answer for a project's or an activity's holder: a
   *  DCO Admin, where the office has several, or an HR PoC (0069). */
  responder_user_uuid?: Uuid | null;
}
export const confirmHolder = (uuid: Uuid, holderUuid: Uuid, body: ConfirmHolderInput) =>
  apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/confirm`), body);

/** A new date for a ticket to be answered by, and why (2026-11-12). */
export interface TicketDateInput {
  /** The end of the chosen day. */
  due_at: string;
  reason: string;
}
export const changeTicketDate = (uuid: Uuid, holderUuid: Uuid, body: TicketDateInput) =>
  apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/answer-by`), body);
/** The same, by the holder, on a ticket addressed to them. */
export const changeMyTicketDate = (holderUuid: Uuid, body: TicketDateInput) =>
  apiPost<MyTicket>(`/tickets/${holderUuid}/answer-by`, body);

export interface ContactInput {
  kind: "mail_sent" | "chased" | "reply_noted" | "note";
  note?: string | null;
  /** Re-send the instruction to the address on record, and log that it went. */
  send?: boolean;
}
export const logContact = (uuid: Uuid, holderUuid: Uuid, body: ContactInput) =>
  apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/contact`), body);

/** The ticket's thread as the office reads it. Reading marks it read. */
export const holderThread = (uuid: Uuid, holderUuid: Uuid, background = false) =>
  apiGet<HolderThread>(
    action(uuid, `holders/${holderUuid}/thread`),
    background ? BACKGROUND : undefined,
  );
export interface MessageInput {
  body: string;
  evidence: File | null;
}
function messageForm(input: MessageInput): FormData {
  const form = new FormData();
  form.set("body", input.body);
  if (input.evidence) form.set("evidence", input.evidence);
  return form;
}
export const postToHolder = (uuid: Uuid, holderUuid: Uuid, input: MessageInput) =>
  apiPost<HolderThread>(action(uuid, `holders/${holderUuid}/thread`), messageForm(input));
export interface SendBackInput {
  reason: string;
  due_at?: string | null;
}
/** Not satisfied with the return: the ticket is open again, with the reason and a date. */
export const sendBackTicket = (uuid: Uuid, holderUuid: Uuid, body: SendBackInput) =>
  apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/send-back`), body);
export const withdrawTicket = (uuid: Uuid, holderUuid: Uuid, reason: string) =>
  apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/withdraw`), { reason });
export interface ReassignInput {
  respondent_uuid?: Uuid | null;
  responder_name?: string | null;
  responder_contact?: string | null;
}
export const reassignHolder = (uuid: Uuid, holderUuid: Uuid, body: ReassignInput) =>
  apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/reassign`), body);
export const remindHolder = (uuid: Uuid, holderUuid: Uuid) =>
  apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/remind`), {});
/** Where the evidence filed with a request's closing event is downloaded. */
export const requestEvidenceUrl = (uuid: Uuid) => apiHref(`/requests/${uuid}/event/evidence`);

/** Where the evidence a holder filed when answering is downloaded. */
export const holderEvidenceUrl = (uuid: Uuid, holderUuid: Uuid) =>
  apiHref(`/requests/${uuid}/holders/${holderUuid}/evidence`);

/** Where a file attached to a message is downloaded from, on the office's side. */
export const holderMessageAttachmentUrl = (uuid: Uuid, holderUuid: Uuid, messageUuid: Uuid) =>
  apiHref(`/requests/${uuid}/holders/${holderUuid}/messages/${messageUuid}/evidence`);
export const issueTickets = (uuid: Uuid, body: { instruction?: string | null; due_at?: string | null }) =>
  apiPost<RightsHolder[]>(action(uuid, "tickets"), body);
export function returnTicket(
  uuid: Uuid,
  holderUuid: Uuid,
  input: { summary: string; outcome: ReturnOutcome; evidence: File | null },
): Promise<RightsHolder> {
  const form = new FormData();
  form.set("summary", input.summary);
  form.set("outcome", input.outcome);
  if (input.evidence) form.set("evidence", input.evidence);
  return apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/return`), form);
}
export const escalateTicket = (uuid: Uuid, holderUuid: Uuid) =>
  apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/escalate`), {});
/** The office takes a holder's answer: only now does it count (0048). */
export const acceptTicket = (uuid: Uuid, holderUuid: Uuid) =>
  apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/accept`), {});
/** A withdrawn ticket, open again with a new date. */
export const reopenTicket = (uuid: Uuid, holderUuid: Uuid, dueOn: string) =>
  apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/reopen`), { due_on: dueOn });
/** This holder's own instruction, before its ticket is sent; null for the standard words. */
export const setInstruction = (uuid: Uuid, holderUuid: Uuid, instruction: string | null) =>
  apiPut<RightsHolder>(action(uuid, `holders/${holderUuid}/instruction`), { instruction });
/** A mistyped address corrected: the ticket goes again to the right one (2026-10-08). */
export const correctContact = (
  uuid: Uuid,
  holderUuid: Uuid,
  body: { responder_contact: string; responder_name?: string | null },
) => apiPost<RightsHolder>(action(uuid, `holders/${holderUuid}/correct-contact`), body);
/** A holder found by mistake, before anything is sent to it. */
export const removeHolder = (uuid: Uuid, holderUuid: Uuid) =>
  apiDelete<void>(action(uuid, `holders/${holderUuid}`));

/** Blanks the requester's name and email on every report they sent through
 *  the public link that an office dismissed. The server finds the reports
 *  again by the addresses it looks by - an account's once a code to it came
 *  back, or the email a request with no account gave - so no report is named
 *  here and none but those can be reached. */
export const erasePublicReports = (uuid: Uuid) =>
  apiPost<RightsPublicReports>(action(uuid, "public-reports/erase"), {});

export const deriveScope = (uuid: Uuid) =>
  apiPost<RightsScopeItem[]>(action(uuid, "scope/derive"), {});
export interface DecideItemInput {
  decision: RightsScopeDecision;
  basis: string;
  retain_until?: string | null;
  holder_uuid?: Uuid | null;
}
export const decideItem = (uuid: Uuid, itemUuid: Uuid, body: DecideItemInput) =>
  apiPut<RightsScopeItem>(action(uuid, `scope/${itemUuid}`), body);
export const applyItem = (uuid: Uuid, itemUuid: Uuid) =>
  apiPost<RightsScopeItem>(action(uuid, `scope/${itemUuid}/apply`), {});
/** Try an applied item's stores again now, rather than at the daily sweep. */
export const executeItem = (uuid: Uuid, itemUuid: Uuid) =>
  apiPost<RightsScopeItem>(action(uuid, `scope/${itemUuid}/execute`), {});

/* ------------------------------------------------------------ legal holds */
export const placeHold = (body: { asset_uuid?: Uuid; subject_uuid?: Uuid; reason: string }) =>
  apiPost<LegalHold>("/legal-holds", body);
export const releaseHold = (holdUuid: Uuid) =>
  apiPost<LegalHold>(`/legal-holds/${holdUuid}/release`, {});

export interface RespondInput {
  outcome: string;
  response_text: string;
  /** Files released with the response: an extract, a corrected document, a letter. */
  files?: File[];
}
export function respond(uuid: Uuid, body: RespondInput): Promise<RightsRequest> {
  const form = new FormData();
  form.set("outcome", body.outcome);
  form.set("response_text", body.response_text);
  for (const f of body.files ?? []) form.append("files", f);
  return apiPost<RightsRequest>(action(uuid, "respond"), form);
}
export function downloadResponseFile(uuid: Uuid, fileUuid: Uuid) {
  return apiDownload(`/requests/${uuid}/files/${fileUuid}`);
}
/** A document the requester sent; every download is on the trail. */
export function downloadRequestAttachment(uuid: Uuid, attachmentUuid: Uuid) {
  return apiDownload(`/requests/${uuid}/attachments/${attachmentUuid}`);
}
export interface GrievanceDecisionInput {
  upheld: boolean;
  remedy_text?: string | null;
  response_text: string;
  rerun?: boolean;
}
export const decideGrievance = (uuid: Uuid, body: GrievanceDecisionInput) =>
  apiPost<GrievanceDecisionResult>(action(uuid, "decide"), body);

export function downloadResponse(uuid: Uuid) {
  return apiDownload(`/requests/${uuid}/download`);
}

/* ===========================================================================
   The respondent's side - tickets addressed to me
   =========================================================================== */

export function listMyTickets(background = false): Promise<MyTicket[]> {
  return apiGet<MyTicket[]>("/tickets", background ? BACKGROUND : undefined);
}

export function returnMyTicket(
  holderUuid: Uuid,
  input: { summary: string; outcome: ReturnOutcome; evidence: File | null },
): Promise<MyTicket> {
  const form = new FormData();
  form.set("summary", input.summary);
  form.set("outcome", input.outcome);
  if (input.evidence) form.set("evidence", input.evidence);
  return apiPost<MyTicket>(`/tickets/${holderUuid}/return`, form);
}

/** One ticket with its brief and thread. Reading marks the office's messages read. */
export function myTicket(holderUuid: Uuid, background = false): Promise<TicketDetail> {
  return apiGet<TicketDetail>(`/tickets/${holderUuid}`, background ? BACKGROUND : undefined);
}

export function messageOffice(holderUuid: Uuid, input: MessageInput): Promise<TicketDetail> {
  return apiPost<TicketDetail>(`/tickets/${holderUuid}/messages`, messageForm(input));
}

/** Where a file attached to a message is downloaded from, on the team's side. */
export const myMessageAttachmentUrl = (holderUuid: Uuid, messageUuid: Uuid) =>
  apiHref(`/tickets/${holderUuid}/messages/${messageUuid}/evidence`);
