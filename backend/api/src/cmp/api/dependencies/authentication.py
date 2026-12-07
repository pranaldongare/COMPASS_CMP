"""Resolving who is calling.

Three dependencies, and the difference between them is the difference between
three security postures:

* `current_principal` — a full session. Anything else is 401.
* `partial_principal` — a session that has passed the password but not the
  second factor. It authorises exactly one route, the MFA verify endpoint, and
  nothing else. Giving it a name of its own is what stops it being accepted
  where a full session was meant.
* `optional_principal` — for endpoints that behave differently when signed in
  but do not require it. Returns None rather than raising.

None of them decide *permission*. They answer "who is this"; `authorization.py`
answers "may they".
"""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends, Request

from cmp.api.dependencies.sessions import session_from_request
from cmp.auth.identity import Principal
from cmp.core.context import bind_actor
from cmp.core.errors import Forbidden, MfaRequired, Unauthenticated
from cmp.core.permissions import Role


async def current_principal(request: Request) -> Principal:
    """A fully authenticated caller. Partial (pre-MFA) sessions are refused here.

    A partial session authorises three routes - `/auth/mfa/verify`,
    `/auth/mfa/resend` and `/auth/logout` (to abandon the sign-in) - which
    depend on `partial_principal` instead. No other endpoint accepts it.
    """
    session = await session_from_request(request)
    if session.partial:
        raise MfaRequired("Multi-factor verification is required")

    bind_actor(session.user_id, session.user_uuid, session.role, session.office)
    _mark_signed_in(request, session.user_id, session.role)
    return Principal(
        user_id=session.user_id,
        uuid=session.user_uuid,
        role=Role(session.role),
        session=session,
    )


def _mark_signed_in(request: Request, user_id: int, role: str) -> None:
    """Tell the access log who this was, for the signed-in counts (ADR 0051).

    The access log put an empty dict in `request.state.traffic` before the
    request went in; it is filled here, and read there once the response is
    made. Only the account number and staff-or-principal, which are hashed
    before they are counted and never logged.
    """
    holder = getattr(request.state, "traffic", None)
    if isinstance(holder, dict):
        holder["person"] = (user_id, "principal" if role == Role.DATA_SUBJECT.value else "staff")


async def partial_principal(request: Request) -> Principal:
    """The half-authenticated caller between password and MFA."""
    session = await session_from_request(request)
    bind_actor(session.user_id, session.user_uuid, session.role, session.office)
    return Principal(
        user_id=session.user_id,
        uuid=session.user_uuid,
        role=Role(session.role),
        session=session,
    )


async def optional_principal(request: Request) -> Principal | None:
    """For routes that behave differently when signed in but do not require it."""
    try:
        return await current_principal(request)
    except (Unauthenticated, MfaRequired, Forbidden):
        return None


CurrentUser = Annotated[Principal, Depends(current_principal)]
PartialUser = Annotated[Principal, Depends(partial_principal)]
MaybeUser = Annotated[Principal | None, Depends(optional_principal)]
