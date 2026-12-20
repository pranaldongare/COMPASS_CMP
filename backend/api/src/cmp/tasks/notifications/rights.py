"""Messages about a rights request.

Every one goes through a junction in `cmp.core.messages`, so the set can be
reviewed and reworded together: an acknowledgement, a verification code,
"your response is ready", the response, a closure with its reasons, the
nomination messages, and the tickets to holders. The codes ride the
high-priority queue with the other one-time codes; the rest are courtesy
messages that must not fail the request that queued them, which is why the
service dispatches them as optional.

What stays here is the arithmetic a template should not have to do: turning
an outcome into a sentence, a day count into "due in 3 days", an optional
window into a clause or nothing.
"""

from __future__ import annotations

from typing import Any

from celery import shared_task

from cmp.core.config import settings
from cmp.core.errors import DatabaseUnavailable
from cmp.core.messages import Message
from cmp.core.portal_address import portal_base
from cmp.infrastructure.dkms.client import DkmsUnavailable
from cmp.infrastructure.email import Attachment
from cmp.infrastructure.messaging import deliver

RETRY_KW: dict[str, Any] = {
    # `DkmsUnavailable` among them: every message opens a sealed recipient
    # before it can be addressed, so a key service that blinks would
    # otherwise lose the code outright rather than send it a moment later.
    "autoretry_for": (ConnectionError, TimeoutError, OSError, DkmsUnavailable, DatabaseUnavailable),
    "retry_backoff": 5,
    "retry_backoff_max": 300,
    "retry_jitter": True,
    "max_retries": 5,
    "acks_late": True,
}

_RIGHT_NAMES = {
    "access": "access request",
    "correction": "correction request",
    "erasure": "erasure request",
    "grievance": "grievance",
}

_RESPONSE_HEADLINES = {
    "complete": "Our response to your request is complete.",
    # Partial for either reason: a party has not returned what it holds, or
    # something asked for has not been carried out yet (S2-02). Both are named.
    "partial": (
        "Our response to your request is partial: not everything you asked for has been "
        "done or returned yet, and what remains is named below."
    ),
    "no_records": (
        "No party beyond the platform itself holds records about you. What the platform "
        "holds is set out below in full."
    ),
}

#: The outcome in a few words, for a text: a value in a registered SMS
#: template is at most 40 characters (TRAI DLT, 2026-12-07).
_RESPONSE_OUTCOMES = {
    "complete": "complete",
    "partial": "partial, the rest to follow",
    "no_records": "no records beyond the platform's",
}

_CLOSED_OUTCOMES = {
    "refused": "not accepted as a rights request",
    "reclassified_withdrawal": "handled as a consent withdrawal",
    "not_verified": "identity could not be verified",
    "upheld": "grievance upheld",
    "not_upheld": "grievance not upheld",
}

_CLOSED_HEADLINES = {
    "refused": "we are not able to act on it as a rights request",
    "reclassified_withdrawal": "it has been handled as a withdrawal of consent",
    "not_verified": "we could not verify the identity behind it",
    "upheld": "your grievance has been upheld",
    "not_upheld": "your grievance has not been upheld",
}


#: Where the rest of a response is, for a request with no account behind it.
NO_ACCOUNT = "There is no account behind this request to sign in to, so this message is our answer."


def _tickets_url(where: str | None) -> str:
    """Where a ticket is answered: its own page, or the console's tickets."""
    return where or f"{settings.console_base_url.rstrip('/')}/tickets"


def _plural(n: int, word: str) -> str:
    return f"{n} {word}{'s' if n != 1 else ''}"


@shared_task(name="cmp.notifications.send_rights_acknowledgement", **RETRY_KW)
def send_rights_acknowledgement(
    contact: str, reference: str, request_type: str, due_on: str, period_days: int
) -> dict[str, Any]:
    return deliver(
        Message.RIGHTS_ACKNOWLEDGEMENT,
        to=contact,
        reference=reference,
        request_kind=_RIGHT_NAMES.get(request_type, "request"),
        due_on=due_on,
        period_days=period_days,
    )


@shared_task(name="cmp.notifications.send_rights_verification_code", **RETRY_KW)
def send_rights_verification_code(contact: str, code: str, reference: str) -> dict[str, Any]:
    return deliver(
        Message.RIGHTS_VERIFICATION_CODE,
        to=contact,
        code=code,
        minutes=settings.otp_ttl_s // 60,
        reference=reference,
    )


@shared_task(name="cmp.notifications.send_nomination_code", **RETRY_KW)
def send_nomination_code(contact: str, code: str) -> dict[str, Any]:
    return deliver(Message.NOMINATION_CODE, to=contact, code=code, minutes=settings.otp_ttl_s // 60)


@shared_task(name="cmp.notifications.send_rights_response_ready", **RETRY_KW)
def send_rights_response_ready(
    contact: str, reference: str, expires_on: str | None
) -> dict[str, Any]:
    return deliver(
        Message.RIGHTS_RESPONSE_READY,
        to=contact,
        reference=reference,
        availability=f"It is available until {expires_on}." if expires_on else "",
    )


@shared_task(name="cmp.notifications.send_rights_response", **RETRY_KW)
def send_rights_response(
    contact: str,
    reference: str,
    outcome: str,
    response_text: str,
    digest: str,
    expires_on: str | None,
    account_url: str | None,
) -> dict[str, Any]:
    """The response itself, in the mail - not a note that it exists.

    The decision, the Privacy Office's words, and the record the platform
    holds about her: the mail carries what a person needs to read to know
    what was answered. Files released with the response are downloaded from
    her account, where they are authenticated and time-limited; `expires_on`
    is given only when there are any (2026-11-12: the record as a data file
    is no longer offered on her account). `account_url` is None for a request
    with no account behind it: there is nothing to sign in to, and the
    message is the answer.
    """
    if account_url is None:
        availability = NO_ACCOUNT
    elif expires_on:
        availability = (
            "The files released with this response can be downloaded from your account "
            f"until {expires_on}: {account_url}"
        )
    else:
        availability = f"This response is also in your account: {account_url}"
    return deliver(
        Message.RIGHTS_RESPONSE,
        to=contact,
        reference=reference,
        headline=_RESPONSE_HEADLINES.get(outcome, "Our response to your request is below."),
        response_text=response_text,
        digest=digest,
        availability=availability,
        outcome=_RESPONSE_OUTCOMES.get(outcome, "ready"),
        read_url=account_url or portal_base(),
    )


@shared_task(name="cmp.notifications.send_rights_closed", **RETRY_KW)
def send_rights_closed(
    contact: str, reference: str, outcome: str, explanation: str
) -> dict[str, Any]:
    return deliver(
        Message.RIGHTS_CLOSED,
        to=contact,
        reference=reference,
        headline=_CLOSED_HEADLINES.get(outcome, "it has been closed"),
        explanation=explanation,
        outcome=_CLOSED_OUTCOMES.get(outcome, "closed"),
    )


@shared_task(name="cmp.notifications.send_nomination_invitation", **RETRY_KW)
def send_nomination_invitation(
    contact: str, principal_name: str, accept_url: str, expires_on: str
) -> dict[str, Any]:
    return deliver(
        Message.NOMINATION_INVITATION,
        to=contact,
        principal_name=principal_name,
        accept_url=accept_url,
        expires_on=expires_on,
    )


@shared_task(name="cmp.notifications.send_nomination_accepted", **RETRY_KW)
def send_nomination_accepted(
    contact: str,
    principal_name: str,
    reference: str,
    nominee_url: str,
    sign_in_url: str | None = None,
) -> dict[str, Any]:
    return deliver(
        Message.NOMINATION_ACCEPTED,
        to=contact,
        principal_name=principal_name,
        reference=reference,
        nominee_url=nominee_url,
        sign_in_url=sign_in_url or f"{portal_base()}/sign-in",
    )


@shared_task(name="cmp.notifications.send_ticket_reminder", **RETRY_KW)
def send_ticket_reminder(
    contact: str,
    reference: str,
    holder_label: str,
    due_on: str,
    days: int,
    where: str | None,
    final: bool = False,
    by_link: bool = False,
) -> dict[str, Any]:
    if days > 0:
        timing = f"Due in {_plural(days, 'day')}"
        when = f"is due in {_plural(days, 'day')}, on {due_on}"
    elif days == 0:
        timing = "Due today"
        when = f"is due today, {due_on}"
    else:
        timing = f"Overdue by {_plural(-days, 'day')}"
        when = f"was due on {due_on} and is {_plural(-days, 'day')} overdue"
    if final:
        timing = f"Final reminder - {timing.lower()}"
    return deliver(
        Message.TICKET_REMINDER,
        to=contact,
        reference=reference,
        holder_label=holder_label,
        timing=timing,
        when=when,
        due_on=due_on,
        ticket_url=_tickets_url(where),
        return_route=(
            f"Open it and answer here: {where}"
            if where and by_link
            else f"Answer it in the console: {where}"
            if where
            else "Reply to this message with your answer."
        ),
    )


@shared_task(name="cmp.notifications.send_ticket_message", **RETRY_KW)
def send_ticket_message(
    contact: str,
    reference: str,
    holder_label: str,
    author: str,
    body: str,
    where: str | None,
    file_ref: str | None = None,
    file_name: str | None = None,
) -> dict[str, Any]:
    return deliver(
        Message.TICKET_MESSAGE,
        to=contact,
        attachments=_ticket_file(file_ref, file_name),
        reference=reference,
        holder_label=holder_label,
        author=author,
        message=body,
        ticket_url=_tickets_url(where),
        return_route=f"Reply in the console: {where}" if where else "Reply to this message.",
    )


@shared_task(name="cmp.notifications.send_holder_instruction", **RETRY_KW)
def send_holder_instruction(
    contact: str,
    reference: str,
    holder_label: str,
    instruction: str,
    due_on: str,
    brief_text: str = "",
    where: str | None = None,
) -> dict[str, Any]:
    return deliver(
        Message.HOLDER_INSTRUCTION,
        to=contact,
        reference=reference,
        holder_label=holder_label,
        instruction=instruction,
        due_on=due_on,
        brief=brief_text,
        ticket_url=_tickets_url(where),
        return_route=(
            f"Answer it in the console: {where}"
            if where
            else "Reply to this message with your answer."
        ),
    )


@shared_task(name="cmp.notifications.send_holder_link", **RETRY_KW)
def send_holder_link(
    contact: str, reference: str, holder_label: str, event: str, due_on: str, link: str
) -> dict[str, Any]:
    """Everything an outside holder is sent: what happened and the link (2026-10-08)."""
    return deliver(
        Message.HOLDER_TICKET_LINK,
        to=contact,
        reference=reference,
        holder_label=holder_label,
        event=event,
        due_on=due_on,
        link=link,
    )


@shared_task(name="cmp.notifications.send_holder_ticket_code", **RETRY_KW)
def send_holder_ticket_code(contact: str, code: str, reference: str) -> dict[str, Any]:
    return deliver(
        Message.HOLDER_TICKET_CODE,
        to=contact,
        code=code,
        minutes=settings.otp_ttl_s // 60,
        reference=reference,
    )


def _ticket_file(file_ref: str | None, file_name: str | None) -> list[Attachment]:
    """The file the office put on a ticket message, read from storage, its
    sealed name opened (2026-10-08). None when there is none, or it is gone."""
    if not file_ref:
        return []
    import mimetypes

    from cmp.infrastructure.dkms import unseal_values_sync
    from cmp.infrastructure.storage.service import read_upload

    name = file_name or "attachment"
    if name.startswith("SE::"):
        name = unseal_values_sync([name])[0] or "attachment"
    try:
        data = read_upload(file_ref)
    except OSError:
        return []
    kind = mimetypes.guess_type(name)[0] or "application/octet-stream"
    return [Attachment(name, kind, data)]
