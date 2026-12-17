"""Authentication and session - 12 endpoints.

Staff sign-in is two-step where MFA applies: `/auth/login` returns
`mfa_required: true` and a partial session that authorises only
`/auth/mfa/verify`. No other endpoint accepts it.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Query, Request, Response, status
from fastapi.responses import RedirectResponse
from pydantic import EmailStr, Field

from cmp.api.dependencies import (
    CurrentUser,
    PartialUser,
    clear_session_cookies,
    set_session_cookies,
)
from cmp.auth.authentication import service as auth_service
from cmp.auth.sessions import service as sessions
from cmp.core.config import settings
from cmp.core.errors import NotFound, Unauthenticated
from cmp.core.portal_address import portal_base
from cmp.db.pool import connection, transaction
from cmp.schemas.common import Acknowledged, OtpCode, Out, Password, Schema
from cmp.validation import Mobile

router = APIRouter(prefix="/auth", tags=["auth"])


# ------------------------------------------------------------------- schemas
class LoginRequest(Schema):
    login: Annotated[str, Field(min_length=3, max_length=255, description="Email or username")]
    password: Annotated[str, Field(min_length=1, max_length=128)]


class LoginResponse(Out):
    mfa_required: bool
    user_uuid: UUID | None = None
    message: str


class MfaVerifyRequest(Schema):
    code: OtpCode


class RegisterBody(Schema):
    """Self-registration. Note what is *not* here: a role.

    The role is written by the service as `data_subject`. Accepting one from an
    unauthenticated body is how a sign-up form becomes a way to mint a DPO.
    """

    full_name: Annotated[str, Field(min_length=2, max_length=120)]
    mobile: Mobile
    #: "I confirm I am over 18 years" (0078). Sign-up is refused without it;
    #: no date of birth is asked.
    adult_confirmed: bool = False
    email: EmailStr | None = None


class OtpRequestBody(Schema):
    contact: Annotated[
        str, Field(min_length=3, max_length=255, description="Registered email or mobile")
    ]


class OtpVerifyBody(Schema):
    contact: Annotated[str, Field(min_length=3, max_length=255)]
    code: OtpCode


class MeResponse(Out):
    uuid: UUID
    full_name: str
    #: None for a data principal who registered with a mobile alone. Since
    #: 0015 the mobile is what she must have; the email is optional. A model
    #: that still required it turned her first "who am I" into a 500, and the
    #: console read that as sign-in failing.
    email: str | None
    #: The contact she signs in with. Shown on her profile, where an account
    #: with no email otherwise showed nothing about how it is reached.
    mobile: str | None = None
    #: A second address she added herself; signs her in once confirmed.
    secondary_email: str | None
    #: When each contact last answered a code. None means it never has.
    mobile_verified_at: datetime | None
    email_verified_at: datetime | None
    secondary_email_verified_at: datetime | None
    #: What this session acts as. A member of staff signed in on the
    #: data-principal portal is `data_subject` here, whatever their account.
    role: str
    #: What the account row says. For telling somebody they are using their
    #: staff account as a data principal; never for deciding anything.
    account_role: str
    #: The office this session reads and writes in (ADR 0032): `rnd` or `hr`
    #: for a staff session in one, null for one across both.
    office: str | None = None
    person_type: str | None
    status: str
    #: Served as stored - sealed - and opened by the portal. See `MeOut`.
    dob: str | None = None
    is_minor: bool | None = None
    #: When the person confirmed they are 18 or over (0078); None until then.
    adult_confirmed_at: datetime | None = None
    mfa_verified: bool
    session_expires_at: datetime
    nav: list[str]
    #: The address links to the data principal's portal start with (0072):
    #: the one the administrator set, else the configured one.
    portal_url: str | None = None
    #: Resources the role may write - the interface offers controls from this.
    writes: list[str] = Field(default_factory=list)


class PasswordChange(Schema):
    current_password: Annotated[str, Field(min_length=1, max_length=128)]
    new_password: Password


class ResetRequest(Schema):
    email: EmailStr


class ResetConfirm(Schema):
    email: EmailStr
    code: OtpCode
    new_password: Password


class SessionInfo(Out):
    uuid: UUID
    created_at: datetime
    last_seen_at: datetime
    expires_at: datetime
    ip_address: str | None
    user_agent: str | None
    mfa_verified: bool
    current: bool = False


# --------------------------------------------------------------------- routes
@router.post("/login", response_model=LoginResponse, summary="Staff sign-in")
async def login(body: LoginRequest, request: Request, response: Response) -> dict[str, Any]:
    async with transaction() as conn:
        result = await auth_service.authenticate(
            conn,
            login=body.login,
            password=body.password,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )

    set_session_cookies(
        response,
        result["token"],
        result["session"].csrf_token,
        max_age=result["max_age"],
    )
    if result["mfa_required"]:
        return {
            "mfa_required": True,
            "user_uuid": result["user"]["uuid"],
            "message": "A verification code has been sent.",
        }
    return {"mfa_required": False, "user_uuid": result["user"]["uuid"], "message": "Signed in."}


@router.post("/mfa/verify", response_model=Acknowledged, summary="Complete stepped-up sign-in")
async def mfa_verify(
    body: MfaVerifyRequest, request: Request, response: Response, principal: PartialUser
) -> dict[str, Any]:
    token = request.cookies.get(settings.cookie_name)
    if not token:
        raise Unauthenticated("Sign in to continue")

    async with transaction() as conn:
        result = await auth_service.verify_mfa(
            conn, user_uuid=principal.uuid, code=body.code, token=token
        )

    set_session_cookies(response, token, result["session"].csrf_token, max_age=result["max_age"])
    return {"ok": True, "message": "Verified."}


@router.post("/mfa/resend", response_model=Acknowledged, summary="Resend the MFA code")
async def mfa_resend(principal: PartialUser) -> dict[str, Any]:
    async with connection() as conn:
        from cmp.db.repositories import users as user_repo

        user = await user_repo.by_id(conn, principal.user_id)
        if not user:
            raise Unauthenticated("Sign in to continue")
        await auth_service.resend_mfa(conn, user_uuid=principal.uuid, email=user["email"])
    return {"ok": True, "message": "A new code has been sent."}


@router.post(
    "/register",
    response_model=Acknowledged,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Data-subject self-registration",
)
async def register(body: RegisterBody) -> dict[str, Any]:
    """Create a data-principal account and send a sign-in code.

    202 rather than 201: the account is not usable until the code is verified,
    and returning 201 Created would tell an unauthenticated caller that this
    contact was new - which is the one thing the identical response below is
    there to withhold.

    Staff accounts are not created this way. An administrator invites them, and
    this endpoint writes the role itself rather than reading it.
    """
    async with transaction() as conn:
        await auth_service.register_data_subject(
            conn,
            full_name=body.full_name,
            mobile=body.mobile,
            adult_confirmed=body.adult_confirmed,
            email=str(body.email) if body.email else None,
        )
    # Identical whether the contact was new or a sign-up never finished; an
    # account already there was refused above with 409 contact_taken.
    return {
        "ok": True,
        "message": "We have sent a code to each contact you gave. Enter them to finish.",
    }


class EmployeeCheckBody(Schema):
    email: EmailStr


class EmployeeCheckOut(Out):
    #: active | inactive | failed | not_checked (switched off, or not a company address)
    result: str
    #: What to show; None when nothing was checked.
    message: str | None


@router.post(
    "/employee-check",
    response_model=EmployeeCheckOut,
    summary="Before a portal code: is this an active employee?",
)
async def employee_check_before_code(body: EmployeeCheckBody, request: Request) -> dict[str, Any]:
    """Asked by the portal before it sends a code to an address on the
    organisation's domains, so the person is told the answer (2026-11-30).
    Nobody is refused: the portal then carries on as for anyone. Rate limited
    per address and per caller - the answer says whether the organisation
    lists an address as a current employee."""
    from cmp.auth.rate_limit import service as ratelimit
    from cmp.domain.employees import check

    email = str(body.email).strip().lower()
    await ratelimit.enforce(
        "employee_precheck_ip",
        request.client.host if request.client else "unknown",
        limit=30,
        window_s=3600,
        message="Too many checks from here. Try again later.",
    )
    await ratelimit.enforce(
        "employee_precheck",
        ratelimit.contact_key(email),
        limit=5,
        window_s=3600,
        message="Too many checks for this address. Try again later.",
    )
    async with transaction() as conn:
        return await check.before_code(conn, email)


@router.post("/otp/request", response_model=Acknowledged, summary="Data-subject sign-in code")
async def otp_request(body: OtpRequestBody) -> dict[str, Any]:
    async with transaction() as conn:
        await auth_service.request_subject_otp(conn, contact=body.contact)
    # A contact no account carries was refused above (404 account_not_found).
    return {"ok": True, "message": "We have sent a code to that contact."}


class RegisterVerifyBody(Schema):
    mobile: Mobile
    mobile_code: OtpCode | None = None
    email_code: OtpCode | None = None


@router.post(
    "/register/verify",
    response_model=Acknowledged,
    summary="Finish sign-up: every medium given answers with its code",
)
async def register_verify(
    body: RegisterVerifyBody, request: Request, response: Response
) -> dict[str, Any]:
    async with transaction() as conn:
        result = await auth_service.confirm_registration(
            conn,
            mobile=body.mobile,
            mobile_code=body.mobile_code,
            email_code=body.email_code,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )
    set_session_cookies(
        response, result["token"], result["session"].csrf_token, max_age=result["max_age"]
    )
    return {"ok": True, "message": "Your account is ready. You are signed in."}


@router.post("/otp/verify", response_model=Acknowledged, summary="Data-subject sign-in")
async def otp_verify(body: OtpVerifyBody, request: Request, response: Response) -> dict[str, Any]:
    async with transaction() as conn:
        result = await auth_service.verify_subject_otp(
            conn,
            contact=body.contact,
            code=body.code,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )
    set_session_cookies(
        response, result["token"], result["session"].csrf_token, max_age=result["max_age"]
    )
    return {"ok": True, "message": "Signed in."}


@router.post("/logout", response_model=Acknowledged, summary="End this session")
async def logout(request: Request, response: Response, principal: PartialUser) -> dict[str, Any]:
    """End this session - a full one, or one still waiting for its second factor.

    A partial session is accepted here on purpose: it is the only way to
    abandon a sign-in half done. Refused, a person whose code went wrong was
    held at the code step - the sign-in page sends a partial session there - and
    could never reach "Forgotten your password?". Ending a session grants
    nothing, so accepting the half-authenticated one widens nothing.
    """
    token = request.cookies.get(settings.cookie_name)
    if token:
        await sessions.destroy(token)
    if not principal.session.partial:
        # An abandoned sign-in never signed in, so there is no sign-out to record.
        async with transaction() as conn:
            await auth_service.record_sign_out(conn, user_id=principal.user_id)
    clear_session_cookies(response)
    return {"ok": True, "message": "Signed out."}


@router.get("/me", response_model=MeResponse, summary="Who is signed in")
async def me(principal: CurrentUser) -> dict[str, Any]:
    """The endpoint the SPA cannot work without.

    Identity, role, permitted navigation and session expiry. Without it React
    cannot decide what to render on first paint, and every other call becomes
    guesswork.
    """
    async with connection() as conn:
        return await auth_service.me_payload(
            conn, user_id=principal.user_id, session=principal.session
        )


@router.post("/password/change", response_model=Acknowledged)
async def password_change(body: PasswordChange, principal: CurrentUser) -> dict[str, Any]:
    async with transaction() as conn:
        await auth_service.change_password(
            conn,
            user_id=principal.user_id,
            current_password=body.current_password,
            new_password=body.new_password,
            current_sid=principal.session.sid,
        )
    return {"ok": True, "message": "Password changed. Other sessions have been signed out."}


@router.post("/password/reset/request", response_model=Acknowledged)
async def password_reset_request(body: ResetRequest) -> dict[str, Any]:
    async with transaction() as conn:
        await auth_service.request_password_reset(conn, email=str(body.email))
    return {"ok": True, "message": "If that account exists, a reset code has been sent."}


@router.post("/password/reset/confirm", response_model=Acknowledged)
async def password_reset_confirm(body: ResetConfirm) -> dict[str, Any]:
    async with transaction() as conn:
        await auth_service.confirm_password_reset(
            conn, email=str(body.email), code=body.code, new_password=body.new_password
        )
    return {"ok": True, "message": "Password reset. Sign in with your new password."}


@router.get("/sessions", response_model=list[SessionInfo], summary="Your active sessions")
async def list_sessions(principal: CurrentUser) -> list[dict[str, Any]]:
    live = await sessions.list_for_user(principal.user_id)
    return [{**s.to_public(), "current": s.sid == principal.session.sid} for s in live]


@router.delete(
    "/sessions/{session_uuid}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Revoke one of your sessions",
)
async def revoke_session(session_uuid: UUID, principal: CurrentUser, response: Response) -> None:
    """Scoped to the caller's own sessions.

    Without the ownership predicate, knowing a session uuid would be enough to
    sign anybody out.
    """
    revoked = await sessions.revoke_by_sid(principal.user_id, str(session_uuid))
    if not revoked:
        raise NotFound("Session")

    async with transaction() as conn:
        await auth_service.record_session_revoked(
            conn, user_id=principal.user_id, session_uuid=str(session_uuid)
        )
    if str(session_uuid) == principal.session.sid:
        clear_session_cookies(response)


# ========================================================== organisation SSO
@router.get(
    "/sso/callback",
    summary="Where the organisation's identity provider returns (ADR 0034)",
    response_class=RedirectResponse,
    status_code=status.HTTP_303_SEE_OTHER,
)
async def sso_callback(
    request: Request,
    state: Annotated[str, Query(min_length=16, max_length=128)],
    code: Annotated[str | None, Query(max_length=4096)] = None,
    error: Annotated[str | None, Query(max_length=200)] = None,
) -> RedirectResponse:
    """Continues the sign-in `state` names, once; an unknown or used state is
    a 404 that says nothing else. Otherwise back to the link, with what
    happened as `?sso=`: `ok` (signed in), `mobile` (confirm a mobile first),
    `conflict`, `invalid`, `unavailable` or `cancelled` - never the claims."""
    from cmp.auth.authentication import sso
    from cmp.infrastructure.identity import state as sso_state

    async with transaction() as conn:
        outcome = await sso.callback(
            conn,
            state=state,
            code=code,
            error=error,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
            binder=request.cookies.get(sso_state.BINDING_COOKIE),
        )
    shown = {"signed_in": "ok", "mobile_needed": "mobile"}.get(outcome.kind, outcome.kind)
    # With the stand-in (`SSO_MOCK`) the browser never left the portal, so it
    # goes back to the link on the origin it is on; a real provider returns
    # to the one registered address, and the link is named in full.
    base = "" if settings.sso_mock else portal_base()
    target = f"{base}/c/{outcome.link_token}?sso={shown}"
    response = RedirectResponse(target, status_code=status.HTTP_303_SEE_OTHER)
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store"
    if outcome.session_token and outcome.session:
        set_session_cookies(
            response,
            outcome.session_token,
            outcome.session.csrf_token,
            max_age=settings.session_ttl_s,
        )
    if outcome.pending_id:
        response.set_cookie(
            sso_state.PENDING_COOKIE,
            outcome.pending_id,
            max_age=sso_state.PENDING_TTL_S,
            httponly=True,
            secure=settings.cookie_secure,
            samesite="lax",
            domain=settings.cookie_domain,
            path="/",
        )
    else:
        # The binder has done its work (the cookie name is shared with the
        # pending id, which replaces it above when there is one).
        response.delete_cookie(sso_state.BINDING_COOKIE, path="/", domain=settings.cookie_domain)
    return response
