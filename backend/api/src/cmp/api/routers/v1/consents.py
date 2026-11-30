"""Consent links (4) and consent staff views (5).

Staff see consent status and contact details, and no other personal data. Every
status here derives from `v_current_consent`, never from a stored status column -
a denormalised status is a second copy of the truth, and the copy goes stale.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import Field

from cmp.api.dependencies import Paging, RequireResource, RequireRole, reject_unknown_filters
from cmp.api.uploads import generated
from cmp.core.errors import NotFound, ValidationFailed
from cmp.core.pagination import PageRequest
from cmp.core.permissions import Role
from cmp.core.security import unseal_token
from cmp.db.pool import connection, transaction
from cmp.db.repositories import consent as repo
from cmp.db.repositories import projects as project_repo
from cmp.domain.consent import record as consent_record
from cmp.domain.consent import service as consent_service
from cmp.schemas.common import Acknowledged, Out, Page, Schema

router = APIRouter(tags=["consent"])

consent_paging = Paging(repo.LIST_SORTS, "-affirmative_action_at")

LinkReader = Annotated[Any, Depends(RequireResource("link"))]
LinkWriter = Annotated[Any, Depends(RequireResource("link", write=True))]


class LinkTermsIn(Schema):
    """A link's new expiry and, when given, its use limit (`null`: no limit).
    Left out, the limit stays as it is."""

    expires_at: datetime
    max_uses: Annotated[int | None, Field(default=None, ge=1, le=100_000)] = None
    reason: Annotated[str, Field(min_length=1, max_length=2000)]


class RemintIn(Schema):
    """Optional: the replacement's own expiry and use limit. Left out, the
    replacement keeps the old link's."""

    expires_at: datetime | None = None
    max_uses: Annotated[int | None, Field(default=None, ge=1, le=100_000)] = None


class LinkTermsOut(Out):
    link_uuid: UUID
    status: str
    expires_at: datetime
    max_uses: int | None
    use_count: int


class LinkChangeOut(Out):
    change_uuid: UUID
    changed_at: datetime
    renewed: bool
    expires_before: datetime
    expires_after: datetime
    max_uses_before: int | None
    max_uses_after: int | None
    #: Sealed; opened in the browser.
    reason: str
    #: Sealed.
    changed_by_name: str | None


ConsentReader = Annotated[Any, Depends(RequireResource("consent"))]
#: Who may take a consent record away as a PDF (2026-10-15): those who read
#: consents in full. Not the R&D User, whose consent access is the summary
#: counts; the scope of each is still the query's.
RecordReader = Annotated[
    Any,
    Depends(RequireRole(Role.DPO, Role.DCO, Role.DCO_ADMIN, Role.RCO, Role.LEGAL, Role.HR_USER)),
]


class LinkOut(Out):
    link_uuid: UUID
    expires_at: datetime
    max_uses: int | None
    use_count: int
    status: str
    created_at: datetime
    revoked_at: datetime | None = None
    site_uuid: UUID
    site_label: str
    notice_uuid: UUID
    notice_code: str
    version: int
    #: The shareable path, where the link can still be recovered.
    #:
    #: `None` for anything minted before links were sealed - their tokens were
    #: never kept. Declared here because a response model drops what it does not
    #: name, and a field that is selected, resolved and then silently absent is
    #: a bug that looks like an empty screen.
    url_path: str | None = None


class LinkStats(Out):
    use_count: int
    max_uses: int | None
    uses_remaining: int | None
    registrations: int
    consents: int
    withdrawals: int
    declines: int


class ConsentRow(Out):
    consent_uuid: UUID
    #: The consent's, the person's and the project's own numbers, shown as
    #: their IDs and carried to the Data Collection Tool (2026-11-12). To
    #: read and to quote; no route takes one in.
    consent_no: int
    person_no: int
    project_no: int
    subject_uuid: UUID
    subject_name: str
    subject_email: str | None
    subject_mobile: str | None
    site_uuid: UUID
    site_label: str
    served_at: datetime
    affirmative_action_at: datetime
    action_type: str
    is_withdrawal: bool
    consent_status: str
    granted_count: int
    refused_count: int


link_paging = Paging(repo.LINK_SORTS, "-created_at")


class LinkListRow(LinkOut):
    project_uuid: UUID
    project_name: str
    registrations: int


class ConsentListRow(ConsentRow):
    project_uuid: UUID
    project_name: str


class ConsentArtefactOut(Out):
    """One consent record, in full.

    Declared rather than returned as a bare dict so the scoped query's
    internal columns cannot ship to a client by accident. Three numbers do
    ship, on purpose (the product owner, 2026-11-12): the consent's, the
    person's and the project's own, as `*_no`, because the Data Collection Tool
    and the people who run a collection quote them. They are for reading:
    every route still names a record by its uuid, so a number that can be
    guessed opens nothing.
    """

    consent_uuid: UUID
    consent_no: int
    person_no: int
    project_no: int
    subject_uuid: UUID
    subject_name: str
    subject_email: str | None
    subject_mobile: str | None
    project_uuid: UUID
    project_name: str
    site_uuid: UUID
    site_label: str
    notice_uuid: UUID
    notice_code: str
    version: int
    language_code: str
    # The evidence trio: what she was shown, when she was shown it, and when she
    # acted. `served_at` is server-stamped; the client never supplies it.
    notice_content_hash: str
    served_at: datetime
    affirmative_action_at: datetime
    action_type: str
    is_withdrawal: bool
    created_at: datetime


class GrantOut(Out):
    purpose_uuid: UUID
    purpose_code: str
    name: str
    description: str
    uses: str
    lawful_basis: str
    data_categories: list[str]
    # A Postgres `interval`, which psycopg hands back as a timedelta and pydantic
    # serialises as an ISO-8601 duration ("P1Y"). Declared as timedelta rather
    # than str so the contract says what the wire actually carries - the client
    # formats it for reading.
    retention_period: timedelta
    granted: bool


class ConsentAssetOut(Out):
    asset_uuid: UUID
    asset_type: str
    source_asset_ref: str
    storage_ref: str | None = None
    has_unmapped_subjects: bool
    created_at: datetime
    subject_role: str | None
    disposition: str | None
    disposition_at: datetime | None
    collection_uuid: UUID
    collected_on: date
    source_code: str
    source_name: str
    project_uuid: UUID
    project_name: str


# ===================================================== cross-project listings
def with_url(row: dict[str, Any]) -> dict[str, Any]:
    """Attach the shareable path to a link row, where it can be recovered.

    `None` for anything minted before links were sealed - those tokens were
    never kept, and the interface has to say so rather than render an empty
    link. The sealed value never leaves the process: it is decrypted here and
    only the path goes out.
    """
    token = unseal_token(row.pop("token_sealed", None))
    return {**row, "url_path": consent_service.link_path(token) if token else None}


@router.get("/links", response_model=Page[LinkListRow], summary="All links in scope")
async def list_all_links(
    request: Request,
    principal: LinkReader,
    page: Annotated[PageRequest, Depends(link_paging)],
    link_status: Annotated[str | None, Query(alias="status")] = None,
    project: Annotated[UUID | None, Query()] = None,
    expiring: Annotated[int | None, Query(ge=1, le=365)] = None,
) -> dict[str, Any]:
    """Every consent link in scope, with its registration count.

    Registrations are the number that matters operationally: it counts everyone
    who came through the link, including anyone who registered and abandoned
    before consenting, who leaves no artefact to trace.
    """
    # `expiring`: live and running out within that many days (2026-11-30).
    reject_unknown_filters(request, {"status", "project", "expiring"})
    async with connection() as conn:
        items, cursor, total = await repo.list_all_links(
            conn,
            page,
            role=principal.role,
            user_id=principal.user_id,
            status=link_status,
            project_uuid=str(project) if project else None,
            expiring_days=expiring,
        )
    return {"items": [with_url(i) for i in items], "next_cursor": cursor, "total": total}


@router.get("/consents", response_model=Page[ConsentListRow], summary="All consents in scope")
async def list_all_consents(
    request: Request,
    principal: ConsentReader,
    page: Annotated[PageRequest, Depends(consent_paging)],
    consent_status: Annotated[str | None, Query(alias="status")] = None,
    project: Annotated[UUID | None, Query()] = None,
    site: Annotated[UUID | None, Query()] = None,
    date_from: Annotated[datetime | None, Query(alias="from")] = None,
    date_to: Annotated[datetime | None, Query(alias="to")] = None,
    #: The data subject: part of the name, or a whole email or mobile.
    q: Annotated[str | None, Query(max_length=255)] = None,
) -> dict[str, Any]:
    """Every current consent in scope. Status is derived, never stored:
    consented (every purpose), partial (some), declined, withdrawn. Filtered
    by project, site, status, and when it was given (`from` and `to`,
    both inclusive).

    `q` finds one data subject's records: three or more letters of the name,
    or a whole email address or mobile number. A name is sealed and is found
    by its parts, so a shorter term cannot be searched for and is refused
    (422) rather than answered with an empty list that would read as "no such
    person"."""
    reject_unknown_filters(request, {"status", "project", "site", "from", "to", "q"})
    term = (q or "").strip()
    if term and "@" not in term and not any(c.isdigit() for c in term) and len(term) < 3:
        raise ValidationFailed("Enter three or more letters of the name", field="q")
    async with connection() as conn:
        items, cursor, total = await repo.list_all_consents(
            conn,
            page,
            role=principal.role,
            user_id=principal.user_id,
            status=consent_status,
            project_uuid=str(project) if project else None,
            site_uuid=str(site) if site else None,
            date_from=date_from,
            date_to=date_to,
            person=term or None,
        )
    return {"items": items, "next_cursor": cursor, "total": total}


# ============================================================ consent records
@router.get(
    "/consents/{consent_uuid}/record",
    summary="The consent record as a PDF, for audit",
    response_class=Response,
    responses={200: {"content": {"application/pdf": {}}}},
)
async def consent_record_pdf(consent_uuid: UUID, principal: RecordReader) -> Response:
    """What was decided, against which notice, in which words, when: the
    person's name and one masked contact, the decision per purpose, the
    history, and the notice text as shown, with its hash. A JSON copy is
    embedded in the PDF. Each download is audited."""
    async with transaction() as conn:
        payload, name = await consent_record.for_staff(
            conn, str(consent_uuid), role=principal.role, user_id=principal.user_id
        )
    return generated(payload, name, "application/pdf")


@router.get(
    "/consent-records",
    summary="Consent records as PDFs in a ZIP, with a manifest, for a downstream store",
    response_class=Response,
    responses={200: {"content": {"application/zip": {}}}},
)
async def consent_records_archive(
    request: Request,
    principal: RecordReader,
    project: Annotated[UUID | None, Query()] = None,
    site: Annotated[UUID | None, Query()] = None,
    date_from: Annotated[datetime | None, Query(alias="from")] = None,
    date_to: Annotated[datetime | None, Query(alias="to")] = None,
) -> Response:
    """**Every** consent record in scope whose decision falls in the range -
    withdrawals and the decisions they superseded alike, not only the current
    ones - one PDF each, and `manifest.csv` with each file's SHA-256 and
    identifiers (no names). At most 200 per archive: more is refused with
    the count (`archive_too_large`), so a scheduled pull narrows its range."""
    reject_unknown_filters(request, {"project", "site", "from", "to"})
    async with transaction() as conn:
        payload, name, _count = await consent_record.archive(
            conn,
            role=principal.role,
            user_id=principal.user_id,
            project_uuid=str(project) if project else None,
            site_uuid=str(site) if site else None,
            date_from=date_from,
            date_to=date_to,
        )
    return generated(payload, name, "application/zip")


class ConsentRecordsIn(Schema):
    #: The consent IDs whose records to download. Up to 200; repeats count once.
    consent_uuids: Annotated[list[UUID], Field(min_length=1, max_length=200)]


@router.post(
    "/consent-records",
    summary="The consent records a list of consent IDs names, as PDFs in a ZIP",
    response_class=Response,
    responses={200: {"content": {"application/zip": {}}}},
)
async def consent_records_by_id(body: ConsentRecordsIn, principal: RecordReader) -> Response:
    """For a list an auditor or the downstream store supplies. **All or none**:
    an ID that does not exist or is outside your scope refuses the request
    (422 `consent_records_not_found`, each such ID in `not_found`), so a list is
    never answered by a quietly shorter archive. Same ZIP and manifest as the
    filtered archive; every copy is audited."""
    async with transaction() as conn:
        payload, name, _count = await consent_record.archive_of_ids(
            conn,
            [str(u) for u in body.consent_uuids],
            role=principal.role,
            user_id=principal.user_id,
        )
    return generated(payload, name, "application/zip")


# ==================================================================== links
@router.get("/projects/{project_uuid}/links", response_model=list[LinkOut])
async def list_links(project_uuid: UUID, principal: LinkReader) -> list[dict[str, Any]]:
    async with connection() as conn:
        project = await project_repo.require(
            conn, str(project_uuid), role=principal.role, user_id=principal.user_id
        )
        links = await repo.links_for_project(conn, project["project_id"])
        return [with_url(link) for link in links]


@router.get("/links/{link_uuid}", response_model=LinkOut)
async def get_link(link_uuid: UUID, principal: LinkReader) -> dict[str, Any]:
    async with connection() as conn:
        link = await repo.link_by_uuid(
            conn, str(link_uuid), role=principal.role, user_id=principal.user_id
        )
        if not link:
            raise NotFound("Consent link")
        return with_url(link)


@router.get("/links/{link_uuid}/stats", response_model=LinkStats)
async def link_stats(link_uuid: UUID, principal: LinkReader) -> dict[str, Any]:
    """Opens, registrations, consents, declines and the remaining use cap.

    Registrations counts everyone who came through the link - including anyone
    who registered and abandoned before consenting, who leaves no artefact to
    trace. If a link circulates beyond its intended population, that gap is the
    first sign.
    """
    async with connection() as conn:
        link = await repo.link_by_uuid(
            conn, str(link_uuid), role=principal.role, user_id=principal.user_id
        )
        if not link:
            raise NotFound("Consent link")
        return await repo.link_stats(conn, link["link_id"])


@router.post(
    "/links/{link_uuid}/terms",
    response_model=LinkTermsOut,
    summary="Change a link's expiry or use limit, keeping its URL",
)
async def change_link_terms(
    link_uuid: UUID, body: LinkTermsIn, principal: LinkWriter
) -> dict[str, Any]:
    """Later or sooner, with a reason. A link that has run out comes back with
    the same URL; a revoked one cannot. The limit cannot fall below the uses
    already made. Every change is kept, its reason sealed (0077)."""
    from cmp.domain.consent.service import _KEEP

    async with transaction() as conn:
        return await consent_service.change_link_terms(
            conn,
            str(link_uuid),
            expires_at=body.expires_at,
            max_uses=body.max_uses if "max_uses" in body.model_fields_set else _KEEP,
            reason=body.reason,
            role=principal.role,
            actor_id=principal.user_id,
        )


@router.get(
    "/links/{link_uuid}/changes",
    response_model=list[LinkChangeOut],
    summary="Every change to a link's expiry or use limit",
)
async def link_changes(link_uuid: UUID, principal: LinkReader) -> list[dict[str, Any]]:
    async with connection() as conn:
        link = await repo.link_by_uuid(
            conn, str(link_uuid), role=principal.role, user_id=principal.user_id
        )
        if not link:
            raise NotFound("Consent link")
        return await repo.link_changes(conn, int(link["link_id"]))


@router.post("/links/{link_uuid}/remint", summary="Replace a link with a fresh one")
async def remint_link(
    link_uuid: UUID, principal: LinkReader, body: RemintIn | None = None
) -> dict[str, Any]:
    """Revoke this link and mint a replacement for the same site.

    This predates 0011, when the token genuinely could not be shown twice: the
    database held only a keyed digest, and a link whose URL was lost at mint time
    was unrecoverable. Links minted since are sealed as well as digested, so the
    URL can be read back from the register - but replacing a link is still the
    right move when one has leaked rather than been lost, and for the links
    minted before sealing existed.

    Both halves happen in one transaction. A revoke that succeeded without its
    replacement would leave a site with no way to collect and somebody wondering
    why; a mint without the revoke would leave two live links for one site, and
    the older one is exactly the one nobody is tracking.

    The old link stays in the register as `revoked`, with its use count. That is
    the point of replacing rather than editing: the consents gathered through it
    still point at it, and the record still says when it stopped working.
    """
    async with transaction() as conn:
        from cmp.domain.consent.service import _KEEP

        terms = body or RemintIn()
        link, fresh = await consent_service.replace_link(
            conn,
            str(link_uuid),
            role=principal.role,
            actor_id=principal.user_id,
            expires_at=terms.expires_at,
            max_uses=terms.max_uses if "max_uses" in terms.model_fields_set else _KEEP,
        )

    return {
        "link_uuid": fresh["link_uuid"],
        "replaced_link_uuid": link["link_uuid"],
        "token": fresh["token"],
        "url_path": consent_service.link_path(fresh["token"]),
        "expires_at": fresh["expires_at"],
        "max_uses": fresh["max_uses"],
        "warning": (
            "The previous link has been revoked and no longer resolves. The new "
            "link can be read back from the register if it is lost."
        ),
    }


@router.post("/links/{link_uuid}/revoke", response_model=Acknowledged)
async def revoke_link(link_uuid: UUID, principal: LinkReader) -> dict[str, Any]:
    async with transaction() as conn:
        await consent_service.revoke_link(
            conn, str(link_uuid), role=principal.role, actor_id=principal.user_id
        )
    return {"ok": True, "message": "Link revoked. It no longer resolves."}


# ========================================================== staff consent views
@router.get("/projects/{project_uuid}/consents", response_model=Page[ConsentRow])
async def list_consents(
    project_uuid: UUID,
    request: Request,
    principal: ConsentReader,
    page: Annotated[PageRequest, Depends(consent_paging)],
    site: Annotated[UUID | None, Query()] = None,
    consent_status: Annotated[str | None, Query(alias="status")] = None,
    date_from: Annotated[datetime | None, Query(alias="from")] = None,
    date_to: Annotated[datetime | None, Query(alias="to")] = None,
) -> dict[str, Any]:
    reject_unknown_filters(request, {"site", "status", "from", "to"})
    async with connection() as conn:
        project = await project_repo.require(
            conn, str(project_uuid), role=principal.role, user_id=principal.user_id
        )
        items, cursor, total = await repo.list_for_project(
            conn,
            page,
            project_id=project["project_id"],
            site_uuid=str(site) if site else None,
            status=consent_status,
            date_from=date_from,
            date_to=date_to,
        )
    return {"items": items, "next_cursor": cursor, "total": total}


@router.get("/projects/{project_uuid}/consents/summary")
async def consents_summary(project_uuid: UUID, principal: ConsentReader) -> dict[str, Any]:
    async with connection() as conn:
        project = await project_repo.require(
            conn, str(project_uuid), role=principal.role, user_id=principal.user_id
        )
        return await project_repo.consent_counts(conn, project["project_id"])


@router.get("/consents/{consent_uuid}", response_model=ConsentArtefactOut)
async def get_consent(consent_uuid: UUID, principal: ConsentReader) -> dict[str, Any]:
    async with connection() as conn:
        artefact = await repo.artefact_scoped(
            conn, str(consent_uuid), role=principal.role, user_id=principal.user_id
        )
        if not artefact:
            raise NotFound("Consent record")
        return artefact


@router.get("/consents/{consent_uuid}/grants", response_model=list[GrantOut])
async def consent_grants(consent_uuid: UUID, principal: ConsentReader) -> list[dict[str, Any]]:
    async with connection() as conn:
        artefact = await repo.artefact_scoped(
            conn, str(consent_uuid), role=principal.role, user_id=principal.user_id
        )
        if not artefact:
            raise NotFound("Consent record")
        return await repo.grants_of(conn, artefact["consent_id"])


@router.get(
    "/consents/{consent_uuid}/assets",
    response_model=list[ConsentAssetOut],
    summary="Which assets contain this person",
)
async def consent_assets(consent_uuid: UUID, principal: ConsentReader) -> list[dict[str, Any]]:
    """The reverse lookup an erasure request depends on.

    It is the reason `asset_consent` exists: without it, "delete everything of
    mine" has no way to find the frames she appears in.
    """
    async with connection() as conn:
        artefact = await repo.artefact_scoped(
            conn, str(consent_uuid), role=principal.role, user_id=principal.user_id
        )
        if not artefact:
            raise NotFound("Consent record")
        return await repo.assets_for_consent(conn, artefact["consent_id"])
