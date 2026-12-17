"""The public consent flow - the six endpoints a data subject actually uses.

`POST /c/{token}/consent` takes the subject from the session established by OTP
verification, never from the request body. There is no code path by which any
other role records consent for someone else.

`Referrer-Policy: no-referrer` is set on every `/c/` response and the token is
scrubbed from access logs (`cmp.api.middleware._safe_path`). A capability token
that leaks through a referer header or an access log is a capability anyone who
reads that log now holds.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Request, Response, status
from pydantic import EmailStr, Field

from cmp.api.dependencies import set_session_cookies
from cmp.api.dependencies.sessions import session_from_request
from cmp.auth.authentication import service as auth_service
from cmp.auth.authentication import sso
from cmp.auth.rate_limit import service as ratelimit
from cmp.auth.sessions import service as sessions
from cmp.core.config import settings
from cmp.core.errors import ServiceUnavailable, Unauthenticated
from cmp.core.permissions import Role
from cmp.db.pool import transaction
from cmp.domain.consent import service as service
from cmp.infrastructure.identity import state as sso_state
from cmp.schemas.common import (
    Acknowledged,
    Mobile,
    OtpCode,
    Out,
    Schema,
    ShortText,
)

router = APIRouter(tags=["public consent"])

# A token is 43 url-safe characters from 32 random bytes; bound it so a
# pathological path cannot reach the database at all.
TokenPath = Annotated[str, Field(min_length=20, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")]


class LinkView(Out):
    valid: bool
    project_name: str
    site_label: str
    notice_uuid: UUID
    available_languages: list[str]
    already_registered: bool = False
    #: How the link signs a person in (ADR 0034): `sso`, through the
    #: organisation's account, or `otp`, by a code to a contact.
    audience_mode: str = "otp"


class RegisterBody(Schema):
    full_name: ShortText
    mobile: Mobile
    #: "I confirm I am over 18 years", as on sign-up (0078): s.9 turns on it, and
    #: a new account is refused without it. No date of birth is asked.
    adult_confirmed: bool = False
    email: EmailStr | None = None
    #: Accepted for compatibility and ignored. An employee ID is never taken
    #: from an unauthenticated form: only an assertion the organisation's
    #: identity provider signed carries one (ADR 0034, open point F-8).
    organization_id: Annotated[str | None, Field(default=None, max_length=60, deprecated=True)] = (
        None
    )
    #: Ignored: the person type is the link's category's, else external.
    person_type: Annotated[str | None, Field(default=None, deprecated=True)] = None


class OtpBody(Schema):
    contact: Annotated[str, Field(min_length=3, max_length=255)]


class OtpVerifyBody(Schema):
    contact: Annotated[str, Field(min_length=3, max_length=255)]
    code: OtpCode


class ContactVerified(Acknowledged):
    #: False while another contact given at registration still has to answer.
    complete: bool = True
    remaining: list[str] = Field(default_factory=list)


class ConsentBody(Schema):
    language_code: str
    #: Accepted for compatibility with clients that echo the notice response,
    #: and ignored. The serving moment is the server's own record, written when
    #: `GET /c/{token}/notice` rendered the text to this person.
    served_at: datetime | None = Field(
        default=None,
        deprecated=True,
        description="Ignored. The server records when it served the notice.",
    )
    grants: dict[UUID, bool] = Field(
        description="Every purpose on the notice must carry an explicit answer"
    )
    action_type: str = "checkbox_click"


def _no_referrer(response: Response) -> None:
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"


@router.get("/c/{token}", response_model=LinkView, summary="Validate the link")
async def open_link(token: TokenPath, request: Request, response: Response) -> dict[str, Any]:
    """An invalid link returns a plain message and renders no notice content."""
    _no_referrer(response)
    await ratelimit.enforce(
        "public_link",
        request.client.host if request.client else "unknown",
        limit=settings.public_link_rate_per_minute,
        window_s=60,
        fail_open=False,
    )

    async with transaction() as conn:
        link, languages = await service.record_link_opened(conn, token)

    return {
        "valid": True,
        "project_name": link["project_name"],
        "site_label": link["site_label"],
        "notice_uuid": link["notice_uuid"],
        "available_languages": [
            x["language_code"] for x in languages if x["approved_at"] is not None
        ],
        # How this link signs people in now: an employee link takes the code
        # route until the organisation's sign-in is connected (ADR 0044).
        "audience_mode": "sso" if service.signs_in_with_the_organisation(link) else "otp",
    }


@router.post(
    "/c/{token}/register", response_model=Acknowledged, status_code=status.HTTP_201_CREATED
)
async def register(token: TokenPath, body: RegisterBody, response: Response) -> dict[str, Any]:
    """Create the person and set `registered_via_link_id`."""
    _no_referrer(response)
    async with transaction() as conn:
        result = await service.register_subject(
            conn,
            token=token,
            full_name=body.full_name,
            mobile=body.mobile,
            email=str(body.email) if body.email else None,
            adult_confirmed=body.adult_confirmed,
        )
    return {
        "ok": True,
        "message": (
            "Registered. We have sent a code to each contact you gave; enter them all."
            if result["created"]
            else "We already have your details. We have sent a code to confirm them."
        ),
    }


@router.post("/c/{token}/otp", response_model=Acknowledged, summary="6-digit code, 10 minutes")
async def request_code(token: TokenPath, body: OtpBody, response: Response) -> dict[str, Any]:
    _no_referrer(response)
    async with transaction() as conn:
        await service.send_contact_code(conn, token=token, contact=body.contact)
    # A contact no account carries was refused above (404 account_not_found);
    # an `sso` link sends no code and says the same sentence as ever.
    return {"ok": True, "message": "We have sent a code to that contact."}


@router.post(
    "/c/{token}/otp/verify",
    response_model=ContactVerified,
    summary="5 attempts, then the code is discarded",
)
async def verify_code(
    token: TokenPath, body: OtpVerifyBody, request: Request, response: Response
) -> dict[str, Any]:
    """Establishes the subject session that `POST /c/{token}/consent` relies on."""
    _no_referrer(response)
    async with transaction() as conn:
        result = await service.verify_contact_code(
            conn, token=token, contact=body.contact, code=body.code
        )
    if not result["complete"]:
        return {
            "ok": True,
            "complete": False,
            "remaining": result["remaining"],
            "message": "Confirmed. One more code to enter.",
        }

    user = result["user"]
    # A data principal's session whatever the account's role: a code to a
    # contact is the right strength for what she can do here and the wrong
    # strength for what a DPO can do elsewhere.
    raw, session = await auth_service.open_principal_session(
        user=user,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )
    set_session_cookies(response, raw, session.csrf_token, max_age=settings.session_ttl_s)
    return {
        "ok": True,
        "complete": True,
        "remaining": [],
        "message": "Verified. You can now read the notice.",
    }


@router.get("/c/{token}/notice", summary="Render the notice - stamps served_at")
async def serve_notice(
    token: TokenPath,
    request: Request,
    response: Response,
    language_code: str = "english",
) -> dict[str, Any]:
    """Renders the text and records, on the server, that it was served.

    The `served_at` in the response is informational. The consent call does
    not take it back: the server keeps its own record of the serving, bound to
    the person, the link and the rendition, and refuses a consent for which
    there is none. A client-supplied timestamp could claim the notice was
    shown at any convenient moment, and s.5(1) would become unfalsifiable.
    """
    _no_referrer(response)
    cookie = request.cookies.get(settings.cookie_name)
    session = await sessions.load(cookie) if cookie else None
    if (
        session is not None
        and getattr(request.state, "relayed", False)
        and session.role != Role.DATA_SUBJECT.value
    ):
        # Through the public relay only a data principal's session counts
        # (ADR 0035); this route reads the cookie itself, so it says so here.
        session = None

    async with transaction() as conn:
        return await service.serve_notice(
            conn,
            token=token,
            language_code=language_code,
            user_id=session.user_id if session else None,
        )


@router.post("/c/{token}/consent", status_code=status.HTTP_201_CREATED)
async def give_consent(
    token: TokenPath, body: ConsentBody, request: Request, response: Response
) -> dict[str, Any]:
    """Write the artefact and its grants.

    The subject is taken from the session, never from the body.
    """
    _no_referrer(response)
    if not request.cookies.get(settings.cookie_name):
        raise Unauthenticated("Confirm your contact details before consenting")
    # The one session check every cookie-authenticated write goes through,
    # CSRF header included. This route loaded the session itself until
    # 2026-10-05, and was the one write without the second layer (SEC-4).
    session = await session_from_request(request)
    if session.role != Role.DATA_SUBJECT.value:
        # Staff cannot record consent on someone's behalf through this route.
        raise Unauthenticated("This flow is for data subjects only")

    async with transaction() as conn:
        artefact = await service.capture(
            conn,
            token=token,
            user_id=session.user_id,
            language_code=body.language_code,
            grants={str(k): v for k, v in body.grants.items()},
            action_type=body.action_type,
            ip_address=request.client.host if request.client else None,
        )
    return {
        "consent_uuid": artefact["consent_uuid"],
        "recorded_at": artefact["affirmative_action_at"],
        "project_name": artefact["project_name"],
        "message": (
            "Your choices have been recorded. You can review or withdraw them at "
            "any time using the links in the notice."
        ),
    }


# ========================================================== organisation SSO
#
# An `sso` link's one way in (ADR 0034). The start answers with where to send
# the browser rather than redirecting, so the portal can say "the service did
# not answer" when the provider is down instead of leaving her on an error
# page. The callback is `GET /auth/sso/callback`, in the auth router.


class SsoStart(Out):
    redirect_url: str


class SsoMobileBody(Schema):
    mobile: Mobile


class SsoMobileVerifyBody(Schema):
    mobile: Mobile
    code: OtpCode


@router.get(
    "/c/{token}/sso/start",
    response_model=SsoStart,
    summary="Where to sign in with the organisation's account",
)
async def sso_start(token: TokenPath, request: Request, response: Response) -> dict[str, Any]:
    """404 for a link that is not `sso`; 503 when the organisation's sign-in
    is off or its provider does not answer."""
    _no_referrer(response)
    await ratelimit.enforce(
        "public_link",
        request.client.host if request.client else "unknown",
        limit=settings.public_link_rate_per_minute,
        window_s=60,
        fail_open=False,
    )
    binder = sso_state.new_binder()
    try:
        async with transaction() as conn:
            url = await sso.start(conn, token=token, binder=binder)
    except sso.SsoUnavailable as exc:
        raise ServiceUnavailable(
            "Signing in with your organisation account is not available just now",
            code="sso_unavailable",
        ) from exc
    # Ties the sign-in to this browser: the callback continues it only with
    # this cookie (login CSRF). The portal calls this through its own `/api`
    # with credentials, so the cookie lands on the origin the provider
    # returns to; `lax` is what lets it ride that cross-site top-level GET.
    response.set_cookie(
        sso_state.BINDING_COOKIE,
        binder,
        max_age=sso_state.STATE_TTL_S,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        domain=settings.cookie_domain,
        path="/",
    )
    return {"redirect_url": url}


@router.post(
    "/c/{token}/sso/mobile",
    response_model=Acknowledged,
    summary="A code to the mobile a new employee account will carry",
)
async def sso_mobile(
    token: TokenPath, body: SsoMobileBody, request: Request, response: Response
) -> dict[str, Any]:
    _no_referrer(response)
    async with transaction() as conn:
        await sso.send_mobile_code(
            conn,
            token=token,
            pending_id=request.cookies.get(sso_state.PENDING_COOKIE),
            mobile=body.mobile,
        )
    return {"ok": True, "message": "We have sent a code to that number."}


@router.post(
    "/c/{token}/sso/mobile/verify",
    response_model=Acknowledged,
    summary="Confirm the mobile; the employee account is created and signed in",
)
async def sso_mobile_verify(
    token: TokenPath, body: SsoMobileVerifyBody, request: Request, response: Response
) -> dict[str, Any]:
    _no_referrer(response)
    async with transaction() as conn:
        raw, session = await sso.confirm_mobile(
            conn,
            token=token,
            pending_id=request.cookies.get(sso_state.PENDING_COOKIE),
            mobile=body.mobile,
            code=body.code,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )
    set_session_cookies(response, raw, session.csrf_token, max_age=settings.session_ttl_s)
    response.delete_cookie(sso_state.PENDING_COOKIE, path="/")
    return {"ok": True, "message": "Confirmed. You can now read the notice."}
