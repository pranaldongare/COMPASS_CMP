"""Authentication services.

Three sign-in paths, deliberately different because the populations are:

* **Staff password sign-in**, optionally stepped up with MFA. Staff have
  credentials, are provisioned by an administrator, and never self-register.
* **Data-subject OTP sign-in.** A data subject has no password - `password_hash`
  is nullable for exactly this reason. Issuing them a credential to manage would
  be a liability for both sides, and they sign in rarely.
* **The public consent flow**, which establishes a subject session against a
  link token and is handled in `cmp.domain.consent`.

Timing and message discipline: a failed sign-in says the same thing whether the
account does not exist, the password is wrong, or the account is deactivated. The
alternative turns the login form into an account-enumeration oracle.
"""

from __future__ import annotations

from typing import Any
from urllib.parse import quote

from cmp.auth.authentication import otp
from cmp.auth.authorization.roles import requires_mfa
from cmp.auth.rate_limit import service as ratelimit
from cmp.auth.sessions import service as sessions
from cmp.core.config import settings
from cmp.core.enums import UserStatus
from cmp.core.errors import (
    AccountNotFound,
    BadRequest,
    Conflict,
    Forbidden,
    RateLimited,
    Unauthenticated,
    ValidationFailed,
    with_evidence,
)
from cmp.core.logging import get_logger
from cmp.core.permissions import ROLE_TITLES, Role, nav_for, writes_for
from cmp.core.portal_address import portal_base
from cmp.core.security import hash_password, password_needs_rehash, verify_password
from cmp.db.repositories import users as user_repo
from cmp.db.sql import Conn, unique_violation
from cmp.domain.audit import service as audit
from cmp.domain.audit.service import Event
from cmp.domain.users import age
from cmp.infrastructure.dkms import opened
from cmp.infrastructure.dkms.blind import index_of
from cmp.validation import normalise_contact, normalise_mobile

log = get_logger("cmp.auth")

# One sentence for every failure mode of sign-in.
_GENERIC_FAILURE = "Those credentials are not valid"

# The doors whose failures count against the address they came from.
_SIGN_IN, _CODE_SIGN_IN, _RESET, _SIGN_UP = "login", "otp_login", "reset", "sign_up"


#: The flows a code is sent for and counted by on the health figures
#: (2026-11-24): what "Codes sent" and "Code success" read.
CODE_FLOWS = ("staff_sign_in", "portal_sign_in", "contact_confirm")


async def _code_sent(conn: Conn, user_id: int, flow: str) -> None:
    """A code sent to a known account, on the trail, so the health figures
    can set the codes entered against the codes sent. The code is not."""
    await audit.record(
        conn,
        event=Event.OTP_REQUESTED,
        entity_type="auth_user",
        entity_id=user_id,
        subject_user_id=user_id,
        actor_user_id=user_id,
        detail={"flow": flow},
    )


async def authenticate(
    conn: Conn, *, login: str, password: str, ip_address: str | None, user_agent: str | None
) -> dict[str, Any]:
    """Verify a staff password. Returns a session descriptor, possibly partial.

    Lockout is checked before the password is examined, so a locked account
    cannot be probed at all, and the failure counter is keyed on the account -
    the same counter whether it was named by email or by username.
    """
    await ratelimit.refuse_spent_address(_SIGN_IN)
    user = await user_repo.credentials_by_login(conn, login)
    account = ratelimit.account_key(str(user["uuid"]) if user else None, login)

    locked_for = await ratelimit.is_locked_out(account)
    if locked_for:
        log.warning("auth.attempt_while_locked")
        raise RateLimited("Too many failed attempts. Try again later.", retry_after_s=locked_for)

    # Always run a verification, even with no user, so the response time does not
    # distinguish "no such account" from "wrong password".
    ok = verify_password(password, user["password_hash"] if user else None)

    if not user or not ok:
        await ratelimit.record_address_failure(_SIGN_IN)
        fails = await ratelimit.record_login_failure(account)
        if user:
            await audit.record(
                conn,
                event=Event.LOGIN_FAILED,
                entity_type="auth_user",
                entity_id=user["id"],
                subject_user_id=user["id"],
                actor_user_id=user["id"],
                detail={"cause": "bad_password", "failures": fails},
            )
        if fails >= settings.login_max_attempts and user:
            await audit.record(
                conn,
                event=Event.LOGIN_LOCKED_OUT,
                entity_type="auth_user",
                entity_id=user["id"],
                subject_user_id=user["id"],
                actor_user_id=user["id"],
                detail={"failures": fails},
            )
            if fails == settings.login_max_attempts:
                # Once, as the pause begins (2026-11-20): the holder should hear
                # that somebody is guessing at their password.
                from cmp.domain import alerts

                held = await user_repo.by_id(conn, int(user["id"]))
                if held:
                    await alerts.account_locked(
                        conn,
                        user=held,
                        failures=fails,
                        minutes=max(1, settings.login_lockout_duration_s // 60),
                    )
        # The rows above are the durable record of the guess; the raise must
        # not roll them back with the request (SEC-3).
        raise with_evidence(Unauthenticated(_GENERIC_FAILURE))

    # Status is checked only after the password is known to be correct. Checking
    # first would tell an unauthenticated caller that an account exists.
    if user["status"] != "active":
        await audit.record(
            conn,
            event=Event.LOGIN_FAILED,
            entity_type="auth_user",
            entity_id=user["id"],
            subject_user_id=user["id"],
            actor_user_id=user["id"],
            detail={"cause": f"status_{user['status']}"},
        )
        raise with_evidence(Unauthenticated(_GENERIC_FAILURE))

    if user["role"] == Role.DATA_SUBJECT.value:
        # Data subjects have no password path. If one somehow has a hash, the
        # password route is still not theirs.
        raise Unauthenticated(_GENERIC_FAILURE)

    # A member of staff on the organisation's domains must be an active
    # employee, asked of VerifyEmail (ADR 0046). After the password, so a
    # stranger never causes a call; before the code is sent, so a leaver is
    # not sent one. The administrator is never asked about.
    from cmp.domain.employees import check as employees

    refused = await employees.console_refusal(conn, user)
    if refused is not None:
        await audit.record(
            conn,
            event=Event.LOGIN_FAILED,
            entity_type="auth_user",
            entity_id=user["id"],
            subject_user_id=user["id"],
            actor_user_id=user["id"],
            detail={"cause": refused},
        )
        raise with_evidence(Forbidden(employees.REFUSALS[refused]))

    await ratelimit.clear_login_failures(account)

    # Opportunistic upgrade when the cost parameters move on.
    if password_needs_rehash(user["password_hash"]):
        await user_repo.set_password(conn, user["id"], hash_password(password))
        log.info("auth.password_rehashed", user_id=user["id"])

    mfa_needed = requires_mfa(user["role"])

    token, session = await sessions.create(
        user_id=user["id"],
        user_uuid=str(user["uuid"]),
        role=user["role"],
        ip_address=ip_address,
        user_agent=user_agent,
        partial=mfa_needed,
        mfa_verified=not mfa_needed,
        account_role=user["role"],
        # The office the console session reads and writes in (ADR 0032);
        # none for the administrator and a breach-only login.
        office=user.get("office_code"),
    )

    if mfa_needed:
        issued = await otp.issue(otp.Scope.STAFF_MFA, str(user["uuid"]), ttl_s=settings.mfa_ttl_s)
        await _code_sent(conn, int(user["id"]), "staff_sign_in")
        # Delivery is a side effect and belongs off the request path.
        from cmp.tasks.authentication import send_mfa_code
        from cmp.tasks.dispatch import dispatch_required

        dispatch_required(send_mfa_code, str(user["uuid"]), user["email"], issued.code)
    else:
        await audit.record(
            conn,
            event=Event.LOGIN_SUCCEEDED,
            entity_type="auth_user",
            entity_id=user["id"],
            subject_user_id=user["id"],
            actor_user_id=user["id"],
            detail={"mfa": False},
        )

    return {
        "token": token,
        "session": session,
        "mfa_required": mfa_needed,
        "user": user,
        "max_age": settings.mfa_ttl_s if mfa_needed else settings.session_ttl_s,
    }


async def verify_mfa(conn: Conn, *, user_uuid: str, code: str, token: str) -> dict[str, Any]:
    """Complete a stepped-up sign-in.

    The partial session is what authorises this call; the code is what completes
    it. Both are required, which is what makes it a second factor rather than a
    second password.
    """
    # The account's lockout covers the second factor too: wrong codes count
    # towards it (`record_mfa_failure`), and a locked account takes no guesses.
    account = ratelimit.account_key(user_uuid)
    locked_for = await ratelimit.is_locked_out(account)
    if locked_for:
        log.warning("auth.mfa_attempt_while_locked")
        raise RateLimited("Too many failed attempts. Try again later.", retry_after_s=locked_for)
    try:
        await otp.require(otp.Scope.STAFF_MFA, user_uuid, code)
    except (BadRequest, RateLimited) as refused:
        fails = await ratelimit.record_mfa_failure(account)
        user = await _user_by_uuid_id(conn, user_uuid)
        if user:
            await audit.record(
                conn,
                event=Event.MFA_FAILED,
                entity_type="auth_user",
                entity_id=user["id"],
                subject_user_id=user["id"],
                actor_user_id=user["id"],
                detail={"failures": fails},
            )
            if fails >= settings.login_max_attempts:
                await audit.record(
                    conn,
                    event=Event.LOGIN_LOCKED_OUT,
                    entity_type="auth_user",
                    entity_id=user["id"],
                    subject_user_id=user["id"],
                    actor_user_id=user["id"],
                    detail={"failures": fails, "cause": "mfa"},
                )
                if fails == settings.login_max_attempts:
                    # Once, as the pause begins, as for wrong passwords: this
                    # one means somebody holds the password.
                    from cmp.domain import alerts

                    await alerts.account_locked(
                        conn,
                        user=user,
                        failures=fails,
                        minutes=max(1, settings.login_lockout_duration_s // 60),
                    )
        if fails >= settings.login_max_attempts:
            # The code is spent with the account locked; so is this sign-in.
            await sessions.destroy(token)
            raise with_evidence(
                RateLimited(
                    "Too many failed attempts. Try again later.",
                    retry_after_s=settings.login_lockout_duration_s,
                )
            ) from None
        raise with_evidence(refused) from None
    await ratelimit.clear_mfa_failures(account)

    session = await sessions.promote(token)
    if session is None:
        raise Unauthenticated("Your session has expired. Sign in again.")

    user = await _user_by_uuid_id(conn, user_uuid)
    if user:
        if user.get("email_hash"):
            # The code went to the account's email (`authenticate`, `resend_mfa`),
            # which no flow changes, so that mailbox is proved; the mobile is
            # never sent one here.
            await user_repo.mark_contact_verified(conn, user["id"], "email")
        await audit.record(
            conn,
            event=Event.MFA_VERIFIED,
            entity_type="auth_user",
            entity_id=user["id"],
            subject_user_id=user["id"],
            actor_user_id=user["id"],
            detail={"flow": "staff_sign_in"},
        )
        await audit.record(
            conn,
            event=Event.LOGIN_SUCCEEDED,
            entity_type="auth_user",
            entity_id=user["id"],
            subject_user_id=user["id"],
            actor_user_id=user["id"],
            detail={"mfa": True},
        )
    return {"session": session, "max_age": settings.session_ttl_s}


async def resend_mfa(conn: Conn, *, user_uuid: str, email: str) -> None:
    await ratelimit.enforce(
        "mfa_resend",
        user_uuid,
        limit=3,
        window_s=600,
        message="Too many code requests. Wait a few minutes.",
    )
    issued = await otp.issue(otp.Scope.STAFF_MFA, user_uuid, ttl_s=settings.mfa_ttl_s)
    holder = await user_repo.by_uuid(conn, user_uuid)
    if holder is not None:
        await _code_sent(conn, int(holder["id"]), "staff_sign_in")
    from cmp.tasks.authentication import send_mfa_code
    from cmp.tasks.dispatch import dispatch_required

    dispatch_required(send_mfa_code, user_uuid, email, issued.code)


# --------------------------------------------------- data subject OTP sign-in
def login_code_identity(user: dict[str, Any], contact: str) -> str:
    """What a sign-in code is issued under: the account and the contact it is
    sent to, as the contact's keyed hash, so Redis holds no address.

    Bound to the contact because the code proves that contact and no other.
    Keyed on the account alone, a code sent to the mobile also answered with
    the email typed beside it, and stamped the email proved although nothing
    had gone there (`users.mark_contact_verified`)."""
    return f"{user['uuid']}:{ratelimit.contact_key(contact)}"


async def request_subject_otp(conn: Conn, *, contact: str) -> None:
    """Issue a sign-in code to a data subject.

    A contact no account carries is refused as that (`AccountNotFound`,
    2026-11-16), so the page can send the person to register. It says only
    that there is no account - never whose, nor what one consented to - and
    the limit per contact above is counted first. An account that is switched
    off is still answered as if a code went: why is the administrator's to say.
    """
    await ratelimit.enforce(
        "subject_otp",
        ratelimit.contact_key(contact),
        limit=settings.otp_requests_per_contact_per_hour,
        window_s=3600,
        message="Too many code requests for this contact.",
    )
    # Before the lookup: an outage must answer a stranger as it answers her.
    from cmp.tasks.dispatch import ensure_broker

    await ensure_broker()

    user = await user_repo.by_contact(conn, contact)
    if not user:
        log.info("auth.otp_requested_unknown_contact")
        raise AccountNotFound(field="contact")
    if user["status"] not in ("active", "pending"):
        log.info("auth.otp_requested_inactive_account")
        return

    issued = await otp.issue(otp.Scope.SUBJECT_LOGIN, login_code_identity(user, contact))
    await _code_sent(conn, int(user["id"]), "portal_sign_in")
    from cmp.tasks.authentication import send_login_code
    from cmp.tasks.dispatch import dispatch_required

    dispatch_required(send_login_code, str(user["uuid"]), contact, issued.code)

    await audit.record(
        conn,
        event=Event.OTP_REQUESTED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        actor_user_id=user["id"],
    )


async def verify_subject_otp(
    conn: Conn, *, contact: str, code: str, ip_address: str | None, user_agent: str | None
) -> dict[str, Any]:
    await ratelimit.refuse_spent_address(_CODE_SIGN_IN)
    refused = BadRequest("Invalid or expired code", code="otp_invalid", field="code")
    user = await user_repo.by_contact(conn, contact)
    if not user:
        # Same message and roughly the same work as a wrong code.
        await ratelimit.record_address_failure(_CODE_SIGN_IN)
        raise refused

    try:
        await otp.require(otp.Scope.SUBJECT_LOGIN, login_code_identity(user, contact), code)
    except (BadRequest, RateLimited):
        await ratelimit.record_address_failure(_CODE_SIGN_IN)
        # A code of the wrong length, and a spent budget, answered as a wrong
        # code. Told apart, they say whom the register knows: `otp.require`
        # checks the length only for a contact somebody holds, and five tries
        # end in "too many" only where a code was sent, which is only to a
        # registered contact. The code is discarded with its budget, so
        # guessing stays bounded, and the limit per address above is the 429.
        raise refused from None

    # The medium the code went to, which the identity above has just shown is
    # the contact typed: a second email typed is the second email, never the
    # first, which no code went to.
    medium = user_repo.medium_of(user, contact)
    if medium:
        user = await user_repo.mark_contact_verified(conn, user["id"], medium)
    if user["status"] == "pending" and user["role"] == Role.DATA_SUBJECT.value:
        # A code proves the medium it came to. Sign-up authenticates every
        # medium she gave, so a pending account with one still unanswered is
        # not finished - and finishing it is the sign-up page's job. The codes
        # go out again so that she can.
        #
        # Only for a data principal's row. On a staff row `pending` means a
        # console account whose owner has not set a password yet, and that has
        # nothing to do with whether the person may act as a data principal.
        if user_repo.unverified_mediums(user):
            await _send_registration_codes(user)
            raise BadRequest(
                "Your account is not finished. Enter the codes we have just sent to your "
                "mobile and email on the sign-up page.",
                code="registration_incomplete",
                field="code",
            )
        await user_repo.set_status(conn, user["id"], "active")

    # Requests made with this contact and no account behind it - the public
    # form, an email the office logged - are hers now that a code to it came
    # back, so "My requests" shows them (2026-12-07).
    from cmp.domain.rights import service as rights_service

    await rights_service.adopt_for_account(conn, user_id=int(user["id"]), contact=contact)

    token, session = await open_principal_session(
        user=user, ip_address=ip_address, user_agent=user_agent
    )
    await audit.record(
        conn,
        event=Event.OTP_VERIFIED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        actor_user_id=user["id"],
        detail={"flow": "portal_sign_in"},
    )
    await audit.record(
        conn,
        event=Event.LOGIN_SUCCEEDED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        actor_user_id=user["id"],
        detail={"method": "otp", "acting_as": Role.DATA_SUBJECT.value},
    )
    # Is this an active employee? Asked by the worker, after the commit, and
    # never in the way: the sign-in has happened (ADR 0046, the portal fails
    # open). Nothing is asked unless VerifyEmail is on and the account has an
    # address on one of the organisation's domains.
    from cmp.tasks.dispatch import dispatch_optional
    from cmp.tasks.employees import check_account

    dispatch_optional(check_account, str(user["uuid"]))
    return {"token": token, "session": session, "user": user, "max_age": settings.session_ttl_s}


async def open_principal_session(
    *, user: dict[str, Any], ip_address: str | None, user_agent: str | None
) -> tuple[str, sessions.Session]:
    """A session that acts as a data principal, whatever the account's role.

    The only way onto the data-principal portal and through a consent link is a
    one-time code to a contact - no password, no second factor. That is the right
    strength for what a data principal can do, and the wrong strength for what a
    DPO can do, so the session minted here carries the data principal's powers
    and not one more. Every permission check reads `session.role`, and this is
    the one place that decides what it says for a code sign-in.

    Before this existed the session took the account's role, and a code to a
    staff mailbox produced a full staff session: the password and the second
    factor that every staff role requires, bypassed by reading one email.

    No office: a data principal's records are hers on both tracks, bounded by
    the account rather than by an office (ADR 0032).
    """
    return await sessions.create(
        user_id=user["id"],
        user_uuid=str(user["uuid"]),
        role=Role.DATA_SUBJECT.value,
        account_role=user["role"],
        ip_address=ip_address,
        user_agent=user_agent,
        mfa_verified=True,
    )


# ------------------------------------------------------------------ password
async def change_password(
    conn: Conn,
    *,
    user_id: int,
    current_password: str,
    new_password: str,
    current_sid: str | None = None,
) -> None:
    user = await user_repo.by_id(conn, user_id)
    if not user:
        raise Unauthenticated("Sign in to continue")

    creds = await user_repo.credentials_by_id(conn, user_id)
    if not creds or not verify_password(current_password, creds["password_hash"]):
        raise Unauthenticated("Your current password is not correct")

    if current_password == new_password:
        raise BadRequest(
            "The new password must differ from the current one",
            code="password_unchanged",
            field="new_password",
        )

    await user_repo.set_password(conn, user_id, hash_password(new_password))
    await audit.record(
        conn,
        event=Event.PASSWORD_CHANGED,
        entity_type="auth_user",
        entity_id=user_id,
        subject_user_id=user_id,
        actor_user_id=user_id,
    )
    # Every other session is invalidated. A password change is usually a response
    # to suspicion, and leaving other sessions alive defeats the point. The one
    # making the change is kept: it has just proved the current password.
    await sessions.revoke_all(user_id, keep_sid=current_sid)
    from cmp.domain import alerts

    await alerts.password_changed(conn, user=user, how="changed from your account page")


async def request_password_reset(conn: Conn, *, email: str) -> None:
    """Always succeeds from the caller's point of view - see request_subject_otp."""
    await ratelimit.enforce(
        "pwreset",
        ratelimit.contact_key(email),
        limit=3,
        window_s=3600,
        message="Too many reset requests.",
    )
    from cmp.tasks.dispatch import ensure_broker

    await ensure_broker()
    user = await user_repo.by_email(conn, email)
    if not user or user["role"] == Role.DATA_SUBJECT.value:
        log.info("auth.reset_requested_unknown")
        return
    # `pending` is included deliberately. A provisioned account holds an unusable
    # random password and is activated by setting a real one through this flow -
    # so refusing it here left every new member of staff with an account they
    # could not reach, and the invitation pointing at a page that would not
    # answer. Suspended and deactivated accounts stay refused: for them the
    # silence is the point.
    if user["status"] not in (UserStatus.ACTIVE.value, UserStatus.PENDING.value):
        log.info("auth.reset_requested_unknown")
        return

    issued = await otp.issue(otp.Scope.CONTACT_VERIFY, f"reset:{user['uuid']}", ttl_s=900)
    from cmp.tasks.authentication import send_password_reset
    from cmp.tasks.dispatch import dispatch_required

    dispatch_required(send_password_reset, str(user["uuid"]), user["email"], issued.code)
    await audit.record(
        conn,
        event=Event.PASSWORD_RESET_REQUESTED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        actor_user_id=user["id"],
    )


async def confirm_password_reset(conn: Conn, *, email: str, code: str, new_password: str) -> None:
    await ratelimit.refuse_spent_address(_RESET)
    refused = BadRequest("Invalid or expired code", code="otp_invalid", field="code")
    user = await user_repo.by_email(conn, email)
    if not user:
        await ratelimit.record_address_failure(_RESET)
        raise refused

    try:
        await otp.require(otp.Scope.CONTACT_VERIFY, f"reset:{user['uuid']}", code)
    except (BadRequest, RateLimited):
        await ratelimit.record_address_failure(_RESET)
        # One answer, as at the code sign-in: a different one for a code of the
        # wrong length, or "too many" after five, would say the address is an
        # account's. The limit per address above is the 429.
        raise refused from None
    await user_repo.set_password(conn, user["id"], hash_password(new_password))
    # Whoever holds the reset code holds the mailbox; a lockout earned by
    # somebody guessing at the old password no longer protects anything.
    await ratelimit.clear_login_failures(ratelimit.account_key(str(user["uuid"])))
    # And the mailbox is proved, as a sign-in code to it proves it: a reset and
    # an invitation both send this code to the account's email, which no flow
    # changes. Otherwise a provisioned account's email would never count as
    # its holder's (`public_reports.email_proved`).
    await user_repo.mark_contact_verified(conn, user["id"], "email")

    # Setting the first password is what activates a provisioned account, and it
    # has to happen here: `authenticate` refuses anything but an active account,
    # so without this the new password is correct and the sign-in still fails.
    if user["status"] == UserStatus.PENDING.value:
        await user_repo.set_status(conn, user["id"], UserStatus.ACTIVE.value)
        await audit.record(
            conn,
            event=Event.USER_ACTIVATED,
            entity_type="auth_user",
            entity_id=user["id"],
            subject_user_id=user["id"],
            actor_user_id=user["id"],
            detail={"via": "password_reset"},
        )

    await audit.record(
        conn,
        event=Event.PASSWORD_RESET_COMPLETED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        actor_user_id=user["id"],
    )
    await sessions.revoke_all(user["id"])
    from cmp.domain import alerts

    await alerts.password_changed(
        conn,
        user=user,
        how=(
            "set for the first time, which activated your account"
            if user["status"] == UserStatus.PENDING.value
            else "reset using a code sent to this address"
        ),
    )


# ------------------------------------------------------------- provisioning
def _reset_url(email: str) -> str:
    """The console's reset page with the address already filled in.

    Built here rather than in the template because the address has to be
    percent-encoded, and a `+` in an email address that reaches a query string
    raw comes back as a space.
    """
    return f"{settings.console_base_url.rstrip('/')}/sign-in/reset?email={quote(email, safe='')}"


async def invite_staff(conn: Conn, *, user: dict[str, Any]) -> None:
    """Tell a newly provisioned member of staff that they have an account.

    The code is the one the reset flow issues - the same scope, the same
    identity, the same page - so an expired invitation needs no special path:
    "Forgotten your password?" sends a working replacement. It lasts hours
    rather than minutes because nobody is waiting at a code box for it.

    Dispatched optionally: the account is already written, and failing the
    request that created it would tell the administrator something false.
    """
    if user["role"] == Role.DATA_SUBJECT.value:
        raise ValidationFailed(
            "A data principal signs in with a code and has no password to set", field="role"
        )
    if not user.get("email"):
        raise ValidationFailed("That account has no email address to write to", field="email")
    # Opened here because the address goes into a URL as well as a message,
    # and a URL is not something deliver() sees.
    person = await opened("auth_user", user)

    issued = await otp.issue(
        otp.Scope.CONTACT_VERIFY,
        f"reset:{user['uuid']}",
        ttl_s=settings.staff_invite_ttl_h * 3600,
    )

    from cmp.tasks.dispatch import dispatch_optional
    from cmp.tasks.notifications import send_staff_invitation

    dispatch_optional(
        send_staff_invitation,
        str(user["uuid"]),
        person["email"],
        person["full_name"],
        ROLE_TITLES.get(user["role"], user["role"]),
        issued.code,
        _reset_url(person["email"]),
        settings.staff_invite_ttl_h,
    )
    # The row's subject_user_id names the person. The address is not repeated
    # here: the trail can never be erased, and an address in it would outlive
    # every right she has to have it removed.
    await audit.record(
        conn,
        event=Event.USER_INVITED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        detail={"role": user["role"]},
    )


async def invite_breach_holder(conn: Conn, *, user: dict[str, Any]) -> None:
    """Tell somebody given a breach-only login how to set its password (S3-09).

    The invitation's mechanism exactly - the reset flow's code, the same page,
    the same hours - with words that say the access is temporary and name no
    breach (BD-18). Sent from here, never from breach code: it is a credential.
    """
    if not user.get("email"):
        raise ValidationFailed("That account has no email address to write to", field="email")
    person = await opened("auth_user", user)
    issued = await otp.issue(
        otp.Scope.CONTACT_VERIFY,
        f"reset:{user['uuid']}",
        ttl_s=settings.staff_invite_ttl_h * 3600,
    )

    from cmp.tasks.dispatch import dispatch_optional
    from cmp.tasks.notifications import send_breach_ticket_access

    dispatch_optional(
        send_breach_ticket_access,
        str(user["uuid"]),
        person["email"],
        person["full_name"],
        issued.code,
        _reset_url(person["email"]),
        settings.staff_invite_ttl_h,
    )


async def end_staff_access(conn: Conn, *, user: dict[str, Any], actor_user_id: int) -> None:
    """Take the staff role away and leave the person.

    Deactivating a member of staff used to switch the whole row off, which also
    ended their standing as a data principal: the consents they gave and the
    rights they hold are theirs under the Act whether or not they still work
    here. So the row is kept, active, as a data principal - the role goes, the
    password goes, and `person_type` records that they are now an ex-employee.

    Every session is revoked by the caller: one carrying the old role must not
    survive the change.
    """
    if user["role"] == Role.DATA_SUBJECT.value:
        raise ValidationFailed("That account holds no staff role", field="role")

    # Cover arranged in the role goes with it, both ways (see end_for_account).
    from cmp.domain.delegations import service as delegations

    await delegations.end_for_account(
        conn, user_id=int(user["id"]), actor_id=actor_user_id, cause="staff access ended"
    )
    await user_repo.set_role(conn, user["id"], Role.DATA_SUBJECT.value)
    await user_repo.clear_password(conn, user["id"])
    if user.get("person_type") in (None, "employee"):
        await user_repo.set_person_type(conn, user["id"], "ex_employee")
        await user_repo.record_person_type_change(
            conn,
            user_id=user["id"],
            from_type=user.get("person_type"),
            to_type="ex_employee",
            reason="staff access ended",
            changed_by=actor_user_id,
        )
    await audit.record(
        conn,
        event=Event.USER_ROLE_CHANGED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        detail={
            "from": user["role"],
            "to": Role.DATA_SUBJECT.value,
            "cause": "staff access ended",
        },
    )
    await audit.record(
        conn,
        event=Event.USER_STAFF_ACCESS_ENDED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        detail={"from_role": user["role"], "kept_as": Role.DATA_SUBJECT.value},
    )


# ------------------------------------------------------------ own contacts
#
# A person's own contacts, changed by the person. Every change leaves the
# contact unconfirmed until a code sent to it comes back, and only a confirmed
# contact can sign anyone in: a typed address is a claim, and a claim is not a
# way in. The second email exists for the person whose first address is not
# theirs to keep - a member of staff is also a data principal, and the day they
# leave, the corporate mailbox goes with them while their consents do not.


async def add_secondary_email(conn: Conn, *, user: dict[str, Any], email: str) -> dict[str, Any]:
    """Set or replace the second address, and send a code to it.

    The code goes out whenever the address is left unconfirmed, which covers
    both the address that changed and the one re-saved without ever having
    answered a code. An address already confirmed and re-saved is left exactly
    as it was: it has proved itself, and taking that away to send another code
    would cost her a way of signing in.
    """
    email = email.strip().lower()
    if user.get("email_hash") and index_of("email", email) == user["email_hash"]:
        raise ValidationFailed(
            "That is already the address on your account", field="secondary_email"
        )
    try:
        updated = await user_repo.set_secondary_email(conn, user["id"], email)
    except Exception as exc:
        if unique_violation(exc):
            raise Conflict("That address belongs to another account", code="contact_taken") from exc
        raise
    if index_of("email", email) != user.get("secondary_email_hash"):
        await audit.record(
            conn,
            event=Event.USER_CONTACT_CHANGED,
            entity_type="auth_user",
            entity_id=user["id"],
            subject_user_id=user["id"],
            detail={"medium": "secondary_email", "action": "set"},
        )
        from cmp.domain import alerts

        await alerts.contact_changed(
            conn, before=user, medium="secondary_email", action="set", by_admin=False
        )
    if updated.get("secondary_email_verified_at") is None:
        await request_contact_code(conn, user=updated, contact=email)
    return updated


async def remove_secondary_email(conn: Conn, *, user: dict[str, Any]) -> dict[str, Any]:
    if not user.get("secondary_email"):
        raise ValidationFailed("There is no second address to remove", field="secondary_email")
    updated = await user_repo.set_secondary_email(conn, user["id"], None)
    await audit.record(
        conn,
        event=Event.USER_CONTACT_CHANGED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        detail={"medium": "secondary_email", "action": "removed"},
    )
    from cmp.domain import alerts

    await alerts.contact_changed(
        conn, before=user, medium="secondary_email", action="removed", by_admin=False
    )
    return updated


async def request_contact_code(conn: Conn, *, user: dict[str, Any], contact: str) -> None:
    """A code to one of the person's own contacts that has not yet answered one."""
    medium = user_repo.medium_of(user, contact)
    if not medium:
        raise ValidationFailed("That contact is not on your account", field="contact")
    if user.get(f"{medium}_verified_at"):
        raise ValidationFailed("That contact is already confirmed", field="contact")
    wanted = normalise_contact(contact)

    await ratelimit.enforce(
        "contact_confirm",
        ratelimit.contact_key(wanted),
        limit=settings.otp_requests_per_contact_per_hour,
        window_s=3600,
        message="Too many code requests for this contact.",
    )
    issued = await otp.issue(otp.Scope.CONTACT_VERIFY, f"{user['uuid']}:{wanted}")
    await _code_sent(conn, int(user["id"]), "contact_confirm")
    from cmp.tasks.authentication import send_contact_confirmation
    from cmp.tasks.dispatch import dispatch_required

    dispatch_required(send_contact_confirmation, str(user["uuid"]), wanted, issued.code)
    await audit.record(
        conn,
        event=Event.OTP_REQUESTED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        detail={"flow": "contact_confirm", "medium": medium},
    )


async def request_contact_code_on_behalf(conn: Conn, *, user: dict[str, Any], contact: str) -> bool:
    """A code to a contact an administrator has just put on somebody's account.

    The same scope and identity as the code the person would ask for
    themselves, so the code box on their account page accepts it and "Send a
    code" replaces it. It differs where the situation does: it lasts
    `STAFF_INVITE_TTL_H` hours, because nobody is waiting at a code box; it is
    dispatched optionally, because the contact is already written and failing
    the administrator's request would report something false; and a quota
    already spent withholds the message rather than refusing the edit. Returns
    whether a code went out.
    """
    medium = user_repo.medium_of(user, contact)
    if not medium or user.get(f"{medium}_verified_at"):
        return False
    wanted = normalise_contact(contact)

    verdict = await ratelimit.check(
        "contact_confirm",
        ratelimit.contact_key(wanted),
        limit=settings.otp_requests_per_contact_per_hour,
        window_s=3600,
    )
    if not verdict.allowed:
        log.warning("contact_code.withheld", medium=medium, reason="rate_limited")
        return False

    issued = await otp.issue(
        otp.Scope.CONTACT_VERIFY,
        f"{user['uuid']}:{wanted}",
        ttl_s=settings.staff_invite_ttl_h * 3600,
    )
    from cmp.tasks.dispatch import dispatch_optional
    from cmp.tasks.notifications import send_contact_added_for_you

    dispatch_optional(
        send_contact_added_for_you,
        str(user["uuid"]),
        wanted,
        issued.code,
        settings.staff_invite_ttl_h,
    )
    await audit.record(
        conn,
        event=Event.OTP_REQUESTED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        detail={"flow": "contact_confirm", "medium": medium, "on_behalf": True},
    )
    return True


async def confirm_contact(
    conn: Conn, *, user: dict[str, Any], contact: str, code: str
) -> dict[str, Any]:
    """The code came back: the contact is theirs, and may now sign them in."""
    medium = user_repo.medium_of(user, contact)
    if not medium:
        raise ValidationFailed("That contact is not on your account", field="contact")
    wanted = normalise_contact(contact)
    await otp.require(otp.Scope.CONTACT_VERIFY, f"{user['uuid']}:{wanted}", code)

    updated = await user_repo.mark_contact_verified(conn, user["id"], medium)
    # Registration's own rule, kept: a data principal mid-sign-up becomes active
    # when the last medium she gave has answered.
    if (
        updated["status"] == "pending"
        and updated["role"] == Role.DATA_SUBJECT.value
        and not user_repo.unverified_mediums(updated)
    ):
        await user_repo.set_status(conn, user["id"], "active")
    await audit.record(
        conn,
        event=Event.OTP_VERIFIED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        detail={"flow": "contact_confirm", "medium": medium},
    )
    fresh = await user_repo.by_id(conn, user["id"])
    assert fresh is not None
    return fresh


# --------------------------------------------------------------------- /me
async def me_payload(conn: Conn, *, user_id: int, session: sessions.Session) -> dict[str, Any]:
    """What GET /auth/me returns.

    The SPA cannot render first paint without it: identity, role, permitted
    navigation and session expiry, in one call. Anything the frontend would
    otherwise have to guess belongs here.
    """
    user = await user_repo.by_id(conn, user_id)
    if not user:
        raise Unauthenticated("Your account is no longer available")
    if user["status"] in ("suspended", "deactivated"):
        # A session outlives a deactivation by however long it takes the next
        # request to arrive. This closes that window.
        await sessions.revoke_all(user_id)
        raise Forbidden("This account is not active", code="account_inactive")
    if user["status"] == "pending" and session.role == user["role"]:
        # Pending blocks the row's own role: a console account nobody has
        # activated, a data principal mid-registration. It does not stop a
        # member of staff with an unactivated console account from acting as
        # a data principal, because that is not what is pending.
        await sessions.revoke_all(user_id)
        raise Forbidden("This account is not active", code="account_inactive")

    from datetime import UTC, datetime

    return {
        "uuid": str(user["uuid"]),
        "full_name": user["full_name"],
        "email": user["email"],
        "mobile": user.get("mobile"),
        "secondary_email": user.get("secondary_email"),
        # Which contacts have answered a code. The account page says
        # "confirmed" or offers to send one from these, without a second call.
        "mobile_verified_at": user.get("mobile_verified_at"),
        "email_verified_at": user.get("email_verified_at"),
        "secondary_email_verified_at": user.get("secondary_email_verified_at"),
        # What this session acts as, which is what the interface must render.
        # `account_role` is what the row says, so the portal can tell a member
        # of staff that they are using their staff account as a data principal.
        "role": session.role,
        "account_role": session.account_role,
        # The office this session acts in (ADR 0032); null across both.
        "office": session.office,
        "person_type": user["person_type"],
        "status": user["status"],
        # Carried on first paint so the interface does not need a second call to
        # find out whether it is dealing with a child's account.
        "dob": user["dob"],
        "is_minor": user["is_minor"],
        # The person's confirmation of being 18 or over (0078).
        "adult_confirmed_at": user.get("adult_confirmed_at"),
        "mfa_verified": session.mfa_verified,
        "session_expires_at": datetime.fromtimestamp(session.expires_at, tz=UTC),
        "nav": nav_for(session.role),
        # The address links to the portal start with (0072): the console puts
        # it in front of a consent link's path when the link is copied.
        "portal_url": portal_base(),
        "writes": writes_for(session.role),
    }


async def _user_by_uuid_id(conn: Conn, user_uuid: str) -> dict[str, Any] | None:
    return await user_repo.by_uuid(conn, user_uuid)


async def register_data_subject(
    conn: Conn,
    *,
    full_name: str,
    mobile: str,
    adult_confirmed: bool,
    email: str | None = None,
) -> None:
    """Self-registration, for a data principal and nobody else.

    The role is written here as a literal rather than taken from the request.
    An unauthenticated caller choosing their own role is how an open sign-up form
    becomes a privilege escalation, and no amount of validation downstream is as
    reliable as never reading the field.

    **A contact that already belongs to an account is refused, and the
    refusal names which one.** This is a product decision taken with its cost
    in view: sign-up is unauthenticated, so a form that says "this mobile is
    taken" lets anyone test whether a person is a data principal here - which,
    for a consent register, is close to "who is in this study". The brake
    that remains is the per-contact limit below. What it buys is a form that
    can be corrected: the earlier, neutral behaviour sent the existing account
    a *sign-in* code while the form advanced to the *registration*-code step,
    where that code could never verify, and the person was stuck without
    knowing why.

    A data principal's registration that was started and never finished is
    not a conflict: the same codes are sent again so it can be completed. Any
    other pending account - a member of staff who has not set a password, a
    breach holder's login - is an account like any other, and is refused: its
    codes could never finish a sign-up, and sending them would mail a person
    who never asked.

    The person's confirmation that they are 18 or over is required (0078), in
    place of the date of birth asked until 2026-12-03: there is no guardian
    route yet (`cmp.domain.users.age`). It is checked before anything is
    looked up or written, so its absence is the same 422 for a new contact, an
    unfinished sign-up and an account.
    """
    mobile = normalise_mobile(mobile)
    email = email.strip().lower() if email and email.strip() else None
    if not mobile:
        raise ValidationFailed("A mobile number is required", field="mobile")
    for contact in (mobile, email):
        if contact:
            await ratelimit.enforce(
                "subject_register",
                ratelimit.contact_key(contact),
                limit=settings.otp_requests_per_contact_per_hour,
                window_s=3600,
                message="Too many registration attempts for this contact.",
            )

    age.require_adult_confirmation(adult_confirmed)
    existing = await user_repo.by_contact(conn, mobile)
    taken = "mobile"
    if not existing and email:
        existing = await user_repo.by_contact(conn, email)
        taken = "email"
    if existing:
        if existing["status"] == "pending" and existing["role"] == Role.DATA_SUBJECT.value:
            # Started and never finished: the same codes again, so they can.
            # Only a data principal's: on any other row `pending` is a console
            # or breach login waiting for its password, and is an account.
            await _send_registration_codes(existing)
            log.info("auth.register_resumed")
            return
        # Named field, so the form can put the message on the input that has
        # to change and offer sign-in with it.
        log.info("auth.register_contact_taken", field=taken)
        raise Conflict(
            f"An account already exists with this {taken}. Sign in with it instead, "
            f"or use a different {taken}.",
            code="contact_taken",
            field=taken,
        )

    user = await user_repo.create(
        conn,
        full_name=full_name,
        email=email,
        mobile=mobile,
        role=Role.DATA_SUBJECT.value,
        person_type="external",
        status="pending",
        adult_confirmed=True,
    )
    await audit.record(
        conn,
        event=Event.USER_CREATED,
        entity_type="auth_user",
        entity_id=user["id"],
        detail={
            "role": Role.DATA_SUBJECT.value,
            "via": "self_registration",
            # Section 9's answer, and that it rests on the person's own
            # confirmation of being 18 or over (0078).
            "is_minor": user["is_minor"],
            "adult_confirmed": True,
        },
    )
    await audit.record(
        conn,
        event=Event.USER_ADULT_CONFIRMED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        actor_user_id=user["id"],
        detail={"where": "sign_up"},
    )

    await _send_registration_codes(user)
    log.info("auth.registered", is_minor=user["is_minor"])


async def _send_registration_codes(user: dict[str, Any]) -> None:
    """A code to every medium on the account. Each is authenticated at sign-up."""
    from cmp.tasks.authentication import send_registration_code
    from cmp.tasks.dispatch import dispatch_required

    for medium in ("mobile", "email"):
        contact = user.get(medium)
        if contact:
            issued = await otp.issue(otp.Scope.SUBJECT_REGISTER, f"{user['uuid']}:{medium}")
            dispatch_required(send_registration_code, str(user["uuid"]), str(contact), issued.code)


async def confirm_registration(
    conn: Conn,
    *,
    mobile: str,
    mobile_code: str | None,
    email_code: str | None,
    ip_address: str | None,
    user_agent: str | None,
) -> dict[str, Any]:
    """Finish sign-up: every medium they gave answers with its code, then they are in.

    Every code waiting is checked before any is spent, so a wrong email code
    does not burn a right mobile code and leave them unable to retry. A medium
    that has already answered - a retry after a partial success - needs no
    code, but one must still be waiting: an account with none has no sign-up
    to finish.

    **Every refusal is the unknown mobile's**: one sentence, on the mobile's
    field, whether the mobile is nobody's, the account has nothing left to
    answer, a code it is waiting for was left out, or a code is wrong, of the
    wrong length or past its budget. Told apart - a 422 for a code left out,
    or the email's field when only the email was waiting - the answers said
    that a sign-up was left unfinished on the mobile, which `/auth/register`
    keeps to itself, and which of an account's contacts had not answered.
    The sign-up page sends a code for every contact it was given, so the one
    answer costs it nothing. Failures count against the address, as at the
    code sign-in, and that limit is the only 429.
    """
    await ratelimit.refuse_spent_address(_SIGN_UP)
    refused = BadRequest("Invalid or expired code", code="otp_invalid", field="mobile_code")
    user = await user_repo.by_contact(conn, normalise_mobile(mobile))
    if (
        not user
        or user["role"] != Role.DATA_SUBJECT.value
        or user["status"] not in ("pending", "active")
    ):
        await ratelimit.record_address_failure(_SIGN_UP)
        raise refused
    uuid = str(user["uuid"])
    outstanding = user_repo.unverified_mediums(user)
    if not outstanding:
        # Nothing left to answer is a sign-up already finished, and finishing
        # one is all this does. Before, the loops below then checked no code
        # at all, and the mobile alone signed anybody in to that account.
        # Signing in is `verify_subject_otp`'s, with a code.
        await ratelimit.record_address_failure(_SIGN_UP)
        raise refused
    codes = {"mobile": mobile_code, "email": email_code}
    for medium in outstanding:
        try:
            # A code left out is a wrong one: `otp.require` refuses an empty
            # code before it touches the store, so it spends no budget.
            await otp.require(
                otp.Scope.SUBJECT_REGISTER,
                f"{uuid}:{medium}",
                codes[medium] or "",
                consume=False,
            )
        except (BadRequest, RateLimited):
            await ratelimit.record_address_failure(_SIGN_UP)
            raise refused from None
    for medium in outstanding:
        await otp.discard(otp.Scope.SUBJECT_REGISTER, f"{uuid}:{medium}")
        user = await user_repo.mark_contact_verified(conn, user["id"], medium)
    if user["status"] == "pending":
        await user_repo.set_status(conn, user["id"], "active")
        refreshed = await user_repo.by_id(conn, user["id"])
        assert refreshed is not None
        user = refreshed
    token, session = await sessions.create(
        user_id=user["id"],
        user_uuid=uuid,
        role=user["role"],
        ip_address=ip_address,
        user_agent=user_agent,
        mfa_verified=True,
    )
    await audit.record(
        conn,
        event=Event.OTP_VERIFIED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        actor_user_id=user["id"],
        detail={"flow": "registration", "mediums": outstanding},
    )
    await audit.record(
        conn,
        event=Event.LOGIN_SUCCEEDED,
        entity_type="auth_user",
        entity_id=user["id"],
        subject_user_id=user["id"],
        actor_user_id=user["id"],
        detail={"method": "registration"},
    )
    return {"token": token, "session": session, "user": user, "max_age": settings.session_ttl_s}


# ------------------------------------------- moved from the router (ARCH-5)
async def record_sign_out(conn: Conn, *, user_id: int) -> None:
    """The record that a session was ended by its owner; the caller ends it."""
    await audit.record(
        conn,
        event=Event.LOGOUT,
        entity_type="auth_user",
        entity_id=user_id,
        subject_user_id=user_id,
    )


async def record_session_revoked(conn: Conn, *, user_id: int, session_uuid: str) -> None:
    """The record that she ended one of her own sessions from the account page."""
    await audit.record(
        conn,
        event=Event.USER_SESSIONS_REVOKED,
        entity_type="auth_user",
        entity_id=user_id,
        subject_user_id=user_id,
        detail={"session": session_uuid, "self_service": True},
    )
