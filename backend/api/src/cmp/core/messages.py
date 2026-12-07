"""Every message the platform sends, in one place, with its default words.

A *junction* is a moment at which the platform writes to a person: a sign-in
code, a consent receipt, a ticket to a holder. Each has a key, the channels it
can travel on, the variables its text may use, and a default subject and body
per channel. The administrator and the DPO may replace the words for any
junction from the console; the defaults here are what is sent until they do.

Two rules keep the set honest, and both are tested:

* **A message cannot be sent except through a junction.** The delivery helper
  takes a `Message` key, never free text, so a new kind of message has to be
  declared here - and the moment it is declared it appears in the console,
  with its variables and its defaults, without anybody remembering to add it.
* **A template may only use the variables its junction declares.** Saving a
  template that names anything else is refused with the allowed names listed,
  and a stored template that goes stale renders its unknown placeholders as
  written rather than failing the message.

Plain text, not HTML. A one-time code that arrives as a rendering failure is a
sign-in nobody can complete, and none of these messages carries branding worth
that risk. SMS bodies are separate and short: a code, what it is for, how long
it lasts.

This module is data and pure functions. Storage, caching and transports live
in `cmp.infrastructure.messaging`; the console's editing surface in
`cmp.domain.messaging`.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum
from string import Formatter
from typing import Any, Final


class Channel(StrEnum):
    EMAIL = "email"
    SMS = "sms"


class Message(StrEnum):
    """The junctions. Adding one here is the whole of registering it."""

    # sign-in and account
    MFA_CODE = "mfa_code"
    LOGIN_CODE = "login_code"
    REGISTRATION_CODE = "registration_code"
    CONSENT_CODE = "consent_code"
    PASSWORD_RESET = "password_reset"  # noqa: S105 - a message key, not a secret
    STAFF_INVITATION = "staff_invitation"
    CONTACT_CONFIRMATION = "contact_confirmation"
    CONTACT_ADDED_FOR_YOU = "contact_added_for_you"
    # consent
    CONSENT_RECEIPT = "consent_receipt"
    WITHDRAWAL_CONFIRMATION = "withdrawal_confirmation"
    #: An HR activity moved to a version Legal flagged as a material change
    #: (ADR 0033): she is asked to decide again; her consent stands meanwhile.
    HR_RECONSENT_REQUEST = "hr_reconsent_request"
    #: A participant withdrew on an HR activity: each of its respondents is
    #: told to stop processing (ADR 0033). Names no participant.
    HR_WITHDRAWAL_NOTICE = "hr_withdrawal_notice"
    # rights
    RIGHTS_ACKNOWLEDGEMENT = "rights_acknowledgement"
    RIGHTS_VERIFICATION_CODE = "rights_verification_code"
    RIGHTS_RESPONSE_READY = "rights_response_ready"
    RIGHTS_RESPONSE = "rights_response"
    RIGHTS_CLOSED = "rights_closed"
    NOMINATION_CODE = "nomination_code"
    NOMINATION_INVITATION = "nomination_invitation"
    NOMINATION_ACCEPTED = "nomination_accepted"
    HOLDER_INSTRUCTION = "holder_instruction"
    TICKET_REMINDER = "ticket_reminder"
    TICKET_MESSAGE = "ticket_message"
    HOLDER_TICKET_LINK = "holder_ticket_link"
    HOLDER_TICKET_CODE = "holder_ticket_code"
    # staff
    OFFICE_NOTE = "office_note"
    # breach
    BREACH_NOTICE = "breach_notice"
    BREACH_NOTICE_DIRECT = "breach_notice_direct"
    BREACH_TICKET_WAITING = "breach_ticket_waiting"
    BREACH_TICKET_ACCESS = "breach_ticket_access"
    # staff alerts (2026-10-08)
    PROJECT_SUBMITTED = "project_submitted"
    PROJECT_APPROVED = "project_approved"
    PROJECT_SENT_BACK = "project_sent_back"
    PROJECT_CLOSED = "project_closed"
    PROJECT_COLLECTOR_ASSIGNED = "project_collector_assigned"
    RIGHTS_REQUEST_RECEIVED = "rights_request_received"
    RIGHTS_DUE_DIGEST = "rights_due_digest"
    RIGHTS_TRANSFER_RECEIVED = "rights_transfer_received"
    RIGHTS_GRIEVANCE_ABOUT_DPO = "rights_grievance_about_dpo"
    BREACH_DUTY_DUE = "breach_duty_due"
    BREACH_TICKET_RETURNED = "breach_ticket_returned"
    BREACH_TICKET_DATE_CHANGED = "breach_ticket_date_changed"
    #: The public link (0058): the reporter's code, their acknowledgement, and
    #: the office's word that a report has arrived.
    INCIDENT_REPORT_CODE = "incident_report_code"
    INCIDENT_REPORT_RECEIVED = "incident_report_received"
    INCIDENT_REPORTED = "incident_reported"
    #: 0073: a report nobody took up in half an hour, to management; the
    #: reporter's acknowledgement once an officer has looked into it; and the
    #: receiving office's word that a breach was reassigned to it.
    INCIDENT_REPORT_ESCALATED = "incident_report_escalated"
    INCIDENT_REPORT_ACKNOWLEDGED = "incident_report_acknowledged"
    BREACH_TRANSFER_RECEIVED = "breach_transfer_received"
    #: A report on a breach, mailed to the organisation's board (0059).
    BREACH_BOARD_REPORT = "breach_board_report"
    BREACH_REPORT_FINALISED = "breach_report_finalised"
    #: The officers' word that the organisation's board list changed (0064).
    BREACH_BOARD_LIST_CHANGED = "breach_board_list_changed"
    STAFF_ROLE_CHANGED = "staff_role_changed"
    STAFF_ACCESS_ENDED = "staff_access_ended"
    DELEGATION_ARRANGED = "delegation_arranged"
    # 2026-11-20: every event the notification review found nobody was told of.
    PASSWORD_CHANGED = "password_changed"  # noqa: S105 - a message key, not a secret
    MFA_RESET = "mfa_reset"
    ACCOUNT_LOCKED = "account_locked"
    SESSIONS_REVOKED = "sessions_revoked"
    CONTACT_CHANGED = "contact_changed"
    STAFF_ACCESS_RESTORED = "staff_access_restored"
    DELEGATION_ENDED = "delegation_ended"
    NOMINEE_REQUEST_MADE = "nominee_request_made"
    NOMINATION_DECLINED = "nomination_declined"
    NOMINATION_REVOKED = "nomination_revoked"
    RIGHTS_IN_PROGRESS = "rights_in_progress"
    RIGHTS_REVIEWER_ASSIGNED = "rights_reviewer_assigned"
    RIGHTS_OVERDUE_ESCALATION = "rights_overdue_escalation"
    RIGHTS_RETENTION_FLOOR_PASSED = "rights_retention_floor_passed"
    PROCESSOR_REQUESTED = "processor_requested"
    PROCESSOR_DECIDED = "processor_decided"
    REGISTRY_SUSPENDED = "registry_suspended"
    SITE_DEACTIVATED = "site_deactivated"
    RND_WITHDRAWAL_NOTICE = "rnd_withdrawal_notice"
    RETENTION_LAPSED = "retention_lapsed"
    #: Retention reviews (ADR 0047): the people responsible asked, answered,
    #: sent back, reminded, chased and escalated; and the person told before
    #: erasure, or invited to consent again.
    RETENTION_ACTION_ASKED = "retention_action_asked"
    RETENTION_ACTION_ANSWERED = "retention_action_answered"
    RETENTION_ACTION_SENT_BACK = "retention_action_sent_back"
    RETENTION_REVIEW_REMINDER = "retention_review_reminder"
    RETENTION_ACTION_OVERDUE = "retention_action_overdue"
    RETENTION_ACTION_ESCALATED = "retention_action_escalated"
    RETENTION_ERASURE_NOTICE = "retention_erasure_notice"
    RETENTION_RECONSENT_INVITE = "retention_reconsent_invite"
    RETENTION_ACTION_LINK = "retention_action_link"
    RETENTION_LINK_CODE = "retention_link_code"
    HR_TEMPLATE_VERSION_DECIDED = "hr_template_version_decided"
    HR_RESPONDENT_CHANGED = "hr_respondent_changed"
    BREACH_TICKET_MESSAGE = "breach_ticket_message"
    BREACH_TICKET_HOLDER_REPLIED = "breach_ticket_holder_replied"
    BREACH_RECORDED = "breach_recorded"
    BREACH_DUTY_CHANGED = "breach_duty_changed"
    BREACH_REPORT_UNDELIVERED = "breach_report_undelivered"
    BREACH_NOTICES_UNDELIVERED = "breach_notices_undelivered"
    TEMPORARY_ACCESS_ENDED = "temporary_access_ended"
    AUDIT_CHAIN_BROKEN = "audit_chain_broken"
    DATAVAULT_PROBLEM = "datavault_problem"
    SETTINGS_CHANGED = "settings_changed"
    #: The code that opens a breach notice's link, to the mobile it was sent to.
    BREACH_NOTICE_CODE = "breach_notice_code"
    #: A scheduled report, attached (ADR 0045).
    REPORT_READY = "report_ready"


@dataclass(frozen=True, slots=True)
class Variable:
    name: str
    description: str
    #: Used by the console's preview, so an editor sees a real-looking message.
    sample: str


@dataclass(frozen=True, slots=True)
class Junction:
    key: Message
    title: str
    description: str
    group: str
    channels: tuple[Channel, ...]
    variables: tuple[Variable, ...]
    email_subject: str | None
    email_body: str | None
    sms_body: str | None
    #: Who it is sent to, in words, for the notification docs (2026-10-08).
    to: str = ""
    #: What it carries by email, when it carries a file; empty when it never does.
    attachment: str = ""

    def default(self, channel: Channel | str) -> tuple[str | None, str]:
        if Channel(channel) is Channel.EMAIL:
            assert self.email_subject is not None and self.email_body is not None
            return self.email_subject, self.email_body
        assert self.sms_body is not None
        return None, self.sms_body

    @property
    def copyable(self) -> bool:
        """Whether the office may copy this message by email to somebody else."""
        return self.key in COPYABLE

    @property
    def editors(self) -> frozenset[str]:
        """The roles that may change this message's words and copies (2026-11-20).

        The administrator and the DPO keep every message, as before. The Legal
        PoC joins them on the messages whose words carry legal weight - what a
        person is told of her rights, a breach, a nomination, a withdrawal, and
        the HR track Legal governs (ADR 0033) - and on no others."""
        return LEGAL_EDITORS if self.key in LEGAL_REVIEWED else EDITORS

    @property
    def attachable(self) -> bool:
        """Whether this message may carry files by email."""
        return self.key in ATTACHABLE

    @property
    def variable_names(self) -> frozenset[str]:
        return frozenset(v.name for v in self.variables)

    @property
    def samples(self) -> dict[str, str]:
        return {v.name: v.sample for v in self.variables}


# ------------------------------------------------------------- shared pieces
ORGANISATION = Variable("organisation", "The organisation's name (ORGANISATION_NAME).", "SPARC")
PORTAL_URL = Variable(
    "portal_url", "The data principal's portal (PUBLIC_BASE_URL).", "https://portal.example.org"
)
CODE = Variable("code", "The six-digit one-time code.", "482913")
MINUTES = Variable("minutes", "How many minutes the code is valid for.", "10")
HOURS = Variable("hours", "How many hours the code is valid for.", "48")
REFERENCE = Variable("reference", "The rights request reference.", "RR-2026-000042")

CONSOLE_URL = Variable(
    "console_url", "The staff console (CONSOLE_BASE_URL).", "https://console.example.org"
)
FULL_NAME = Variable("full_name", "The recipient's name.", "Asha Rao")
WHEN = Variable("when", "When it happened.", "20 November 2026, 09:14 UTC")
MINUTES_PAUSED = Variable("minutes", "How many minutes sign-in is paused for.", "30")
REQUEST_KIND = Variable("request_kind", "The kind of request, in words.", "access request")
REQUEST_URL = Variable(
    "request_url",
    "The request in the console.",
    "https://console.example.org/requests/7c3cbb28",
)
PROJECT_NAME = Variable("project_name", "The project.", "Gait Study 2026")
PROCESSOR_NAME = Variable("processor_name", "The processor.", "Acme Analytics Pvt Ltd")
PROJECT_URL = Variable(
    "project_url", "The project in the console.", "https://console.example.org/projects/7c3c"
)
TICKETS_URL = Variable(
    "tickets_url", "The holder's tickets in the console.", "https://console.example.org/tickets"
)
BREACH_REFERENCE = Variable("breach_reference", "The breach's reference.", "BR-2026-0007")
BREACH_URL = Variable(
    "breach_url", "The breach in the console.", "https://console.example.org/breaches/7c3c"
)

#: Who signs a report to the organisation's board: whoever finalised it.
SENDER_NAME: Final = Variable(
    "sender_name", "Who finalised the report, and so signs it.", "Dee Pee"
)
SENDER_ROLE: Final = Variable("sender_role", "Their role.", "Data Protection Officer")

_SIGN_OFF_EMAIL = (
    "\n\nIf you were not expecting this message, please tell the Privacy Office at {organisation}."
)
#: Every email that carries a one-time code says this, in the same words.
_DO_NOT_SHARE = (
    "\n\nDo not share this code with anyone. {organisation} will never ask you for it by "
    "phone, message or email."
)
_BOARD_ROUTE = (
    "\n\nIf you are not satisfied with how this was handled you may raise a grievance with "
    "us, and you may also complain to the Data Protection Board of India. The route to "
    "the Board is independent of ours."
)

BOTH: Final = (Channel.EMAIL, Channel.SMS)
EMAIL_ONLY: Final = (Channel.EMAIL,)

CATALOGUE: Final[tuple[Junction, ...]] = (
    # ------------------------------------------------------ sign-in and account
    Junction(
        key=Message.MFA_CODE,
        title="Staff sign-in code",
        description="The second factor sent to a member of staff's email after a correct password.",
        group="Sign-in",
        channels=EMAIL_ONLY,
        variables=(CODE, MINUTES, ORGANISATION),
        email_subject="{code} is your {organisation} sign-in code",
        email_body=(
            "Your sign-in code is:\n\n    {code}\n\n"
            "Enter it on the sign-in page to finish. It works once and expires in {minutes} "
            "minutes.\n\n"
            "We will never ask for this code by phone or message. If you did not just enter "
            "your password on the {organisation} console, somebody else has it: change it, "
            "and tell the Privacy Office."
        ),
        sms_body=None,
        to="The member of staff signing in, at their primary email.",
    ),
    Junction(
        key=Message.LOGIN_CODE,
        title="Data principal sign-in code",
        description=(
            "The code a data principal signs in with, sent to the mobile or email she chose."
        ),
        group="Sign-in",
        channels=BOTH,
        variables=(CODE, MINUTES, ORGANISATION),
        email_subject="{code} is your sign-in code",
        email_body=(
            "Your sign-in code is:\n\n    {code}\n\n"
            "Enter it to open your account. It works once and expires in {minutes} minutes.\n\n"
            "There is no password on your account: this code is how you sign in each time."
            + _DO_NOT_SHARE
            + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Your OTP for sign-in is {code}. It is valid for {minutes} minutes. "
            "Do not share it with anyone. - {organisation}"
        ),
        to="The data principal signing in, at the email or mobile she chose.",
    ),
    Junction(
        key=Message.REGISTRATION_CODE,
        title="Sign-up verification code",
        description=(
            "One per contact given at sign-up. Every contact must answer before the account opens."
        ),
        group="Sign-in",
        channels=BOTH,
        variables=(CODE, MINUTES, ORGANISATION),
        email_subject="{code} confirms this email address",
        email_body=(
            "Welcome. To finish creating your account, enter this code where you signed up:"
            "\n\n    {code}\n\n"
            "It confirms that this email address is yours and that we can reach you here. "
            "It works once and expires in {minutes} minutes.\n\n"
            "If you gave a mobile number as well, a separate code has gone there; both are "
            "needed." + _DO_NOT_SHARE + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Your OTP to verify this mobile number for sign-up is {code}. It is valid for "
            "{minutes} minutes. Do not share it with anyone. - {organisation}"
        ),
        to="The person signing up, at each email and mobile they gave.",
    ),
    Junction(
        key=Message.CONSENT_CODE,
        title="Consent link contact code",
        description="Confirms a contact given through a consent link, before the notice is shown.",
        group="Sign-in",
        channels=BOTH,
        variables=(
            CODE,
            MINUTES,
            Variable("project_name", "The project the notice belongs to.", "Gait Study 2026"),
            ORGANISATION,
        ),
        email_subject="{code} confirms your contact details",
        email_body=(
            "Your confirmation code is:\n\n    {code}\n\n"
            "It expires in {minutes} minutes.\n\n"
            "You are about to read a notice for {project_name}. You have not agreed to "
            "anything yet: this code only confirms that we can reach you, so that the record "
            "of whatever you decide is yours." + _DO_NOT_SHARE + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Your OTP for {project_name} is {code}, valid for {minutes} minutes. It only "
            "confirms your contact; you have not agreed to anything yet. Do not share it. "
            "- {organisation}"
        ),
        to="The person giving consent through a link, at the contact they gave.",
    ),
    Junction(
        key=Message.PASSWORD_RESET,
        title="Password reset code",
        description="Sent to a member of staff who asked to reset their password.",
        group="Sign-in",
        channels=EMAIL_ONLY,
        variables=(CODE, MINUTES, ORGANISATION),
        email_subject="Reset your {organisation} password",
        email_body=(
            "Somebody asked to reset the password on this account. If it was you, enter this "
            "code on the reset page:\n\n    {code}\n\n"
            "It works once and expires in {minutes} minutes. Your current password keeps "
            "working until a new one is set.\n\n"
            "If it was not you, nothing has changed and nothing will; you can ignore this "
            "message, and you may want to tell the Privacy Office." + _DO_NOT_SHARE
        ),
        sms_body=None,
        to="The member of staff who asked, at their primary email.",
    ),
    Junction(
        key=Message.STAFF_INVITATION,
        title="Staff account invitation",
        description=(
            "Sent to a member of staff when an administrator provisions their account. "
            "It is how they learn the account exists and how they set a password."
        ),
        group="Sign-in",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "The new member of staff's name.", "Asha Rao"),
            Variable("role_title", "The role they have been given.", "Data Collection Owner"),
            CODE,
            HOURS,
            Variable(
                "reset_url",
                "The console page where they set their password, with their address filled in.",
                "https://console.example.org/sign-in/reset?email=asha%40example.org",
            ),
            ORGANISATION,
        ),
        email_subject="Set your password for the {organisation} console",
        email_body=(
            "{full_name}, an account has been created for you on the {organisation} "
            "console as {role_title}.\n\n"
            "Set your password here:\n{reset_url}\n\n"
            "and enter this code on that page:\n\n    {code}\n\n"
            "The code works once and expires in {hours} hours. If it has expired, choose "
            '"Forgotten your password?" on the sign-in page and a new one will be sent to '
            "this address.\n\n"
            "Afterwards you sign in with your password and a six-digit code sent here each "
            "time." + _DO_NOT_SHARE + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The new member of staff, at the email the administrator gave.",
    ),
    Junction(
        key=Message.CONTACT_CONFIRMATION,
        title="Contact confirmation code",
        description=(
            "Sent to a mobile or email a person has just added to their own account. "
            "Until the code comes back the contact cannot sign them in."
        ),
        group="Sign-in",
        channels=BOTH,
        variables=(CODE, MINUTES, ORGANISATION),
        email_subject="{code} confirms this email address",
        email_body=(
            "You added this address to your {organisation} account. Enter this code on "
            "your account page to confirm it:\n\n    {code}\n\n"
            "It works once and expires in {minutes} minutes. Until the address is "
            "confirmed it cannot be used to sign in." + _DO_NOT_SHARE + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Your OTP to confirm this mobile number is {code}. It is valid for {minutes} "
            "minutes. Do not share it with anyone. - {organisation}"
        ),
        to="The account holder, at the email or mobile they have just added.",
    ),
    Junction(
        key=Message.CONTACT_ADDED_FOR_YOU,
        title="Contact added by an administrator",
        description=(
            "Sent to a mobile or email an administrator has put on somebody's account. "
            "Until the code comes back the contact cannot sign them in. It lasts hours "
            "rather than minutes, because nobody is waiting at a code box for it."
        ),
        group="Sign-in",
        channels=BOTH,
        variables=(CODE, HOURS, ORGANISATION),
        email_subject="{code} confirms this email address",
        email_body=(
            "An administrator added this address to your {organisation} account. Sign in, "
            "open your account page and enter this code there to confirm it:\n\n    {code}\n\n"
            "It works once and expires in {hours} hours. Until the address is confirmed it "
            "cannot be used to sign in. If you were not expecting this, tell your privacy "
            "office." + _DO_NOT_SHARE + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "This number was added to your account. Your OTP to confirm it is {code}, valid "
            "for {hours} hours: enter it on your account page. Do not share it. - {organisation}"
        ),
        to="The account holder, at the email or mobile an administrator added.",
    ),
    # ---------------------------------------------------------------- consent
    Junction(
        key=Message.CONSENT_RECEIPT,
        title="Consent receipt",
        description="Her copy of the record, sent after consent is given through a link.",
        group="Consent",
        channels=BOTH,
        variables=(
            Variable("project_name", "The project the consent is for.", "Gait Study 2026"),
            Variable(
                "reference",
                "The consent record's reference.",
                "7c3cbb28-4b74-4600-975c-a3d0cc169368",
            ),
            Variable(
                "purposes",
                "The purposes agreed to, one per line, each starting with a dash.",
                "  - Gait analysis for the study\n  - Contact about follow-up sessions",
            ),
            Variable("purpose_count", "How many purposes were agreed to.", "2"),
            Variable(
                "withdraw_url",
                "Where she can review or withdraw.",
                "https://portal.example.org/my-consents",
            ),
            ORGANISATION,
        ),
        email_subject="Your consent record for {project_name}",
        email_body=(
            "Thank you. We have recorded your decision for {project_name}.\n\n"
            "You agreed to:\n{purposes}\n\n"
            "Your record reference is {reference}. Keep this message: it is your copy of "
            "what you agreed to, and you can quote the reference if you ever ask us about "
            "it.\n\n"
            "You can review or withdraw at any time, and withdrawing is as easy as agreeing "
            "was:\n{withdraw_url}\n\n"
            "Withdrawing stops future processing for the purposes you withdraw. It does not "
            "by itself delete data already collected; if that is what you want, ask for "
            "erasure from the same page." + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Your consent for {project_name} is recorded ({purpose_count} "
            "purpose(s)). Ref {reference}. Review or withdraw any time: {withdraw_url}"
            " - {organisation}"
        ),
        to="The data principal who gave consent, at her primary contact.",
        attachment=(
            "Her consent record (consent-record.txt): what she agreed to and when, the notice "
            "version and its fingerprint."
        ),
    ),
    Junction(
        key=Message.HR_RECONSENT_REQUEST,
        title="Re-consent request (HR activity)",
        description=(
            "Sent to every participant with a current consent when an HR activity moves to a "
            "template version Legal flagged as a material change. Her consent stands until "
            "she decides."
        ),
        group="Consent",
        channels=BOTH,
        variables=(
            Variable("activity_name", "The activity's name.", "Wellness week, Pune"),
            Variable(
                "change_summary",
                "What changed: the template and its new version.",
                "Wellness programme sign-up, version 2",
            ),
            Variable(
                "link_url",
                "The activity's consent link, where she decides again.",
                "https://portal.example.org/c/9xK2…",
            ),
            ORGANISATION,
        ),
        email_subject="Your consent for {activity_name} needs renewing",
        email_body=(
            "The terms for {activity_name} have changed ({change_summary}), and the Legal "
            "office has asked everyone taking part to look at them again.\n\n"
            "Your existing consent stands until you decide. To read the new notice and "
            "decide, open:\n{link_url}\n\n"
            "You can also withdraw at any time from your consents page." + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "The terms for {activity_name} have changed. Your consent stands "
            "until you decide; read and decide here: {link_url}"
            " - {organisation}"
        ),
        to="Each participant with a current consent on the activity, at her primary contact.",
    ),
    Junction(
        key=Message.HR_WITHDRAWAL_NOTICE,
        title="Withdrawal notice to an HR activity's respondents",
        description=(
            "Sent when a participant withdraws on an HR activity, to its HR PoC and the "
            "respondent of each processor holding the category's data, so they stop "
            "processing. Refers to the participant by employee ID or principal ID, never by "
            "name."
        ),
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            Variable("activity_name", "The activity's name.", "Wellness week, Pune"),
            Variable("category_name", "The activity's category.", "Employee wellness"),
            Variable(
                "principal_ref",
                "The participant's employee ID, or her principal ID when none is on record.",
                "EMP-10442",
            ),
            Variable("stopped", "The purposes withdrawn, comma-separated.", "Follow-up survey"),
            Variable(
                "continuing",
                "The purposes still in force, comma-separated, or 'none'.",
                "Wellness sessions",
            ),
            Variable(
                "consent_reference",
                "The withdrawal record's reference.",
                "9d1f0a6e-2c44-4d0e-8f7a-3b5e6c7d8e9f",
            ),
            Variable(
                "register_url",
                "The activity's register in the console.",
                "https://console.example.org/hr-activities/4e1c…#consents",
            ),
            ORGANISATION,
        ),
        email_subject="Consent withdrawn on {activity_name} - stop processing for {principal_ref}",
        email_body=(
            "A participant in {activity_name} ({category_name}) has withdrawn consent.\n\n"
            "Participant: {principal_ref}\n"
            "Withdrawn: {stopped}\n"
            "Still in force: {continuing}\n"
            "Record: {consent_reference}\n\n"
            "Stop processing the data collected under the withdrawn purposes. Withdrawal "
            "does not by itself erase what was collected; an erasure, if she asks for one, "
            "comes as a separate request.\n\n"
            "The activity's register:\n{register_url}"
        ),
        sms_body=None,
        to=(
            "Each respondent of the activity: its HR PoC and the respondent of every live "
            "category processor (the HR PoC where none is named), once per account."
        ),
    ),
    Junction(
        key=Message.WITHDRAWAL_CONFIRMATION,
        title="Withdrawal confirmation",
        description=(
            "Sent when she withdraws some or all purposes. Says what stops and what continues."
        ),
        group="Consent",
        channels=BOTH,
        variables=(
            Variable(
                "reference", "The new record's reference.", "9d1f0a6e-2c44-4d0e-8f7a-3b5e6c7d8e9f"
            ),
            Variable(
                "stopped",
                "The purposes withdrawn, comma-separated.",
                "Contact about follow-up sessions",
            ),
            Variable(
                "continuing",
                "The purposes still in force, comma-separated, or empty.",
                "Gait analysis for the study",
            ),
            Variable(
                "continuing_note",
                "A sentence about what continues, or empty when nothing does.",
                "Still in force: Gait analysis for the study.",
            ),
            Variable(
                "rights_url", "Where to ask for erasure.", "https://portal.example.org/rights"
            ),
            ORGANISATION,
        ),
        email_subject="Your withdrawal has been recorded",
        email_body=(
            "We have recorded your withdrawal. Reference: {reference}.\n\n"
            "Stopped: {stopped}.\n{continuing_note}\n\n"
            "Processing for the purposes you withdrew ceases within a reasonable period. "
            "The earlier record is kept as evidence of what was agreed at the time; it "
            "permits nothing further.\n\n"
            "Data already collected is not deleted by a withdrawal. To ask for erasure, "
            "make a rights request:\n{rights_url}" + _SIGN_OFF_EMAIL
        ),
        # Every value in a text is short and typed (TRAI DLT, 2026-12-07): the
        # list of purposes is the email's to give.
        sms_body=(
            "Your withdrawal of consent is recorded, ref {reference}. To ask for erasure "
            "of data already collected: {rights_url} - {organisation}"
        ),
        to="The data principal who withdrew, at her primary contact.",
    ),
    # ----------------------------------------------------------------- rights
    Junction(
        key=Message.RIGHTS_ACKNOWLEDGEMENT,
        title="Rights request acknowledged",
        description=(
            "Sent on receipt of a rights request: the reference, the date she will hear by, "
            "and what to expect."
        ),
        group="Rights",
        channels=BOTH,
        variables=(
            REFERENCE,
            Variable("request_kind", "What was asked for, in words.", "access request"),
            Variable("due_on", "The date the response is due by.", "9 December 2026"),
            Variable("period_days", "The published response period, in days.", "90"),
            PORTAL_URL,
            ORGANISATION,
        ),
        email_subject="We have received your {request_kind} ({reference})",
        email_body=(
            "We have received your {request_kind}. Your reference is {reference}; please "
            "quote it if you contact us about it.\n\n"
            "We respond within {period_days} days of receipt, so you will hear from us by "
            "{due_on}. If we need to confirm anything we will use the contact details we "
            "already hold for you.\n\n"
            "When the response is ready you will be told, and it will be available to you "
            "signed in to your account at {portal_url}. We do not send personal data as an "
            "attachment." + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "We have received your {request_kind}, ref {reference}. You will "
            "hear from us by {due_on}. Track it at {portal_url}"
            " - {organisation}"
        ),
        to="The requester, at the contact on file (a nominee's request: the nominee).",
    ),
    Junction(
        key=Message.RIGHTS_VERIFICATION_CODE,
        title="Rights request verification code",
        description=(
            "Confirms that a request made through the public form came from the person on file."
        ),
        group="Rights",
        channels=BOTH,
        variables=(CODE, MINUTES, REFERENCE, ORGANISATION),
        email_subject="{code} confirms request {reference} is yours",
        email_body=(
            "Your verification code is:\n\n    {code}\n\n"
            "It confirms that request {reference} came from you. It expires in {minutes} "
            "minutes. Nothing has yet been decided about the request itself.\n\n"
            "If you did not make a request, ignore this message: without the code, the "
            "request goes no further." + _DO_NOT_SHARE + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Your OTP to confirm request {reference} is {code}. It is valid for {minutes} "
            "minutes. Do not share it. Not you? Ignore this message. - {organisation}"
        ),
        to=(
            "The requester, at the contact already on file: an account's, or the address a "
            "dismissed report from the public link came from. Never one typed into the form."
        ),
    ),
    Junction(
        key=Message.RIGHTS_RESPONSE_READY,
        title="Response ready",
        description="Tells her the Privacy Office's response can be read from her account.",
        group="Rights",
        channels=BOTH,
        variables=(
            REFERENCE,
            Variable(
                "availability",
                "Until when the response can be downloaded, as a sentence, or empty.",
                "It is available until 9 January 2027.",
            ),
            PORTAL_URL,
            ORGANISATION,
        ),
        email_subject="Our response to your request {reference} is ready",
        email_body=(
            "Our response to your request {reference} is ready. Sign in to read it and, "
            "where there is a file, download it from your account:\n{portal_url}\n\n"
            "{availability}" + _BOARD_ROUTE + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Our response to request {reference} is ready. Sign in to read it: "
            "{portal_url} - {organisation}"
        ),
        to="The requester, at the contact on file.",
    ),
    Junction(
        key=Message.RIGHTS_RESPONSE,
        title="Response",
        description=(
            "The response itself: the decision, the Privacy Office's words, and her record. "
        ),
        group="Rights",
        channels=BOTH,
        variables=(
            REFERENCE,
            Variable(
                "headline",
                "The outcome, as a sentence.",
                "Our response to your request is complete.",
            ),
            Variable(
                "response_text",
                "What the Privacy Office wrote.",
                "We hold the records listed below and no others.",
            ),
            Variable(
                "digest",
                "The requester's record as held by the platform: consents, disclosures, "
                "returns, and the reports they sent through the public link that were not "
                "taken up. With no account, those reports alone, by number, dates and title.",
                "CONSENTS\n  - Gait Study 2026: agreed on 1 September 2026",
            ),
            Variable(
                "availability",
                "Where the response can be read in the requester's account and, when files "
                "were released with it, until when they can be downloaded, as a sentence; "
                "with no account behind the request, that this message is the answer.",
                "The files released with this response can be downloaded from your account "
                "until 9 January 2027: https://portal.example.org/my-requests",
            ),
            Variable(
                "outcome",
                "The outcome in a few words, for a text (40 characters at most).",
                "complete",
            ),
            Variable(
                "read_url",
                "Where to read the response: her account, or the portal when there is none.",
                "https://portal.example.org/my-requests",
            ),
            ORGANISATION,
        ),
        email_subject="Our response to your request {reference}",
        email_body=(
            "Regarding your request {reference}: {headline}\n\n"
            "FROM THE PRIVACY OFFICE\n{response_text}\n\n"
            "{digest}\n\n{availability}" + _BOARD_ROUTE + _SIGN_OFF_EMAIL
        ),
        # A text names the outcome and where to read it, never the words
        # themselves: every value in it is short and typed (TRAI DLT).
        sms_body=(
            "Our response to request {reference} is ready. Outcome: {outcome}. Read it "
            "or ask us about it at {read_url} - {organisation}"
        ),
        to="The requester, at the contact on file.",
    ),
    Junction(
        key=Message.RIGHTS_CLOSED,
        title="Request closed",
        description=(
            "A refusal, a reclassification, an unverified request or a grievance decision, "
            "with the reason."
        ),
        group="Rights",
        channels=BOTH,
        variables=(
            REFERENCE,
            Variable(
                "headline",
                "What happened, as a clause.",
                "we are not able to act on it as a rights request",
            ),
            Variable(
                "explanation",
                "The reason, in the Privacy Office's words.",
                "The request asked for records of a different organisation.",
            ),
            Variable(
                "outcome",
                "What happened in a few words, for a text (40 characters at most).",
                "not accepted as a rights request",
            ),
            PORTAL_URL,
            ORGANISATION,
        ),
        email_subject="About your request {reference}",
        email_body=(
            "Regarding your request {reference}: {headline}.\n\n{explanation}"
            + _BOARD_ROUTE
            + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Request {reference} is closed: {outcome}. For our reasons, or to raise a "
            "grievance, see {portal_url} - you may also complain to the Data Protection "
            "Board. - {organisation}"
        ),
        to="The requester, at the contact on file.",
    ),
    Junction(
        key=Message.NOMINATION_CODE,
        title="Nomination code",
        description="Proves a nominee's recorded contact before an acceptance or a refusal counts.",
        group="Rights",
        channels=BOTH,
        variables=(CODE, MINUTES, ORGANISATION),
        email_subject="{code} is your nomination code",
        email_body=(
            "Your verification code is:\n\n    {code}\n\n"
            "Enter it to accept or decline the nomination. It expires in {minutes} minutes. "
            "Entering it is not itself an acceptance: you choose on the page."
            + _DO_NOT_SHARE
            + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Your OTP to accept or decline a nomination is {code}. It is valid for {minutes} "
            "minutes. Do not share it with anyone. - {organisation}"
        ),
        to="The nominee, at the contact the principal recorded for them.",
    ),
    Junction(
        key=Message.NOMINATION_INVITATION,
        title="Nomination invitation",
        description=(
            "Tells a person that somebody has nominated them, and how to accept or decline. "
        ),
        group="Rights",
        channels=BOTH,
        variables=(
            Variable("principal_name", "Who made the nomination.", "Anjali Verma"),
            Variable(
                "accept_url",
                "The single-use link to accept or decline.",
                "https://portal.example.org/rights/nominations/abc123",
            ),
            Variable("expires_on", "When the link lapses.", "10 October 2026"),
            ORGANISATION,
        ),
        email_subject="{principal_name} has nominated you",
        email_body=(
            "{principal_name} has nominated you to exercise their data protection rights on "
            "their behalf under section 14 of the Digital Personal Data Protection Act 2023, "
            "should they die or become unable to act.\n\n"
            "Nothing is in effect until you accept, and you may decline. Open this link to "
            "choose:\n{accept_url}\n\n"
            "You will be asked for a code sent to one of the contacts {principal_name} "
            "recorded for you, so that nobody else can answer for you. The link can be used "
            "once and expires on {expires_on}.\n\n"
            "If you do not know {principal_name}, or do not want this, simply decline."
            + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "{principal_name} has nominated you to act for them under the "
            "DPDP Act. Accept or decline by {expires_on}: {accept_url}"
            " - {organisation}"
        ),
        to="The nominee, at the contact the principal recorded for them.",
    ),
    Junction(
        key=Message.NOMINATION_ACCEPTED,
        title="Nomination accepted",
        description=(
            "Kept for the day it is needed: the reference, the account, and the place to act."
        ),
        group="Rights",
        channels=BOTH,
        variables=(
            Variable("principal_name", "Who made the nomination.", "Anjali Verma"),
            Variable(
                "reference", "The nomination reference.", "f832ee3a-1c3f-4c33-a9c8-0429c4f3edf3"
            ),
            Variable(
                "nominee_url",
                "The page to act from without signing in.",
                "https://portal.example.org/rights/nominee?nomination=f832ee3a",
            ),
            Variable(
                "sign_in_url", "The portal's sign-in page.", "https://portal.example.org/sign-in"
            ),
            ORGANISATION,
        ),
        email_subject="You are {principal_name}'s nominee - keep this message",
        email_body=(
            "You have accepted {principal_name}'s nomination under section 14 of the Digital "
            "Personal Data Protection Act 2023. Nothing happens until the event they named, "
            "death or incapacity, and you will be asked to evidence it when it does.\n\n"
            "When that day comes you can sign in at {sign_in_url} with the mobile or email "
            "you accepted from; a code is sent to it each time and there is no password. "
            "Your nominations are shown under My requests, with the way to act.\n\n"
            "Your nomination reference: {reference}\n\n"
            "You can also act without signing in, here:\n{nominee_url}\n\n"
            "Enter the reference above and the mobile or email that was recorded for you; a "
            "code is sent to that contact, and the request is made once you have entered it."
            + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "You are now {principal_name}'s nominee. Keep this: ref "
            "{reference}. To act when needed, sign in at {sign_in_url}"
            " - {organisation}"
        ),
        to="The nominee who accepted.",
    ),
    Junction(
        key=Message.HOLDER_INSTRUCTION,
        title="Ticket to a holder",
        description=(
            "The instruction to a party holding her data, with the brief and the date it is due by."
        ),
        group="Rights",
        channels=BOTH,
        variables=(
            REFERENCE,
            Variable("holder_label", "The holder the ticket is addressed to.", "Pune Motion Lab"),
            Variable(
                "instruction",
                "What the holder is asked to do.",
                "Confirm what you hold about this person and return it.",
            ),
            Variable("due_on", "The date the return is due by.", "24 September 2026"),
            Variable(
                "brief",
                "What the platform already holds from this holder, or empty.",
                "Records naming your site: 1 export on 3 September 2026.",
            ),
            Variable(
                "return_route",
                "How to answer, as a sentence.",
                "Answer it in the console: https://console.example.org/tickets",
            ),
            Variable(
                "ticket_url",
                "Where the ticket is answered.",
                "https://console.example.org/tickets",
            ),
            ORGANISATION,
        ),
        email_subject="Action required by {due_on}: rights request {reference}",
        email_body=(
            "To {holder_label}:\n\n{brief}\n\n{instruction}\n\n"
            "Please return your confirmation by {due_on}. The Privacy Office answers the "
            "person concerned on a fixed statutory clock, and a return after this date may "
            "mean our response has to name your part as outstanding.\n\n{return_route}\n\n"
            "Rights request {reference}, {organisation} Privacy Office."
        ),
        sms_body=(
            "Rights request {reference} needs your return by {due_on}. See what is asked "
            "and answer at {ticket_url} - {organisation}"
        ),
        to=(
            "The holder's responder inside the organisation: a member of staff, or a "
            "colleague given a temporary login. Never a holder outside it, who is sent the "
            "ticket's link instead."
        ),
    ),
    Junction(
        key=Message.TICKET_REMINDER,
        title="Ticket reminder",
        description=(
            "A ticket's date is near, today, or past. Sent on a cadence by the platform and "
            "on demand by the office."
        ),
        group="Rights",
        channels=BOTH,
        variables=(
            REFERENCE,
            Variable("holder_label", "The holder the ticket is addressed to.", "Pune Motion Lab"),
            Variable("timing", "How near the date is, for the subject.", "Due in 3 days"),
            Variable("when", "The date, as a clause.", "is due in 3 days, on 24 September 2026"),
            Variable(
                "return_route",
                "How to return it, as a sentence.",
                "Return it on the portal: https://console.example.org/tickets",
            ),
            Variable("due_on", "The date the return is due by.", "24 September 2026"),
            Variable(
                "ticket_url",
                "Where the ticket is answered.",
                "https://console.example.org/tickets",
            ),
            ORGANISATION,
        ),
        email_subject="{timing}: rights request {reference}",
        email_body=(
            "To {holder_label}:\n\n"
            "Your ticket on rights request {reference} {when}. The Privacy Office answers "
            "the person concerned on a fixed statutory clock, and a return after the date "
            "may mean the response has to name your part as outstanding.\n\n{return_route}"
        ),
        sms_body=(
            "Your ticket on rights request {reference}, due on {due_on}: {timing}. "
            "Return it at {ticket_url} - {organisation}"
        ),
        to="The holder's responder.",
    ),
    Junction(
        key=Message.TICKET_MESSAGE,
        title="Ticket message",
        description="A message written on a ticket's thread, copied to the other side.",
        group="Rights",
        channels=BOTH,
        variables=(
            REFERENCE,
            Variable("holder_label", "The holder the ticket is addressed to.", "Pune Motion Lab"),
            Variable("author", "Who wrote the message.", "Priya Nair, Privacy Office"),
            Variable(
                "message",
                "The message itself.",
                "Could you confirm whether the recording from 3 September includes audio?",
            ),
            Variable(
                "return_route",
                "How to reply, as a sentence.",
                "Reply on the portal: https://console.example.org/tickets",
            ),
            Variable(
                "ticket_url",
                "Where the ticket is read and answered.",
                "https://console.example.org/tickets",
            ),
            ORGANISATION,
        ),
        email_subject="Rights request {reference}, {holder_label}: message from {author}",
        email_body=(
            "{author} wrote on the ticket for {holder_label} (rights request {reference}):"
            "\n\n{message}\n\n{return_route}"
        ),
        sms_body=(
            "{author} wrote on rights request {reference}. Read and reply at {ticket_url}"
            " - {organisation}"
        ),
        to="The other side of the ticket's thread: the holder's responder, or the Privacy Office.",
        attachment="The file the Privacy Office put on the message, to the ticket's holder only.",
    ),
    Junction(
        key=Message.HOLDER_TICKET_LINK,
        title="Ticket link to an outside holder",
        description=(
            "Everything sent to a holder outside the organisation - a vendor, a third-party "
            "processor - about its ticket: a new ticket, a message on it, the ticket moved "
            "or opened again. It says what happened, the date to answer by and the link to "
            "the ticket on the portal, and nothing of the request: what is asked, about whom, "
            "and anything written is behind a one-time code sent to the same address "
            "(2026-10-08). Email only; never copied - it carries the link."
        ),
        group="Rights",
        channels=EMAIL_ONLY,
        variables=(
            REFERENCE,
            Variable("holder_label", "The holder the ticket is addressed to.", "Acme Archive"),
            Variable(
                "event",
                "What happened, as a sentence.",
                "The Privacy Office has sent you a ticket to answer.",
            ),
            Variable("due_on", "The date to answer by.", "24 September 2026"),
            Variable(
                "link",
                "The ticket on the portal (PUBLIC_BASE_URL/ticket/...).",
                "https://portal.example.org/ticket/3q2-example-token",
            ),
            ORGANISATION,
        ),
        email_subject="Rights request {reference}: a ticket for {holder_label}",
        email_body=(
            "To {holder_label}:\n\n{event}\n\nOpen the ticket here:\n{link}\n\n"
            "A one-time code is sent to this address when you open it. Please answer by "
            "{due_on}: the {organisation} Privacy Office answers the person concerned on a "
            "fixed statutory clock.\n\nWhat the ticket asks is on that page only. Please "
            "answer there rather than by replying to this email." + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The responder at a holder outside the organisation, at the address on its ticket.",
    ),
    Junction(
        key=Message.HOLDER_TICKET_CODE,
        title="Code to open a ticket",
        description=(
            "Proves that whoever opened an outside holder's ticket link reads the address the "
            "ticket was sent to, before the ticket is shown (2026-10-08). Email only."
        ),
        group="Rights",
        channels=EMAIL_ONLY,
        variables=(CODE, MINUTES, REFERENCE, ORGANISATION),
        email_subject="{code} is your code to open the ticket on rights request {reference}",
        email_body=(
            "Your code is:\n\n    {code}\n\n"
            "Enter it on the ticket's page to open it. It expires in {minutes} minutes and "
            "works once. If you did not open the ticket's link, you can ignore this email."
            + _DO_NOT_SHARE
            + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The responder at a holder outside the organisation, at the address on its ticket.",
    ),
    # ------------------------------------------------------------------ staff
    Junction(
        key=Message.OFFICE_NOTE,
        title="Note from the Privacy Office",
        description="A notification resent to a person by the office from the console.",
        group="Staff",
        channels=BOTH,
        variables=(
            Variable("event", "What the notification was about.", "Projects: approved"),
            Variable("occurred_on", "When it happened.", "8 September 2026"),
            Variable(
                "console_url",
                "The staff console (CONSOLE_BASE_URL).",
                "https://console.example.org",
            ),
            PORTAL_URL,
            ORGANISATION,
        ),
        email_subject="A message from the {organisation} Privacy Office",
        email_body=(
            "This is a copy of a notification from the {organisation} Privacy Office, "
            "regarding {event} on {occurred_on}.\n\n"
            "Sign in to the console to see it in context:\n{console_url}"
        ),
        sms_body=(
            "You have a message from the {organisation} Privacy Office about {event} on "
            "{occurred_on}. Sign in to read it: {portal_url} - {organisation}"
        ),
        to="The person the office chose to resend a notification to.",
    ),
    # ----------------------------------------------------------------- breach
    Junction(
        key=Message.BREACH_NOTICE,
        title="Personal data breach notice",
        description=(
            "Rule 7(1): tells a person a breach may affect her data - what happened, what it "
            "may mean for her, what has been done, what she can do, and whom to ask. The five "
            "are the approved notice's words; the same notice is in her account."
        ),
        group="Breach",
        channels=BOTH,
        variables=(
            Variable("breach_reference", "The breach's reference.", "BR-2026-0003"),
            Variable(
                "what_happened",
                "Rule 7(1)(a): its nature, extent and timing.",
                "On 28 September a copy of a lab's contact list was sent to the wrong address.",
            ),
            Variable(
                "consequences",
                "Rule 7(1)(b): the consequences likely for her.",
                "Someone outside the lab may have seen your name and mobile number.",
            ),
            Variable(
                "measures",
                "Rule 7(1)(c): what has been and is being done.",
                "The recipient has confirmed deletion, and the list is now sent only encrypted.",
            ),
            Variable(
                "protective_steps",
                "Rule 7(1)(d): what she can do.",
                "Be wary of calls or messages that mention the study and ask for anything.",
            ),
            Variable(
                "contact",
                "Rule 7(1)(e): whom to ask.",
                "The Privacy Office, privacy@example.org, +91 20 0000 0000",
            ),
            PORTAL_URL,
            ORGANISATION,
        ),
        email_subject="{organisation}: a personal data breach that may affect you",
        email_body=(
            "We are writing to tell you about a personal data breach that may affect your "
            "personal data ({breach_reference}).\n\n"
            "What happened\n{what_happened}\n\n"
            "What it may mean for you\n{consequences}\n\n"
            "What we have done, and are doing\n{measures}\n\n"
            "What you can do\n{protective_steps}\n\n"
            "Questions\n{contact}\n\n"
            "This notice is also in your account: {portal_url}"
        ),
        sms_body=(
            "A personal data breach may affect your data ({breach_reference}). "
            "What happened, what it means, what you can do and whom to ask are in your "
            "account: {portal_url} - {organisation}"
        ),
        to=(
            "Each person a breach affected who has an account, at their registered email "
            "and mobile."
        ),
    ),
    Junction(
        key=Message.BREACH_NOTICE_DIRECT,
        title="Personal data breach notice, to someone with no account",
        description=(
            "Rule 7(1), to a person the breach affected who has no account here - named in a "
            "list sent to the Privacy Office (2026-10-07). By email, the same five as the "
            "notice, in full. By SMS, a link to the notice that opens only with a code sent "
            "to the same mobile (2026-11-20): a text cannot carry the whole notice."
        ),
        group="Breach",
        channels=BOTH,
        variables=(
            Variable("breach_reference", "The breach's reference.", "BR-2026-0003"),
            Variable(
                "what_happened",
                "Rule 7(1)(a): its nature, extent and timing.",
                "On 28 September a copy of a lab's contact list was sent to the wrong address.",
            ),
            Variable(
                "consequences",
                "Rule 7(1)(b): the consequences likely for her.",
                "Someone outside the lab may have seen your name and mobile number.",
            ),
            Variable(
                "measures",
                "Rule 7(1)(c): what has been and is being done.",
                "The recipient has confirmed deletion, and the list is now sent only encrypted.",
            ),
            Variable(
                "protective_steps",
                "Rule 7(1)(d): what she can do.",
                "Be wary of calls or messages that mention the study and ask for anything.",
            ),
            Variable(
                "contact",
                "Rule 7(1)(e): whom to ask.",
                "The Privacy Office, privacy@example.org, +91 20 0000 0000",
            ),
            Variable(
                "notice_url",
                "The notice on the portal, opened with a code sent to this mobile (SMS only).",
                "https://portal.example.org/breach-notice/AbCd1234",
            ),
            ORGANISATION,
        ),
        email_subject="{organisation}: a personal data breach that may affect you",
        email_body=(
            "We are writing to tell you about a personal data breach that may affect your "
            "personal data ({breach_reference}).\n\n"
            "What happened\n{what_happened}\n\n"
            "What it may mean for you\n{consequences}\n\n"
            "What we have done, and are doing\n{measures}\n\n"
            "What you can do\n{protective_steps}\n\n"
            "Questions\n{contact}"
        ),
        sms_body=(
            "A personal data breach may affect your data ({breach_reference}). Read what "
            "happened and what you can do at {notice_url} - a code will be sent to this "
            "number to open it. - {organisation}"
        ),
        to=(
            "Each person a breach affected who has no account, at the email and mobile in the "
            "list sent to the office."
        ),
    ),
    Junction(
        key=Message.BREACH_TICKET_WAITING,
        title="A ticket from the Privacy Office is waiting",
        description=(
            "Tells a member of staff that the Privacy Office has a ticket waiting for them in "
            "the console - when one is assigned, sent back or reopened (S3-08). It never names "
            "the breach: no reference, no title, no words from it (BD-18). Email only."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "The person the ticket is addressed to.", "Asha Rao"),
            Variable(
                "console_url",
                "Their tickets in the console (CONSOLE_BASE_URL).",
                "https://console.example.org/tickets",
            ),
            ORGANISATION,
        ),
        email_subject="A ticket from the {organisation} Privacy Office is waiting for you",
        email_body=(
            "{full_name}, the {organisation} Privacy Office has a ticket waiting for you in "
            "the console. Sign in to read it and answer:\n\n{console_url}\n\n"
            "Please do not reply to this email: what the ticket is about is in the console "
            "only." + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The member of staff holding the breach ticket, at their primary email.",
    ),
    Junction(
        key=Message.BREACH_TICKET_ACCESS,
        title="Temporary console access for a breach ticket",
        description=(
            "Sent to somebody with no console login whom the Privacy Office - or a colleague - "
            "has asked to answer a ticket (S3-09). It gives temporary access to the console to "
            "answer it - when the matter is closed they can still read it, no longer answer it - "
            "and how to set a password. It names "
            "no breach (BD-18). Email only; sent by the sign-in service, like an invitation."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "The person given access.", "Asha Rao"),
            CODE,
            HOURS,
            Variable(
                "reset_url",
                "The console page where they set their password, with their address filled in.",
                "https://console.example.org/sign-in/reset?email=asha%40example.org",
            ),
            ORGANISATION,
        ),
        email_subject="The {organisation} Privacy Office has asked for your help",
        email_body=(
            "{full_name}, the {organisation} Privacy Office has given you temporary access to "
            "its console to answer a ticket. When the matter is closed you can still read the "
            "ticket, but no longer answer it.\n\n"
            "Set your password here:\n{reset_url}\n\n"
            "and enter this code on that page:\n\n    {code}\n\n"
            "The code works once and expires in {hours} hours. If it has expired, choose "
            '"Forgotten your password?" on the sign-in page and a new one will be sent to this '
            "address. Afterwards you sign in with your password and a six-digit code sent here "
            "each time. What the ticket is about is in the console only." + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to=(
            "Somebody with no console login asked to answer a breach ticket, at the work "
            "email given."
        ),
    ),
    # ------------------------------------------------ staff alerts (2026-10-08)
    Junction(
        key=Message.PROJECT_SUBMITTED,
        title="A project is waiting for approval",
        description=(
            "Sent to the Privacy Office when an R&D User submits a project for approval. The "
            "project, who submitted it, and where to review it."
        ),
        group="Projects",
        channels=EMAIL_ONLY,
        variables=(
            Variable("project_name", "The project.", "Gait Study 2026"),
            Variable("submitted_by", "The R&D User who submitted it.", "Ravi Kumar"),
            Variable(
                "project_url",
                "The project in the console.",
                "https://console.example.org/projects/0e1f",
            ),
            ORGANISATION,
        ),
        email_subject="{project_name} is waiting for your approval",
        email_body=(
            "{submitted_by} has submitted {project_name} for approval.\\n\\n"
            "Review its notice, purposes, collectors and approvals, then approve it or send it "
            "back with what needs to change:\\n{project_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="Every active Data Protection Officer, at their primary email.",
    ),
    Junction(
        key=Message.PROJECT_APPROVED,
        title="Your project is approved",
        description=(
            "Sent to the R&D User who owns a project when the Privacy Office approves it. "
            "Approval publishes the project's notice."
        ),
        group="Projects",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "The project's owner.", "Ravi Kumar"),
            Variable("project_name", "The project.", "Gait Study 2026"),
            Variable(
                "project_url",
                "The project in the console.",
                "https://console.example.org/projects/0e1f",
            ),
            ORGANISATION,
        ),
        email_subject="{project_name} is approved",
        email_body=(
            "{full_name}, the Privacy Office has approved {project_name}. Its notice is now "
            "published, and collection can begin once its sites have consent links.\\n\\n"
            "Open the project:\\n{project_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The R&D User who owns the project, at their primary email.",
    ),
    Junction(
        key=Message.PROJECT_SENT_BACK,
        title="Your project was sent back",
        description=(
            "Sent to the R&D User who owns a project when the Privacy Office sends it back to "
            "draft, with the reason it gave."
        ),
        group="Projects",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "The project's owner.", "Ravi Kumar"),
            Variable("project_name", "The project.", "Gait Study 2026"),
            Variable("reason", "What the Privacy Office asked to change.", "Add the Hindi notice."),
            Variable(
                "project_url",
                "The project in the console.",
                "https://console.example.org/projects/0e1f",
            ),
            ORGANISATION,
        ),
        email_subject="{project_name} was sent back for changes",
        email_body=(
            "{full_name}, the Privacy Office has sent {project_name} back to draft.\\n\\n"
            "What needs to change\\n{reason}\\n\\n"
            "Make the changes and submit it again:\\n{project_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The R&D User who owns the project, at their primary email.",
    ),
    Junction(
        key=Message.PROJECT_CLOSED,
        title="A project is closed",
        description=(
            "Sent to the R&D User who owns a project when it is closed. Its consent links stop "
            "working at once."
        ),
        group="Projects",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "The project's owner.", "Ravi Kumar"),
            Variable("project_name", "The project.", "Gait Study 2026"),
            Variable(
                "reason", "Why it was closed, as recorded, or a dash.", "The study has ended."
            ),
            Variable(
                "project_url",
                "The project in the console.",
                "https://console.example.org/projects/0e1f",
            ),
            ORGANISATION,
        ),
        email_subject="{project_name} is closed",
        email_body=(
            "{full_name}, {project_name} has been closed, and its consent links no longer work."
            "\\n\\nWhy\\n{reason}\\n\\nThe project stays in the console to read:\\n{project_url}"
            + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The R&D User who owns the project, at their primary email.",
    ),
    Junction(
        key=Message.PROJECT_COLLECTOR_ASSIGNED,
        title="You collect for a project",
        description=(
            "Sent to a Data Collection Owner when a project's collection becomes theirs - its "
            "site or its data source is assigned to them."
        ),
        group="Projects",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "The collection owner.", "Meera Iyer"),
            Variable("project_name", "The project.", "Gait Study 2026"),
            Variable(
                "project_url",
                "The project in the console.",
                "https://console.example.org/projects/0e1f",
            ),
            ORGANISATION,
        ),
        email_subject="You now collect for {project_name}",
        email_body=(
            "{full_name}, you are now the collection owner for {project_name}. Its sites, "
            "consent links and collections are in your queue.\\n\\n{project_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The project's Data Collection Owner, at their primary email.",
    ),
    Junction(
        key=Message.RIGHTS_REQUEST_RECEIVED,
        title="A rights request has arrived",
        description=(
            "Sent to the Privacy Office when a rights request arrives - from the portal, the "
            "public form or a nominee. Its reference, kind and due date; never her words."
        ),
        group="Rights",
        channels=EMAIL_ONLY,
        variables=(
            REFERENCE,
            Variable("request_type", "Access, erasure or a grievance.", "Erasure"),
            Variable("channel", "Where it came from.", "the portal"),
            Variable("due_date", "When the response is due.", "5 January 2027"),
            Variable(
                "request_url",
                "The request in the console.",
                "https://console.example.org/requests/0e1f",
            ),
            ORGANISATION,
        ),
        email_subject="New rights request {reference}: {request_type}",
        email_body=(
            "A new {request_type} request, {reference}, has arrived from {channel}. "
            "It is due by {due_date}.\\n\\n{request_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to=(
            "Every active officer of the request's office - the Data Protection Officer, or "
            "the Legal PoC - at their primary email; both offices', while it is in the shared "
            "intake."
        ),
    ),
    Junction(
        key=Message.RIGHTS_DUE_DIGEST,
        title="Rights requests due soon or overdue",
        description=(
            "A daily list for the Privacy Office of open requests that are overdue or at risk "
            "of missing their date. Sent only when there is something on it."
        ),
        group="Rights",
        channels=EMAIL_ONLY,
        variables=(
            Variable("count", "How many requests are on the list.", "3"),
            Variable(
                "items",
                "One line per request: reference, kind, due date and state.",
                "  - RR-2026-000042 erasure, due 9 October 2026 - overdue by 2 days",
            ),
            Variable(
                "requests_url",
                "Rights requests in the console.",
                "https://console.example.org/requests",
            ),
            ORGANISATION,
        ),
        email_subject="{count} rights requests need attention",
        email_body=(
            "These open rights requests are overdue or close to their date:\\n\\n{items}\\n\\n"
            "{requests_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to=(
            "Every active officer of each office, listing that office's requests and the "
            "shared intake's, at their primary email."
        ),
    ),
    Junction(
        key=Message.RIGHTS_TRANSFER_RECEIVED,
        title="A rights request was transferred to your office",
        description=(
            "Sent to the officers of the office a rights request is transferred to (0055). "
            "Its reference, kind, dates - unchanged by the move - who moved it and why."
        ),
        group="Rights",
        channels=EMAIL_ONLY,
        variables=(
            REFERENCE,
            Variable("request_type", "Access, erasure or a grievance.", "Erasure"),
            Variable(
                "received_at", "When it arrived: the clock still runs from here.", "2 October 2026"
            ),
            Variable("due_date", "When the response is due.", "1 November 2026"),
            Variable("from_office", "The office that transferred it.", "DPO office"),
            Variable(
                "reason",
                "Why, in the transferring officer's words.",
                "Her consent is to a wellness activity.",
            ),
            Variable(
                "request_url",
                "The request in the console.",
                "https://console.example.org/requests/0e1f",
            ),
            ORGANISATION,
        ),
        email_subject="Rights request {reference} transferred to your office",
        email_body=(
            "The {from_office} transferred {request_type} request {reference} to your office:"
            "\n\n{reason}\n\nIt arrived on {received_at} and is due by {due_date}; the move "
            "does not change either.\n\n{request_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to=(
            "Every active officer of the receiving office - the Data Protection Officer, or the "
            "Legal PoC - at their primary email."
        ),
    ),
    Junction(
        key=Message.RIGHTS_GRIEVANCE_ABOUT_DPO,
        title="A grievance about the DPO needs a reviewer",
        description=(
            "Sent to the administrators when a grievance concerns the Data Protection "
            "Officer's own decisions, so somebody independent reviews it."
        ),
        group="Rights",
        channels=EMAIL_ONLY,
        variables=(
            REFERENCE,
            Variable(
                "request_url",
                "The request in the console.",
                "https://console.example.org/requests/0e1f",
            ),
            ORGANISATION,
        ),
        email_subject="Grievance {reference} is about the DPO and needs a reviewer",
        email_body=(
            "Grievance {reference} concerns the Data Protection Officer's own handling, so it "
            "goes to an independent reviewer. Assign one:\\n{request_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="Every active administrator, at their primary email.",
    ),
    Junction(
        key=Message.BREACH_DUTY_DUE,
        title="A breach duty is due soon or overdue",
        description=(
            "Sent to the Privacy Office when a breach's duty with a deadline - the "
            "organisation's board, CERT-In, the Board's report - is about to fall due, and "
            "again if it falls overdue. Once per stage per duty."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("breach_reference", "The breach's reference.", "BR-2026-0003"),
            Variable("duty", "The duty.", "CERT-In report"),
            Variable("due_at", "When it is due, in UTC.", "8 October 2026, 14:30 UTC"),
            Variable("state", "Due soon or overdue, in words.", "due in 55 minutes"),
            Variable(
                "breach_url",
                "The breach in the console.",
                "https://console.example.org/breaches/0e1f",
            ),
            ORGANISATION,
        ),
        email_subject="{breach_reference}: {duty} is {state}",
        email_body=(
            "The {duty} duty on {breach_reference} is {state} (due {due_at}).\\n\\n"
            "Record it once it is done:\\n{breach_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to=(
            "Every active officer of the breach's office - the Data Protection Officer, or "
            "the Legal PoC - at their primary email."
        ),
    ),
    Junction(
        key=Message.BREACH_TICKET_RETURNED,
        title="A breach ticket was answered",
        description=(
            "Sent to the Privacy Office when the holder of a breach ticket returns it with "
            "their answer."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("breach_reference", "The breach's reference.", "BR-2026-0003"),
            Variable("holder_name", "Who answered.", "Asha Rao"),
            Variable("outcome", "Completed, partially done, or not applicable.", "done"),
            Variable(
                "breach_url",
                "The breach's tickets in the console.",
                "https://console.example.org/breaches/0e1f#tickets",
            ),
            ORGANISATION,
        ),
        email_subject="{breach_reference}: {holder_name} answered their ticket",
        email_body=(
            "{holder_name} has returned their ticket on {breach_reference}: {outcome}.\\n\\n"
            "Read the answer, then close the ticket or send it back:\\n{breach_url}"
            + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to=(
            "Every active officer of the breach's office - the Data Protection Officer, or "
            "the Legal PoC - at their primary email."
        ),
    ),
    Junction(
        key=Message.BREACH_TICKET_DATE_CHANGED,
        title="A ticket's resolve-by date has changed",
        description=(
            "Sent to the other side when the holder of a breach ticket, or the Privacy Office, "
            "changes the date it is to be resolved by. It names no breach and no date: both, "
            "and the reason, are on the ticket."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable(
                "console_url",
                "The ticket's place in the console (CONSOLE_BASE_URL).",
                "https://console.example.org/tickets",
            ),
            ORGANISATION,
        ),
        email_subject="A ticket's resolve-by date has changed",
        email_body=(
            "The date a ticket is to be resolved by has changed. The new date and the reason "
            "are on the ticket, in the console:\n\n{console_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to=(
            "Whoever did not change it: the member of staff holding the ticket, or every "
            "active officer of the breach's office."
        ),
    ),
    Junction(
        key=Message.BREACH_BOARD_REPORT,
        title="A report to the organisation's board",
        description=(
            "Sent when the Privacy Office notifies the organisation's board of a personal data "
            "breach. It carries the report the office drafted, in the email and as a PDF."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("breach_reference", "The breach's reference.", "BR-2026-0003"),
            Variable("report_title", "What the report is.", "Report to the organisation's board"),
            Variable("report_text", "The report, as the office wrote it.", "What happened: ..."),
            SENDER_NAME,
            SENDER_ROLE,
            ORGANISATION,
        ),
        email_subject="{organisation}: {breach_reference} - {report_title}",
        # A letter to the board, not a document: a greeting, what this is, the
        # report, and who sent it. The console shows it with copy buttons, so
        # an officer may send the same words from their own mailbox.
        email_body=(
            "Dear members of the Board,\n\n"
            "I am writing on behalf of the {organisation} Privacy Office about a personal data "
            "breach, {breach_reference}. Our report is set out below, and the same report is "
            "attached as a PDF for your records.\n\n"
            "{report_text}\n\n"
            "Please treat this email and its attachment as confidential. If you have any "
            "questions, please contact the Privacy Office.\n\n"
            "Regards,\n{sender_name}\n{sender_role}, {organisation} Privacy Office"
            + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to=(
            "The addresses chosen when the report was finalised: the organisation's board "
            "list under Breach settings, less any the sender left out (never a mandatory "
            "one), with any added for that report alone."
        ),
        attachment="The report as a PDF.",
    ),
    Junction(
        key=Message.BREACH_REPORT_FINALISED,
        title="A report for the regulator is ready",
        description=(
            "Sent to the organisation's board when the Privacy Office finalises a report for "
            "the DPDP Board or CERT-In, or a closure report. It tells the organisation's board "
            "only: this message does not go to any regulator. A report to CERT-In finalised "
            "before the incident is validated as a personal data breach is held, and sent at "
            "the first validation of yes; if that never comes, it is never sent."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("breach_reference", "The breach's reference.", "BR-2026-0003"),
            Variable("report_title", "What the report is.", "72-hour report to the DPDP Board"),
            Variable("report_text", "The report, as the office wrote it.", "What happened: ..."),
            SENDER_NAME,
            SENDER_ROLE,
            ORGANISATION,
        ),
        email_subject="{organisation}: {breach_reference} - {report_title} finalised",
        email_body=(
            "Dear members of the Board,\n\n"
            "I am writing on behalf of the {organisation} Privacy Office to let you know that we "
            "have finalised the {report_title} on {breach_reference}. It is set out below, and "
            "attached as a PDF.\n\n"
            "This is for your information. It has not been sent to the regulator: the Privacy "
            "Office does that once it has been approved.\n\n"
            "{report_text}\n\n"
            "If you have any questions, please contact the Privacy Office.\n\n"
            "Regards,\n{sender_name}\n{sender_role}, {organisation} Privacy Office"
            + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to=(
            "The addresses chosen when the report was finalised: the organisation's board "
            "list under Breach settings, less any the sender left out (never a mandatory "
            "one), with any added for that report alone."
        ),
        attachment="The report as a PDF.",
    ),
    Junction(
        key=Message.BREACH_BOARD_LIST_CHANGED,
        title="The organisation's board list has changed",
        description=(
            "Sent to the officers of both offices whenever an address is added to the "
            "organisation's board list, taken off it, made mandatory or made optional again. "
            "It says who made the change and names the address, so that the other office sees "
            "an address that should not be there. It names no breach."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("actor_name", "Who made the change.", "Dee Pee"),
            Variable("actor_role", "Their role.", "Data Protection Officer"),
            Variable("change", "What they did, in words.", "made this address mandatory on"),
            Variable(
                "recipient_name",
                "The name given with the address, or 'No name given'.",
                "The Chair",
            ),
            Variable("recipient_email", "The address.", "chair@example.org"),
            Variable("changed_at", "When, in UTC.", "7 November 2026, 10:02 UTC"),
            Variable(
                "console_url",
                "Breach settings in the console (CONSOLE_BASE_URL).",
                "https://console.example.org/breach-settings",
            ),
            ORGANISATION,
        ),
        email_subject="{organisation}: the organisation's board list has changed",
        email_body=(
            "{actor_name}, {actor_role}, {change} the organisation's board list at "
            "{changed_at}:\n\n    {recipient_name}\n    {recipient_email}\n\n"
            "Every report on a breach, in either office, is offered to the addresses on this "
            "list, and a mandatory one goes with every report. If this change was not "
            "expected, look at the list under Breach settings:\n{console_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to=(
            "Every active account of the two officers' roles - the Data Protection Officer and "
            "the Legal PoC - at their primary email, including whoever made the change."
        ),
    ),
    Junction(
        key=Message.INCIDENT_REPORT_CODE,
        title="Your code to report an incident",
        description=(
            "Sent to somebody reporting an incident through the public link, to prove the "
            "address they gave before the report is taken."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(CODE, MINUTES, ORGANISATION),
        email_subject="Your {organisation} code to report an incident",
        email_body=(
            "Enter this code to send your report to the {organisation} Privacy Office:\n\n"
            "    {code}\n\n"
            "It expires in {minutes} minutes." + _DO_NOT_SHARE + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="Whoever is reporting an incident, at the email address they typed.",
    ),
    Junction(
        key=Message.INCIDENT_REPORT_RECEIVED,
        title="We have your incident report",
        description=(
            "Sent to somebody who reported an incident through the public link, with the "
            "reference it was given."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "The person who reported it.", "Asha Rao"),
            Variable("incident_reference", "The reference it was given.", "INC-2026-0042"),
            ORGANISATION,
        ),
        email_subject="{organisation}: we have your report {incident_reference}",
        email_body=(
            "{full_name}, thank you. The {organisation} Privacy Office has your report, and "
            "its reference is {incident_reference}.\n\n"
            "Please quote it if you write to us about this. We may write to you at this "
            "address if we need to know more." + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="Whoever reported the incident, at the email address they proved.",
    ),
    Junction(
        key=Message.INCIDENT_REPORTED,
        title="An incident has been reported",
        description=(
            "Sent when somebody reports an incident through the public link. It says that one "
            "has arrived, and nothing of what it says: the report is read in the console."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("incident_reference", "The reference it was given.", "INC-2026-0042"),
            Variable("received_at", "When it arrived, in UTC.", "6 November 2026, 09:14 UTC"),
            Variable(
                "breaches_url",
                "The list of incidents in the console.",
                "https://console.example.org/breaches",
            ),
            ORGANISATION,
        ),
        email_subject="Incident reported: {incident_reference}",
        email_body=(
            "An incident was reported through the public link at {received_at}. Its reference "
            "is {incident_reference}.\n\n"
            "No clock has started. An officer of the DPO or Legal office reads it, and claims "
            "it for their office or dismisses it.\n\n"
            "For those officers, the list of incidents:\n"
            "{breaches_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to=(
            "Every active account in the roles named under Breach settings - by default the "
            "Data Protection Officer and the Legal PoC - at their primary email."
        ),
    ),
    Junction(
        key=Message.INCIDENT_REPORT_ESCALATED,
        title="A reported incident has not been taken up",
        description=(
            "Sent to the escalation list under Breach settings when a report from the public "
            "link has waited half an hour and neither office has claimed or dismissed it. Once "
            "per report. It says that one is waiting, and nothing of what it says."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("incident_reference", "The reference it was given.", "INC-2026-0042"),
            Variable("received_at", "When it arrived, in UTC.", "6 November 2026, 09:14 UTC"),
            Variable("waited", "How long it has waited.", "32 minutes"),
            Variable(
                "breaches_url",
                "The list of incidents in the console.",
                "https://console.example.org/breaches",
            ),
            ORGANISATION,
        ),
        email_subject="Escalation: incident {incident_reference} has not been taken up",
        email_body=(
            "An incident was reported through the public link at {received_at}. Its reference "
            "is {incident_reference}.\n\n"
            "It has now waited {waited}, and neither the DPO office nor the Legal office has "
            "claimed or dismissed it. You are told because you are on the escalation list for "
            "reported incidents.\n\n"
            "For the officers, the list of incidents:\n"
            "{breaches_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="Every address on the escalation list under Breach settings.",
    ),
    Junction(
        key=Message.INCIDENT_REPORT_ACKNOWLEDGED,
        title="Your incident report has been looked into",
        description=(
            "Sent when an officer presses Send acknowledgement on an incident that came from "
            "the public link. It thanks the reporter and says the office is dealing with it - "
            "nothing of what the office found, decided or did."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "The person who reported it.", "Asha Rao"),
            Variable("incident_reference", "The reference it was given.", "INC-2026-0042"),
            ORGANISATION,
        ),
        email_subject="{organisation}: your report {incident_reference}",
        email_body=(
            "{full_name}, thank you for your report {incident_reference}. The {organisation} "
            "Privacy Office has looked into it and is dealing with it.\n\n"
            "We will not write to you further about it unless we need to know more from you."
            + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="Whoever reported the incident, at the email address they proved.",
    ),
    Junction(
        key=Message.BREACH_TRANSFER_RECEIVED,
        title="An incident or breach was reassigned to your office",
        description=(
            "Sent to the officers of the office an incident or breach is reassigned to (0073). "
            "Its reference, who moved it and why. Its status and its clocks are unchanged by "
            "the move."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("breach_reference", "Its reference.", "BR-2026-0007"),
            Variable("from_office", "The office that reassigned it.", "DPO office"),
            Variable(
                "reason",
                "Why, in the reassigning officer's words.",
                "The data is of employees, held by HR.",
            ),
            Variable(
                "breach_url",
                "It, in the console.",
                "https://console.example.org/breaches/0e1f",
            ),
            ORGANISATION,
        ),
        email_subject="{breach_reference} was reassigned to your office",
        email_body=(
            "{breach_reference} was reassigned to your office by the {from_office}.\n\n"
            "Why: {reason}\n\n"
            "It comes as it stands: its status, its duties and their clocks have not moved, "
            "and any that are running are now yours.\n\n"
            "{breach_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="Every active officer of the office it was reassigned to, at their primary email.",
    ),
    Junction(
        key=Message.STAFF_ROLE_CHANGED,
        title="Your role has changed",
        description="Sent to a member of staff when an administrator changes their role.",
        group="Accounts",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "The member of staff.", "Meera Iyer"),
            Variable("old_role", "The role they had.", "Data Collection Owner"),
            Variable("new_role", "The role they have now.", "Data Collection Owner Admin"),
            ORGANISATION,
        ),
        email_subject="Your {organisation} console role is now {new_role}",
        email_body=(
            "{full_name}, your role in the {organisation} console has changed from {old_role} "
            "to {new_role}. Sign in again to see what it gives you." + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The member of staff whose role changed, at their primary email.",
    ),
    Junction(
        key=Message.STAFF_ACCESS_ENDED,
        title="Your console access has ended",
        description=(
            "Sent to a member of staff when an administrator ends their console access. Any "
            "consent or request they made as a person is unaffected."
        ),
        group="Accounts",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "The person.", "Meera Iyer"),
            ORGANISATION,
        ),
        email_subject="Your {organisation} console access has ended",
        email_body=(
            "{full_name}, your access to the {organisation} console has ended, and you can no "
            "longer sign in to it. Anything you gave or asked for as a person - a consent, a "
            "rights request - is unaffected, and stays in your portal account." + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The person whose console access ended, at their primary email.",
    ),
    Junction(
        key=Message.DELEGATION_ARRANGED,
        title="Cover arranged",
        description=(
            "Sent to both people when cover is arranged: the one away, and the colleague "
            "acting for them."
        ),
        group="Accounts",
        channels=EMAIL_ONLY,
        variables=(
            Variable("delegator_name", "The person being covered.", "Dee Pee"),
            Variable("delegate_name", "The colleague covering.", "Priya Menon"),
            Variable("role_title", "The role covered.", "Data Protection Officer"),
            Variable("starts_on", "When it starts.", "8 October 2026"),
            Variable("ends_on", "When it ends, or 'until it is ended'.", "15 October 2026"),
            ORGANISATION,
        ),
        email_subject="{delegate_name} covers {delegator_name} as {role_title}",
        email_body=(
            "{delegate_name} acts as {role_title} for {delegator_name} from {starts_on} to "
            "{ends_on}. Everything done under the cover is recorded as {delegate_name}'s, "
            "on behalf of {delegator_name}." + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The person being covered and the colleague covering, each at their primary email.",
    ),
    # ======================================================= 2026-11-20 additions
    # Every event the review of 2026-11-20 found nobody was told of. Each names
    # what happened and where to look, never a person's own words or data.
    # ----------------------------------------------------------- security
    Junction(
        key=Message.PASSWORD_CHANGED,
        title="Your password was changed",
        description=(
            "A security notice to a member of staff whose password was changed, reset or set "
            "for the first time. Every other session has already been ended."
        ),
        group="Security",
        channels=EMAIL_ONLY,
        variables=(
            FULL_NAME,
            Variable(
                "how",
                "How it changed, as a phrase.",
                "changed from your account page",
            ),
            WHEN,
            ORGANISATION,
        ),
        email_subject="Security notice: your {organisation} password was changed",
        email_body=(
            "Dear {full_name},\n\n"
            "The password on your {organisation} console account was {how} on {when}. "
            "For your protection, every other signed-in session has been ended.\n\n"
            "If you made this change, no further action is needed.\n\n"
            "If you did not, your account may be at risk. Reset your password straight away "
            'from the sign-in page ("Forgotten your password?") and inform the Privacy Office.'
        ),
        sms_body=None,
        to="The member of staff whose password changed, at their primary email.",
    ),
    Junction(
        key=Message.MFA_RESET,
        title="Your second sign-in step was reset",
        description=(
            "A security notice to a member of staff when an administrator resets their "
            "second sign-in step."
        ),
        group="Security",
        channels=EMAIL_ONLY,
        variables=(FULL_NAME, WHEN, ORGANISATION),
        email_subject="Security notice: your {organisation} sign-in step was reset",
        email_body=(
            "Dear {full_name},\n\n"
            "An administrator reset the second sign-in step on your {organisation} console "
            "account on {when}. Any sign-in code already sent to you no longer works; the "
            "next time you sign in, a new code will be sent to this address.\n\n"
            "If you did not ask for this, please inform the Privacy Office."
        ),
        sms_body=None,
        to="The member of staff whose second step was reset, at their primary email.",
    ),
    Junction(
        key=Message.ACCOUNT_LOCKED,
        title="Sign-in paused after failed attempts",
        description=(
            "A security notice to a member of staff when repeated wrong passwords pause "
            "sign-in to their account. Sent once per lockout."
        ),
        group="Security",
        channels=EMAIL_ONLY,
        variables=(
            FULL_NAME,
            Variable("failures", "How many attempts failed.", "5"),
            MINUTES_PAUSED,
            WHEN,
            ORGANISATION,
        ),
        email_subject="Security notice: sign-in to your {organisation} account is paused",
        email_body=(
            "Dear {full_name},\n\n"
            "After {failures} unsuccessful sign-in attempts, sign-in to your {organisation} "
            "console account was paused on {when} for {minutes} minutes.\n\n"
            "If these attempts were yours, wait and try again, or reset your password from "
            'the sign-in page ("Forgotten your password?").\n\n'
            "If they were not, somebody may be trying to guess your password. Your account "
            "is safe while it is paused; please inform the Privacy Office, and consider "
            "changing your password once you are signed in."
        ),
        sms_body=None,
        to="The member of staff whose account was paused, at their primary email.",
    ),
    Junction(
        key=Message.SESSIONS_REVOKED,
        title="You were signed out everywhere",
        description=(
            "A security notice to a member of staff when an administrator ends every one of "
            "their signed-in sessions."
        ),
        group="Security",
        channels=EMAIL_ONLY,
        variables=(FULL_NAME, WHEN, CONSOLE_URL, ORGANISATION),
        email_subject="Security notice: you were signed out of {organisation}",
        email_body=(
            "Dear {full_name},\n\n"
            "An administrator signed you out of every device and browser on {when}. To "
            "continue, sign in again: {console_url}\n\n"
            "If you were not expecting this, please contact the Privacy Office."
        ),
        sms_body=None,
        to="The member of staff who was signed out, at their primary email.",
    ),
    Junction(
        key=Message.CONTACT_CHANGED,
        title="A contact on your account changed",
        description=(
            "A security notice sent to the contacts already on an account when a mobile "
            "number or email address is added, replaced or removed. The new contact itself "
            "is never shown."
        ),
        group="Security",
        channels=BOTH,
        variables=(
            Variable(
                "change",
                "What changed, as a phrase.",
                "a mobile number was added to your account",
            ),
            Variable("actor", "Who made the change.", "you, from your account page"),
            WHEN,
            ORGANISATION,
        ),
        email_subject="Security notice: a contact on your {organisation} account changed",
        email_body=(
            "This is a security notice about your {organisation} account.\n\n"
            "On {when}, {change}. The change was made by {actor}. For your privacy, the "
            "new contact is not shown in this message.\n\n"
            "If you made this change, no action is needed.\n\n"
            "If you did not, please contact the Privacy Office straight away so that we can "
            "secure your account."
        ),
        sms_body=(
            "Security notice: a contact on your account changed on {when}. Not you? "
            "Contact us straight away. - {organisation}"
        ),
        to="Every confirmed contact already on the account other than the one that changed.",
    ),
    # ----------------------------------------------------------- accounts
    Junction(
        key=Message.STAFF_ACCESS_RESTORED,
        title="Your account is active again",
        description="Sent when an administrator reactivates an account.",
        group="Accounts",
        channels=EMAIL_ONLY,
        variables=(FULL_NAME, CONSOLE_URL, ORGANISATION),
        email_subject="Your {organisation} account is active again",
        email_body=(
            "Dear {full_name},\n\n"
            "An administrator has reactivated your {organisation} account. You can sign in "
            "again with your existing details: {console_url}\n\n"
            "If you were not expecting this, please inform the Privacy Office."
        ),
        sms_body=None,
        to="The person whose account was reactivated, at their primary email.",
    ),
    Junction(
        key=Message.DELEGATION_ENDED,
        title="Cover ended",
        description=(
            "Sent to both people when cover is ended early - by either of them or by an "
            "administrator."
        ),
        group="Accounts",
        channels=EMAIL_ONLY,
        variables=(
            Variable("delegator_name", "The person who was covered.", "Dee Pee"),
            Variable("delegate_name", "The colleague who was covering.", "Priya Menon"),
            Variable("role_title", "The role covered.", "Data Protection Officer"),
            Variable("ended_by", "Who ended it.", "Dee Pee"),
            WHEN,
            ORGANISATION,
        ),
        email_subject="Cover ended: {delegate_name} no longer covers {delegator_name}",
        email_body=(
            "The cover arranged for {delegator_name} as {role_title} was ended by {ended_by} "
            "on {when}.\n\n"
            "From now on {delegate_name} no longer acts for {delegator_name}, and the work "
            "returns to {delegator_name}. Anything done under the cover remains recorded as "
            "it was." + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The person who was covered and the colleague covering, each at their primary email.",
    ),
    # -------------------------------------------------- rights: principal side
    Junction(
        key=Message.NOMINEE_REQUEST_MADE,
        title="Your nominee made a request for you",
        description=(
            "Sent to the data principal when the nominee she appointed makes a rights request "
            "on her behalf. It is her safeguard against a nomination being misused."
        ),
        group="Rights",
        channels=BOTH,
        variables=(
            FULL_NAME,
            Variable("nominee_name", "The nominee.", "Ravi Kumar"),
            REQUEST_KIND,
            REFERENCE,
            Variable(
                "grounds",
                "What the nominee told us, as a phrase.",
                "you are unable to act for yourself",
            ),
            PORTAL_URL,
            ORGANISATION,
        ),
        email_subject="Your nominee has made a request on your behalf ({reference})",
        email_body=(
            "Dear {full_name},\n\n"
            "{nominee_name}, whom you appointed as your nominee, has made a {request_kind} "
            "on your behalf (reference {reference}). They have told us that {grounds}.\n\n"
            "Before acting on it, we will check the evidence they have provided.\n\n"
            "If you are able to read this and did not expect it, please contact the Privacy "
            "Office straight away, quoting {reference}. You can also review or revoke the "
            "nomination in your account: {portal_url}"
        ),
        sms_body=(
            "Your nominee {nominee_name} has made a {request_kind} for you, ref {reference}. "
            "Not expected? Contact us at once: {portal_url} - {organisation}"
        ),
        to="The data principal, at her primary contact.",
    ),
    Junction(
        key=Message.NOMINATION_DECLINED,
        title="Your nomination was declined",
        description="Sent to the data principal when the person she nominated declines.",
        group="Rights",
        channels=BOTH,
        variables=(
            FULL_NAME,
            Variable("nominee_name", "The person nominated.", "Ravi Kumar"),
            PORTAL_URL,
            ORGANISATION,
        ),
        email_subject="{nominee_name} has declined your nomination",
        email_body=(
            "Dear {full_name},\n\n"
            "{nominee_name} has declined to act as your nominee under the Digital Personal "
            "Data Protection Act, 2023, so the nomination is not in effect.\n\n"
            "If you wish, you may nominate somebody else from your account: {portal_url}"
            + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "{nominee_name} has declined your nomination, so it is not in effect. You may "
            "nominate someone else at {portal_url} - {organisation}"
        ),
        to="The data principal, at her primary contact.",
    ),
    Junction(
        key=Message.NOMINATION_REVOKED,
        title="A nomination was withdrawn",
        description="Sent to the nominee when the data principal revokes the nomination.",
        group="Rights",
        channels=BOTH,
        variables=(
            Variable("principal_name", "The person who nominated them.", "Asha Rao"),
            ORGANISATION,
        ),
        email_subject="{principal_name} has withdrawn your nomination",
        email_body=(
            "{principal_name} has withdrawn the nomination that appointed you to act for them "
            "under the Digital Personal Data Protection Act, 2023.\n\n"
            "You can no longer make requests on their behalf, and any reference or link we "
            "sent you for the nomination no longer works. No action is needed from you."
            + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "{principal_name} has withdrawn your nomination. You can no longer act for them; "
            "no action is needed. - {organisation}"
        ),
        to="The nominee, at every contact the principal recorded for them.",
    ),
    Junction(
        key=Message.RIGHTS_IN_PROGRESS,
        title="We are working on your request",
        description=(
            "Sent to the requester once the office has verified and classified the request "
            "and work on it has begun."
        ),
        group="Rights",
        channels=BOTH,
        variables=(
            REFERENCE,
            REQUEST_KIND,
            Variable("due_on", "The date we will respond by.", "5 November 2026"),
            PORTAL_URL,
            ORGANISATION,
        ),
        email_subject="Your {request_kind} ({reference}) is in progress",
        email_body=(
            "We have verified your {request_kind} (reference {reference}) and have started "
            "work on it.\n\n"
            "Where other teams or partners hold your data, we are asking them for it now. We "
            "will respond by {due_on}, and you can follow the request in your account: "
            "{portal_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Your {request_kind}, ref {reference}, is in progress. We will respond by "
            "{due_on}. Track it at {portal_url} - {organisation}"
        ),
        to="The requester, at the contact on file (a nominee's request: the nominee).",
    ),
    # ---------------------------------------------------- rights: office side
    Junction(
        key=Message.RIGHTS_REVIEWER_ASSIGNED,
        title="You are the reviewer of a grievance",
        description=(
            "Sent to the administrator named as the independent reviewer of a grievance about "
            "an office."
        ),
        group="Rights",
        channels=EMAIL_ONLY,
        variables=(FULL_NAME, REFERENCE, REQUEST_URL, ORGANISATION),
        email_subject="You are the reviewer of grievance {reference}",
        email_body=(
            "Dear {full_name},\n\n"
            "You have been named the independent reviewer of grievance {reference}. It "
            "concerns an office's own handling, so that office cannot review it.\n\n"
            "The grievance and its deadline are in the console:\n{request_url}"
        ),
        sms_body=None,
        to="The administrator named as reviewer, at their primary email.",
    ),
    Junction(
        key=Message.RIGHTS_OVERDUE_ESCALATION,
        title="Rights requests are overdue",
        description=(
            "The administrators' daily word, sent only when an office has rights requests "
            "past their due date."
        ),
        group="Rights",
        channels=EMAIL_ONLY,
        variables=(
            Variable("count", "How many requests are overdue.", "2"),
            Variable(
                "requests",
                "One line per overdue request: reference, office and how late.",
                "  - RR-2026-000042, DPO office: overdue by 3 days",
            ),
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="Escalation: {count} rights requests are overdue",
        email_body=(
            "The following rights requests are past the date by which the data principal was "
            "promised a response:\n\n{requests}\n\n"
            "The responsible office has been reminded. Late responses may be raised with the "
            "Data Protection Board of India, so please follow these up with the office "
            "concerned.\n\nThe queue is in the console: {console_url}/requests"
        ),
        sms_body=None,
        to="Every active administrator, at their primary email.",
    ),
    Junction(
        key=Message.RIGHTS_RETENTION_FLOOR_PASSED,
        title="Retained data may now be erased",
        description=(
            "Sent to an office's officers when items they kept back from an erasure, for a "
            "legal retention period, reach the end of that period."
        ),
        group="Rights",
        channels=EMAIL_ONLY,
        variables=(
            Variable("count", "How many items reached the end of their period.", "3"),
            Variable(
                "requests",
                "One line per request: reference and how many items.",
                "  - RR-2026-000042: 3 items",
            ),
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="{count} retained items may now be erased",
        email_body=(
            "The legal retention period has ended for {count} items that were kept back from "
            "erasure:\n\n{requests}\n\n"
            "There is no longer a reason recorded for keeping them. Please review each request "
            "and complete the erasure: {console_url}/requests"
        ),
        sms_body=None,
        to="Every active officer of the request's office, at their primary email.",
    ),
    # ----------------------------------------------------------- projects
    Junction(
        key=Message.PROCESSOR_REQUESTED,
        title="A collector is waiting for approval",
        description=(
            "Sent to the officers when an R&D User asks to add a processor to a project that is "
            "already under review or approved."
        ),
        group="Projects",
        channels=EMAIL_ONLY,
        variables=(
            PROJECT_NAME,
            PROCESSOR_NAME,
            Variable("requested_by", "Who asked.", "Asha Rao"),
            PROJECT_URL,
            ORGANISATION,
        ),
        email_subject="{processor_name} is waiting for approval on {project_name}",
        email_body=(
            "{requested_by} has asked to add {processor_name} as a collector on "
            "{project_name}.\n\n"
            "Nothing can be collected under {processor_name} until you approve it. Please "
            "review the request: {project_url}"
        ),
        sms_body=None,
        to="Every active officer of the project's office, at their primary email.",
    ),
    Junction(
        key=Message.PROCESSOR_DECIDED,
        title="Your collector request was decided",
        description="Sent to a project's owner when the office approves or refuses a processor.",
        group="Projects",
        channels=EMAIL_ONLY,
        variables=(
            FULL_NAME,
            PROJECT_NAME,
            PROCESSOR_NAME,
            Variable("decision", "approved, or not approved.", "approved"),
            Variable("reason", "The office's reason, or '-'.", "-"),
            PROJECT_URL,
            ORGANISATION,
        ),
        email_subject="{processor_name} was {decision} for {project_name}",
        email_body=(
            "Dear {full_name},\n\n"
            "Your request to add {processor_name} as a collector on {project_name} was "
            "{decision}.\n\nReason given: {reason}\n\n"
            "The project is in the console: {project_url}"
        ),
        sms_body=None,
        to="The R&D User who owns the project, at their primary email.",
    ),
    Junction(
        key=Message.REGISTRY_SUSPENDED,
        title="A collector or source your project uses was suspended",
        description=(
            "Sent to the owner and the collector of every project using a processor or a data "
            "source that has just been suspended."
        ),
        group="Projects",
        channels=EMAIL_ONLY,
        variables=(
            FULL_NAME,
            Variable("kind", "processor, or data source.", "processor"),
            Variable("name", "Its name.", "Acme Analytics Pvt Ltd"),
            PROJECT_NAME,
            PROJECT_URL,
            ORGANISATION,
        ),
        email_subject="{name} was suspended: {project_name} is affected",
        email_body=(
            "Dear {full_name},\n\n"
            "The {kind} {name} has been suspended in the {organisation} registry. "
            "{project_name} uses it, so no new data may be collected through it until it is "
            "reinstated or replaced.\n\n"
            "Please review the project and, if needed, arrange an alternative: {project_url}"
        ),
        sms_body=None,
        to="The owner and the Data Collection Owner of each affected project.",
    ),
    Junction(
        key=Message.SITE_DEACTIVATED,
        title="A collection site was deactivated",
        description=(
            "Sent to a project's owner and collector when one of its sites is deactivated and "
            "its consent links stop working."
        ),
        group="Projects",
        channels=EMAIL_ONLY,
        variables=(
            FULL_NAME,
            PROJECT_NAME,
            Variable("site_label", "The site.", "Pune clinic"),
            Variable("links_revoked", "How many live links stopped working.", "2"),
            PROJECT_URL,
            ORGANISATION,
        ),
        email_subject="{site_label} on {project_name} was deactivated",
        email_body=(
            "Dear {full_name},\n\n"
            "The collection site {site_label} on {project_name} has been deactivated. "
            "{links_revoked} consent link(s) for the project stopped working at the same "
            "time, so any field agent still holding one will need a new link.\n\n"
            "The project is in the console: {project_url}"
        ),
        sms_body=None,
        to="The owner and the Data Collection Owner of the project, at their primary email.",
    ),
    # ------------------------------------------------------------- consent
    Junction(
        key=Message.RND_WITHDRAWAL_NOTICE,
        title="Withdrawal notice to a project's team",
        description=(
            "Sent to a project's owner and collector when a participant withdraws consent on an "
            "R&D project, so that processing under the withdrawn purposes stops. Names the "
            "participant by reference only."
        ),
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            PROJECT_NAME,
            Variable("principal_ref", "The participant's principal ID.", "PR-7c3cbb28"),
            Variable("stopped", "The purposes withdrawn.", "Contact about follow-up sessions"),
            Variable("continuing", "The purposes still in force, or 'none'.", "Gait analysis"),
            Variable(
                "consent_reference",
                "The consent record's reference.",
                "7c3cbb28-4b74-4600-975c-a3d0cc169368",
            ),
            PROJECT_URL,
            ORGANISATION,
        ),
        email_subject="Consent withdrawn on {project_name} - stop processing for {principal_ref}",
        email_body=(
            "A participant ({principal_ref}) has withdrawn consent on {project_name}.\n\n"
            "Withdrawn: {stopped}\nStill in force: {continuing}\n\n"
            "Please stop processing their data under the withdrawn purposes. Withdrawal does "
            "not by itself erase data already collected; any erasure will reach you separately "
            "as a rights request.\n\n"
            "Consent record: {consent_reference}\nProject: {project_url}"
        ),
        sms_body=None,
        to="The R&D User who owns the project and its Data Collection Owner.",
    ),
    Junction(
        key=Message.RETENTION_LAPSED,
        title="Consent validity ran out",
        description=(
            "The nightly word to an office's officers when consent for some purposes has "
            "reached the end of its validity and the data held under it was quarantined or "
            "marked for erasure."
        ),
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            Variable("quarantined", "How many holdings were quarantined.", "12"),
            Variable("erase_due", "How many holdings are due for erasure.", "3"),
            Variable("purposes", "The purposes concerned.", "GAIT-01, FOLLOWUP-02"),
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="Consent validity ran out for {purposes}",
        email_body=(
            "Consent for the following purposes has reached the end of its validity period: "
            "{purposes}.\n\n"
            "Quarantined: {quarantined} holding(s)\nDue for erasure: {erase_due} holding(s)\n\n"
            "Data held under an expired consent may no longer be processed. Please review the "
            "holdings due for erasure and arrange it: {console_url}"
        ),
        sms_body=None,
        to="Every active officer of the purposes' office, at their primary email.",
    ),
    Junction(
        key=Message.RETENTION_ACTION_ASKED,
        title="Asked to act on a retention review",
        description=(
            "To each person responsible in a retention review - the project's DCO Admin or "
            "the activity's HR PoC, and each processor's respondent with a console login: "
            "what is asked of them, for how many people, and by when."
        ),
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            Variable("full_name", "Who is asked.", "Arjun Reddy"),
            Variable("reference", "The review's reference.", "RET-2027-03-0012-0004"),
            Variable("project_name", "The project or HR activity.", "Gait study, Pune"),
            Variable("purpose_name", "The purpose.", "Follow-up contact"),
            Variable("people", "How many people's data it covers.", "214"),
            Variable("ask", "What they are asked, in a sentence.", "Erase or anonymise the data."),
            Variable("due_date", "When the answer is due.", "26 December 2026"),
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="Retention review {reference}: action needed by {due_date}",
        email_body=(
            "Dear {full_name},\n\n"
            "Retention review {reference} - {project_name}, purpose {purpose_name} - "
            "covers {people} people.\n\n{ask}\n\n"
            "Please answer by {due_date} under Retention actions in the console: "
            "{console_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The person responsible, at their primary email.",
    ),
    Junction(
        key=Message.RETENTION_ACTION_ANSWERED,
        title="A retention action was answered",
        description="To the office's officers when somebody answers a retention action.",
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            Variable("reference", "The review's reference.", "RET-2027-03-0012-0004"),
            Variable("label", "Who answered: a person or a processor.", "Acme Labs"),
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="Retention review {reference}: {label} answered",
        email_body=(
            "{label} has answered its action on retention review {reference}. "
            "Please review the answer and accept it or send it back: {console_url}"
        ),
        sms_body=None,
        to="Every active officer of the review's office.",
    ),
    Junction(
        key=Message.RETENTION_ACTION_SENT_BACK,
        title="A retention answer was sent back",
        description="To the person who answered, when the office sends the answer back.",
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            Variable("reference", "The review's reference.", "RET-2027-03-0012-0004"),
            Variable("reason", "What the office says is missing.", "Name the systems erased."),
            Variable("due_date", "The new date.", "2 January 2027"),
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="Retention review {reference}: your answer was sent back",
        email_body=(
            "Your answer on retention review {reference} was sent back:\n\n{reason}\n\n"
            "Please answer again by {due_date}: {console_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The person who answered, at their primary email.",
    ),
    Junction(
        key=Message.RETENTION_REVIEW_REMINDER,
        title="A retention review is coming due",
        description=(
            "At each reminder the administrator set (90, 30 and 7 days by default): to the "
            "office's officers, and to the project's owner."
        ),
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            Variable("kind", "What is coming: in words.", "Data must be erased"),
            Variable("reference", "The review's reference.", "RET-2027-03-0012-0004"),
            Variable("project_name", "The project or HR activity.", "Gait study, Pune"),
            Variable("purpose_name", "The purpose.", "Follow-up contact"),
            Variable("people", "How many people.", "214"),
            Variable("days_left", "Days until the first falls due.", "30"),
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="{kind} in {days_left} days: {reference}",
        email_body=(
            "{kind} for {people} people in {days_left} days - {project_name}, purpose "
            "{purpose_name} (review {reference}).\n\nSee the review: {console_url}"
        ),
        sms_body=None,
        to="Every active officer of the review's office, and the project's owner.",
    ),
    Junction(
        key=Message.RETENTION_ACTION_OVERDUE,
        title="A retention action is overdue",
        description="To the one asked, once, when the date for their answer passes.",
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            Variable("reference", "The review's reference.", "RET-2027-03-0012-0004"),
            Variable("due_date", "The date that passed.", "26 December 2026"),
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="Overdue: retention review {reference}",
        email_body=(
            "Your answer on retention review {reference} was due on {due_date}. "
            "Please answer now: {console_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The one asked, at their primary email.",
    ),
    Junction(
        key=Message.RETENTION_ACTION_ESCALATED,
        title="A retention action is long overdue",
        description=(
            "To the office's officers when an action is still unanswered the number of days "
            "the administrator set after its date (14 by default)."
        ),
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            Variable("reference", "The review's reference.", "RET-2027-03-0012-0004"),
            Variable("label", "Who has not answered.", "Acme Labs"),
            Variable("due_date", "When it was due.", "26 December 2026"),
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="Escalated: {label} has not answered {reference}",
        email_body=(
            "{label} has not answered its action on retention review {reference}, due "
            "{due_date}. Data that should have been erased may still be held.\n\n"
            "See the review: {console_url}"
        ),
        sms_body=None,
        to="Every active officer of the review's office.",
    ),
    Junction(
        key=Message.RETENTION_ERASURE_NOTICE,
        title="Your data is to be erased",
        description=(
            "To a person before the data held under a consent that ended is erased, where "
            "the purpose asks for it (on by default; set per purpose)."
        ),
        group="Consent",
        channels=BOTH,
        variables=(
            Variable("project_name", "The project or activity.", "Gait study, Pune"),
            Variable("purpose_name", "The purpose.", "Follow-up contact"),
            Variable("erase_date", "When it falls due.", "28 November 2026"),
            ORGANISATION,
        ),
        email_subject="Your data for {project_name} will be erased",
        email_body=(
            "Your consent for {purpose_name} in {project_name} has ended, and the period "
            "for which your data may be kept runs out on {erase_date}. From then it will be "
            "erased, or anonymised where it cannot be erased.\n\n"
            "If you wish to consent again before then, contact us. You can see your consents "
            "and your rights on your account." + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Your data for {purpose_name} in {project_name} will be erased from "
            "{erase_date}, as your consent has ended. - {organisation}"
        ),
        to="The person, at the contact her receipts go to.",
    ),
    Junction(
        key=Message.RETENTION_RECONSENT_INVITE,
        title="Invitation to consent again",
        description=(
            "To a person whose consent for a purpose is running out, on a project still "
            "running, once its owner confirmed and the office accepted."
        ),
        group="Consent",
        channels=BOTH,
        variables=(
            Variable("project_name", "The project or activity.", "Gait study, Pune"),
            Variable("purpose_name", "The purpose.", "Follow-up contact"),
            Variable("end_date", "When the consent ends.", "28 December 2026"),
            Variable(
                "link_url", "The project's consent link.", "https://portal.example.org/c/9xK2…"
            ),
            ORGANISATION,
        ),
        email_subject="Your consent for {project_name} ends on {end_date}",
        email_body=(
            "Your consent for {purpose_name} in {project_name} ends on {end_date}. "
            "If you wish to continue, read the notice and decide here:\n{link_url}\n\n"
            "If you do nothing, it simply ends; you can see your consents on your account."
            + _SIGN_OFF_EMAIL
        ),
        sms_body=(
            "Your consent for {purpose_name} in {project_name} ends on {end_date}. "
            "To continue, decide here: {link_url} - {organisation}"
        ),
        to="The person, at the contact her receipts go to.",
    ),
    Junction(
        key=Message.RETENTION_ACTION_LINK,
        title="Asked to act on a retention review (by link)",
        description=(
            "To a processor's respondent with no console login: what is asked, and the link "
            "to answer on. Opening it asks for a code sent to this same address. Sent again "
            "when the answer is sent back or overdue."
        ),
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            Variable("label", "The processor asked.", "Acme Labs"),
            Variable("reference", "The review's reference.", "RET-2027-03-0012-0004"),
            Variable("project_name", "The project or activity.", "Gait study, Pune"),
            Variable("purpose_name", "The purpose.", "Follow-up contact"),
            Variable("people", "How many people's data it covers.", "214"),
            Variable("due_date", "When the answer is due.", "26 December 2026"),
            Variable(
                "note",
                "Why it is sent again, if it is: sent back, or overdue.",
                "This was due and has not been answered yet.",
            ),
            Variable("link_url", "Where to answer.", "https://portal.example.org/retention/9xK2…"),
            ORGANISATION,
        ),
        email_subject="Retention review {reference}: please confirm erasure by {due_date}",
        email_body=(
            "{organisation} asks {label} to act on retention review {reference} - "
            "{project_name}, purpose {purpose_name}, covering {people} people.\n\n"
            "The period for which their data may be kept has run out. Please erase it, "
            "or anonymise it or keep it with the reason, and confirm by {due_date}.\n\n"
            "{note}"
            "Answer here (a code will be sent to this address): {link_url}" + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The processor's respondent, at the contact recorded for them.",
    ),
    Junction(
        key=Message.RETENTION_LINK_CODE,
        title="Code to open a retention action",
        description=(
            "Proves that whoever opened a retention action's link reads the address it was "
            "sent to, before the action is shown (ADR 0047). Email only."
        ),
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(CODE, MINUTES, REFERENCE, ORGANISATION),
        email_subject="{code} is your code for retention review {reference}",
        email_body=(
            "Your code is:\n\n    {code}\n\n"
            "Enter it on the review's page to open it. It expires in {minutes} minutes and "
            "works once. If you did not open the link, you can ignore this email."
            + _DO_NOT_SHARE
            + _SIGN_OFF_EMAIL
        ),
        sms_body=None,
        to="The address the retention action's link was sent to.",
    ),
    Junction(
        key=Message.HR_TEMPLATE_VERSION_DECIDED,
        title="A consent template version changed",
        description=(
            "Sent to the HR PoCs of a category when Legal approves or retires a version of its "
            "consent template."
        ),
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            FULL_NAME,
            Variable("template_name", "The template and its version.", "Background check v3"),
            Variable("decision", "approved, or retired.", "approved"),
            Variable(
                "next_step",
                "What it means for their activities.",
                "You may now move your activities to this version.",
            ),
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="{template_name} was {decision}",
        email_body=(
            "Dear {full_name},\n\n"
            "Legal has {decision} {template_name}. {next_step}\n\n"
            "Your activities are in the console: {console_url}/hr-activities"
        ),
        sms_body=None,
        to="Every active HR PoC assigned to a category the template serves.",
    ),
    Junction(
        key=Message.HR_RESPONDENT_CHANGED,
        title="You were added to or removed from an HR category",
        description=(
            "Sent to a person when Legal adds or removes them as a respondent of an HR "
            "category - one of the people told to stop processing when consent is withdrawn."
        ),
        group="Consent",
        channels=EMAIL_ONLY,
        variables=(
            FULL_NAME,
            Variable("category_name", "The HR category.", "Background verification"),
            Variable("change", "added as, or removed as.", "added as"),
            ORGANISATION,
        ),
        email_subject="You were {change} a respondent for {category_name}",
        email_body=(
            "Dear {full_name},\n\n"
            "Legal has {change} a respondent for the HR category {category_name}.\n\n"
            "Respondents are told when a participant withdraws consent, and must then stop "
            "processing their data under the withdrawn purposes. If you think this is a "
            "mistake, please contact the Legal office."
        ),
        sms_body=None,
        to="The person added or removed, at their primary email.",
    ),
    # -------------------------------------------------------------- breach
    Junction(
        key=Message.BREACH_TICKET_MESSAGE,
        title="A new message on your ticket",
        description=(
            "Sent to a breach ticket's holder when the Privacy Office writes on the ticket. "
            "Names no breach (BD-18): the message is read in the console."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            Variable("holder_name", "The ticket's holder.", "Nikhil Joshi"),
            TICKETS_URL,
            ORGANISATION,
        ),
        email_subject="A new message from the {organisation} Privacy Office on your ticket",
        email_body=(
            "Dear {holder_name},\n\n"
            "The Privacy Office has written on a ticket you hold. For confidentiality the "
            "message is not repeated here; please sign in to read it and reply:\n{tickets_url}"
        ),
        sms_body=None,
        to="The member of staff holding the breach ticket, at their primary email.",
    ),
    Junction(
        key=Message.BREACH_TICKET_HOLDER_REPLIED,
        title="A ticket holder wrote on a breach ticket",
        description="Sent to the breach office's officers when a ticket's holder writes on it.",
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            BREACH_REFERENCE,
            Variable("holder_name", "Who wrote.", "Nikhil Joshi"),
            BREACH_URL,
            ORGANISATION,
        ),
        email_subject="{breach_reference}: {holder_name} wrote on their ticket",
        email_body=(
            "{holder_name} has written on their ticket for {breach_reference}.\n\n"
            "Read and reply in the console: {breach_url}"
        ),
        sms_body=None,
        to="Every active officer of the breach's office, at their primary email.",
    ),
    Junction(
        key=Message.BREACH_RECORDED,
        title="A breach was recorded or confirmed",
        description=(
            "Sent to the officers of the breach's office when an incident is recorded in the "
            "console, or confirmed as a personal data breach - the moment its duties start."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            BREACH_REFERENCE,
            Variable(
                "what",
                "What happened, as a phrase.",
                "was confirmed as a personal data breach",
            ),
            Variable("actor", "Who did it.", "Dee Pee"),
            BREACH_URL,
            ORGANISATION,
        ),
        email_subject="{breach_reference} {what}",
        email_body=(
            "{breach_reference} {what} by {actor}.\n\n"
            "Its duties and their deadlines are in the console: {breach_url}"
        ),
        sms_body=None,
        to="Every active officer of the breach's office, at their primary email.",
    ),
    Junction(
        key=Message.BREACH_DUTY_CHANGED,
        title="A breach duty changed",
        description=(
            "Sent to the officers of the breach's office when a duty's clock changes: CERT-In "
            "reporting marked or set aside, or a report deadline extended."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            BREACH_REFERENCE,
            Variable("change", "What changed.", "the 72-hour report was extended"),
            Variable("actor", "Who changed it.", "Dee Pee"),
            BREACH_URL,
            ORGANISATION,
        ),
        email_subject="{breach_reference}: {change}",
        email_body=(
            "On {breach_reference}, {change} by {actor}.\n\n"
            "The duties and their deadlines are in the console: {breach_url}"
        ),
        sms_body=None,
        to="Every active officer of the breach's office, at their primary email.",
    ),
    Junction(
        key=Message.BREACH_REPORT_UNDELIVERED,
        title="A breach report email was not delivered",
        description=(
            "Sent to the breach office's officers when a report to the organisation's board, "
            "or for the regulator, could not be delivered to one of its addresses."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(
            BREACH_REFERENCE,
            Variable("report_title", "The report.", "72-hour report to the Board"),
            Variable("error", "What the mail server said, or '-'.", "mailbox unavailable"),
            BREACH_URL,
            ORGANISATION,
        ),
        email_subject="Not delivered: {report_title} for {breach_reference}",
        email_body=(
            "The {report_title} for {breach_reference} could not be delivered to one of its "
            "addresses after every retry.\n\nReason given: {error}\n\n"
            "The duty may not be met until it reaches everybody. Check the address and send "
            "it again from the console: {breach_url}"
        ),
        sms_body=None,
        to="Every active officer of the breach's office, at their primary email.",
    ),
    Junction(
        key=Message.BREACH_NOTICES_UNDELIVERED,
        title="Some breach notices were not delivered",
        description=(
            "Sent to the breach office's officers, at most once every six hours per breach, "
            "when notices to affected people fail after every retry."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(BREACH_REFERENCE, BREACH_URL, ORGANISATION),
        email_subject="Some breach notices for {breach_reference} were not delivered",
        email_body=(
            "One or more notices to people affected by {breach_reference} could not be "
            "delivered after every retry.\n\n"
            "The duty to inform them is not met for those people. Review the failed contacts "
            "and resend or reach them another way: {breach_url}"
        ),
        sms_body=None,
        to="Every active officer of the breach's office, at their primary email.",
    ),
    Junction(
        key=Message.TEMPORARY_ACCESS_ENDED,
        title="Your temporary access has ended",
        description=(
            "Sent to somebody given a temporary login for a breach ticket when that access ends."
        ),
        group="Breach",
        channels=EMAIL_ONLY,
        variables=(FULL_NAME, ORGANISATION),
        email_subject="Your temporary {organisation} access has ended",
        email_body=(
            "Dear {full_name},\n\n"
            "The temporary console access you were given to help the Privacy Office has ended, "
            "and you can no longer sign in with it. Thank you for your help.\n\n"
            "If you are asked to help again, a new invitation will be sent to this address."
        ),
        sms_body=None,
        to="The person whose temporary login ended, at the work email it was given to.",
    ),
    Junction(
        key=Message.BREACH_NOTICE_CODE,
        title="Code to open a breach notice",
        description=(
            "Proves that whoever opened the link in a breach notice's text holds the mobile "
            "it was sent to, before the notice is shown (2026-11-20). SMS only."
        ),
        group="Breach",
        channels=(Channel.SMS,),
        variables=(CODE, MINUTES, BREACH_REFERENCE, ORGANISATION),
        email_subject=None,
        email_body=None,
        sms_body=(
            "Your OTP to open the notice {breach_reference} is {code}. It is valid for "
            "{minutes} minutes. Do not share it with anyone. - {organisation}"
        ),
        to="The person the notice was sent to, at the mobile in the breach's list.",
    ),
    Junction(
        key=Message.REPORT_READY,
        title="A scheduled report",
        description=(
            "A report made on a schedule (ADR 0045), mailed to each active account of the roles "
            "the schedule names - only roles that may read it - with the report attached."
        ),
        group="Reports",
        channels=EMAIL_ONLY,
        variables=(
            Variable("report_title", "The report.", "Management scorecard - October 2026"),
            Variable("period", "The period it covers.", "October 2026"),
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="{report_title}",
        email_body=(
            "Your scheduled report, {report_title}, for {period}, is attached.\n\n"
            "It is also kept under Analytics, Reports, in the console: {console_url}/analytics"
            "?tab=reports\n\n"
            "Please treat it as confidential and do not forward it outside the people it is "
            "meant for."
        ),
        sms_body=None,
        to="Each active account of the roles the schedule names.",
        attachment="The report, as made: PDF, Excel or CSV.",
    ),
    # ----------------------------------------------------------- oversight
    Junction(
        key=Message.AUDIT_CHAIN_BROKEN,
        title="The audit trail failed its integrity check",
        description=(
            "Sent to every administrator and officer when the nightly check finds the audit "
            "trail's hash chain broken - a sign that a record may have been altered."
        ),
        group="Oversight",
        channels=EMAIL_ONLY,
        variables=(
            Variable("position", "Where the chain first breaks.", "entry 104233"),
            WHEN,
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="Urgent: the {organisation} audit trail failed its integrity check",
        email_body=(
            "The integrity check of the audit trail on {when} found the chain broken at "
            "{position}.\n\n"
            "This can mean that a record was altered or removed outside the platform. Please "
            "treat it as a possible security incident: preserve the database as it is, verify "
            "the trail from the console and inform your security team.\n\n"
            "Audit trail: {console_url}/audit"
        ),
        sms_body=None,
        to="Every active administrator, Data Protection Officer and Legal PoC.",
    ),
    Junction(
        key=Message.DATAVAULT_PROBLEM,
        title="DataVault did not take an instruction",
        description=(
            "Sent to the administrators and the office's officers when DataVault refuses or "
            "fails an erasure, or a consent change cannot be delivered to it. Said once a day "
            "per instruction."
        ),
        group="Oversight",
        channels=EMAIL_ONLY,
        variables=(
            Variable("what", "What did not go through.", "An erasure for request RR-2026-000042"),
            Variable("failure", "What DataVault said.", "status_422"),
            WHEN,
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="DataVault did not complete an instruction",
        email_body=(
            "{what} did not go through to DataVault on {when}.\n\nReason: {failure}\n\n"
            "Until it does, data in DataVault may still be held or processed against the "
            "person's wishes. Please check the DataVault connection and the instruction in the "
            "console: {console_url}"
        ),
        sms_body=None,
        to="Every active administrator, and the officers of the office concerned.",
    ),
    Junction(
        key=Message.SETTINGS_CHANGED,
        title="A platform setting was changed",
        description=(
            "Sent to the administrators and officers when a sensitive setting changes: the "
            "DataVault connection, the portal address, breach settings, or a message template "
            "or its copies. The one who changed it is told as well, so a change nobody made is "
            "noticed."
        ),
        group="Oversight",
        channels=EMAIL_ONLY,
        variables=(
            Variable("setting", "What changed.", "the DataVault connection"),
            Variable("actor", "Who changed it.", "Dee Pee (Administrator)"),
            WHEN,
            CONSOLE_URL,
            ORGANISATION,
        ),
        email_subject="{organisation}: {setting} was changed",
        email_body=(
            "{actor} changed {setting} on {when}.\n\n"
            "If you expected this, no action is needed. If not, review the change in the audit "
            "trail and inform your administrator: {console_url}/audit"
        ),
        sms_body=None,
        to="Every active administrator and officer, the one who made the change included.",
    ),
)

JUNCTIONS: Final[dict[str, Junction]] = {j.key.value: j for j in CATALOGUE}

#: Messages the office may copy to somebody else by email (2026-10-08) -
#: in Message templates, up to five addresses each. Only work between the
#: office and its staff or holders. Never a message that carries a code or a
#: link (a copy would hand the key to somebody else), and never one written to
#: a data principal about herself (a copy would be a disclosure of her data).
COPYABLE: Final[frozenset[Message]] = frozenset(
    {
        Message.RETENTION_ACTION_ASKED,
        Message.RETENTION_ACTION_ANSWERED,
        Message.RETENTION_REVIEW_REMINDER,
        Message.RETENTION_ACTION_ESCALATED,
        Message.HOLDER_INSTRUCTION,
        Message.TICKET_REMINDER,
        Message.TICKET_MESSAGE,
        Message.BREACH_TICKET_WAITING,
        Message.PROJECT_SUBMITTED,
        Message.PROJECT_APPROVED,
        Message.PROJECT_SENT_BACK,
        Message.PROJECT_CLOSED,
        Message.PROJECT_COLLECTOR_ASSIGNED,
        Message.RIGHTS_REQUEST_RECEIVED,
        Message.RIGHTS_DUE_DIGEST,
        Message.RIGHTS_TRANSFER_RECEIVED,
        Message.RIGHTS_GRIEVANCE_ABOUT_DPO,
        Message.BREACH_DUTY_DUE,
        Message.BREACH_TICKET_RETURNED,
        Message.BREACH_TICKET_DATE_CHANGED,
        Message.INCIDENT_REPORTED,
        Message.INCIDENT_REPORT_ESCALATED,
        Message.BREACH_TRANSFER_RECEIVED,
        Message.STAFF_ROLE_CHANGED,
        Message.STAFF_ACCESS_ENDED,
        Message.DELEGATION_ARRANGED,
        Message.HR_WITHDRAWAL_NOTICE,
        # 2026-11-20: the work between the office and its staff that the
        # review added. Never a security notice to one person about their own
        # account, never one to a data principal or a nominee.
        Message.STAFF_ACCESS_RESTORED,
        Message.DELEGATION_ENDED,
        Message.RIGHTS_REVIEWER_ASSIGNED,
        Message.RIGHTS_OVERDUE_ESCALATION,
        Message.RIGHTS_RETENTION_FLOOR_PASSED,
        Message.PROCESSOR_REQUESTED,
        Message.PROCESSOR_DECIDED,
        Message.REGISTRY_SUSPENDED,
        Message.SITE_DEACTIVATED,
        Message.RND_WITHDRAWAL_NOTICE,
        Message.RETENTION_LAPSED,
        Message.HR_TEMPLATE_VERSION_DECIDED,
        Message.HR_RESPONDENT_CHANGED,
        Message.BREACH_TICKET_MESSAGE,
        Message.BREACH_TICKET_HOLDER_REPLIED,
        Message.BREACH_RECORDED,
        Message.BREACH_DUTY_CHANGED,
        Message.BREACH_REPORT_UNDELIVERED,
        Message.BREACH_NOTICES_UNDELIVERED,
        Message.AUDIT_CHAIN_BROKEN,
        Message.DATAVAULT_PROBLEM,
    }
)

#: Who may change a message's words, by role value (2026-11-20). Strings, not
#: `Role`, so that this module stays data with no import of the permission
#: table; `tests/unit/core/test_messages.py` holds them to `Role`.
EDITORS: Final[frozenset[str]] = frozenset({"admin", "dpo"})
LEGAL_EDITORS: Final[frozenset[str]] = EDITORS | {"legal"}

#: The messages whose words are the Legal office's as well as the DPO's and
#: the administrator's: what a person is told about her rights and how they
#: were handled, a breach that may affect her, a nomination, a withdrawal and
#: its consequences, a report to the organisation's board, and the HR track
#: Legal governs. Everything else - codes, staff alerts, security notices - is
#: kept by the administrator and the DPO.
LEGAL_REVIEWED: Final[frozenset[Message]] = frozenset(
    {
        Message.RETENTION_ERASURE_NOTICE,
        Message.RETENTION_RECONSENT_INVITE,
        Message.CONSENT_RECEIPT,
        Message.WITHDRAWAL_CONFIRMATION,
        Message.HR_RECONSENT_REQUEST,
        Message.HR_WITHDRAWAL_NOTICE,
        Message.RND_WITHDRAWAL_NOTICE,
        Message.RETENTION_LAPSED,
        Message.HR_TEMPLATE_VERSION_DECIDED,
        Message.HR_RESPONDENT_CHANGED,
        Message.RIGHTS_ACKNOWLEDGEMENT,
        Message.RIGHTS_IN_PROGRESS,
        Message.RIGHTS_RESPONSE_READY,
        Message.RIGHTS_RESPONSE,
        Message.RIGHTS_CLOSED,
        Message.RIGHTS_RETENTION_FLOOR_PASSED,
        Message.RIGHTS_OVERDUE_ESCALATION,
        Message.NOMINATION_INVITATION,
        Message.NOMINATION_ACCEPTED,
        Message.NOMINATION_DECLINED,
        Message.NOMINATION_REVOKED,
        Message.NOMINEE_REQUEST_MADE,
        Message.BREACH_NOTICE,
        Message.BREACH_NOTICE_DIRECT,
        Message.BREACH_BOARD_REPORT,
        Message.BREACH_REPORT_FINALISED,
        Message.INCIDENT_REPORT_RECEIVED,
        Message.INCIDENT_REPORT_ACKNOWLEDGED,
    }
)

#: Messages that may carry files by email (2026-10-08), and only ever files
#: the recipient already owns: her own consent record, or a file the office
#: put on a ticket's thread for that ticket's holder, or the report written
#: for the organisation's board.
ATTACHABLE: Final[frozenset[Message]] = frozenset(
    {
        Message.CONSENT_RECEIPT,
        Message.TICKET_MESSAGE,
        Message.BREACH_BOARD_REPORT,
        Message.BREACH_REPORT_FINALISED,
        # A scheduled report, to the roles that may read it (ADR 0045).
        Message.REPORT_READY,
    }
)

#: Bounds a template must fit within. Three SMS segments is the most anyone
#: should be asked to read on a lock screen; the email limits are generous.
MAX_SUBJECT_CHARS: Final = 200
MAX_EMAIL_BODY_CHARS: Final = 6000
MAX_SMS_BODY_CHARS: Final = 480


def junction(key: Message | str) -> Junction:
    return JUNCTIONS[Message(key).value]


# ---------------------------------------------------------------- rendering
class _Safe(dict[str, Any]):
    """A placeholder the template names but the caller did not supply is
    rendered as written, never as a crash: a stale template must not stop a
    sign-in code."""

    def __missing__(self, key: str) -> str:
        return "{" + key + "}"


def render_text(template: str, variables: Mapping[str, Any]) -> str:
    values = _Safe({k: ("" if v is None else v) for k, v in variables.items()})
    try:
        return template.format_map(values)
    except (ValueError, KeyError, IndexError):
        # A template that cannot be parsed at all - which validation on save
        # prevents - is still better sent as it is than not sent.
        return template


def placeholders(template: str) -> set[str]:
    """The variable names a template uses. Raises ValueError for a malformed one.

    Only plain `{name}` placeholders are allowed. A format spec or a conversion
    (`{code:>10}`, `{name!r}`) would let a template reach into a value's
    formatting, and nothing here needs that.
    """
    names: set[str] = set()
    for _literal, field_name, spec, conversion in Formatter().parse(template):
        if field_name is None:
            continue
        if field_name == "" or spec or conversion or not field_name.isidentifier():
            shown = (
                field_name + ("!" + conversion if conversion else "") + (":" + spec if spec else "")
            )
            raise ValueError(f"only plain {{name}} placeholders are allowed, not {{{shown}}}")
        names.add(field_name)
    return names


def check_template(
    key: Message | str, channel: Channel | str, subject: str | None, body: str
) -> list[str]:
    """Why a template cannot be saved, as sentences; empty when it can."""
    j = junction(key)
    ch = Channel(channel)
    problems: list[str] = []
    if ch not in j.channels:
        problems.append(f"'{j.title}' is not sent by {ch.value}")
        return problems
    allowed = ", ".join("{" + v.name + "}" for v in j.variables)

    if ch is Channel.EMAIL:
        if not subject or not subject.strip():
            problems.append("an email needs a subject")
        elif len(subject) > MAX_SUBJECT_CHARS:
            problems.append(f"the subject must fit in {MAX_SUBJECT_CHARS} characters")
        elif "\n" in subject:
            problems.append("a subject is one line")
        if len(body) > MAX_EMAIL_BODY_CHARS:
            problems.append(f"the body must fit in {MAX_EMAIL_BODY_CHARS} characters")
    else:
        if subject:
            problems.append("an SMS has no subject")
        if len(body) > MAX_SMS_BODY_CHARS:
            problems.append(f"an SMS must fit in {MAX_SMS_BODY_CHARS} characters (three segments)")
    if not body.strip():
        problems.append("the body cannot be empty")

    for label, text in (("subject", subject or ""), ("body", body)):
        try:
            used = placeholders(text)
        except ValueError as exc:
            problems.append(f"the {label} is malformed: {exc}")
            continue
        unknown = sorted(used - j.variable_names)
        if unknown:
            problems.append(
                f"the {label} uses {', '.join('{' + u + '}' for u in unknown)}, which this "
                f"message does not provide; it can use {allowed}"
            )
    return problems
