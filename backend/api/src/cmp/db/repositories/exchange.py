"""export_log, export_line, import_batch, collection, data_asset, asset_consent.

`export_line` is three columns and it is what makes s.11(1)(b) answerable -
"who was my data shared with?" Without it the platform records *that* a
disclosure happened but not *to whom it related*, and answering means parsing
historical CSVs that may not have been retained.

Import is idempotent by construction: collections and assets upsert on
(source, source_reference). Re-submitting the same file accepts nothing and
reports zero, which is what makes at-least-once delivery safe.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from psycopg.types.json import Jsonb

from cmp.core.pagination import PageRequest, build_page
from cmp.core.permissions import Role, Scope, scope_of
from cmp.db.sql import Conn, Row, fetch_all, fetch_one, fetch_val, keyset_clause
from cmp.infrastructure.dkms import seal


def _scope(resource: str, role: Role | str, user_id: int) -> tuple[str, list[Any]]:
    """Which exports, imports and collections this caller may see.

    The scoped case delegates to the project predicate rather than restating it
    as `p.dco_user_id = %s`. That shorthand meant *the project's primary site
    owner*, which is wrong on any project with more than one collection owner:
    an RCO running the in-house lab matched nothing, so their own exports were
    invisible to them - they generated a file and then could not find it.

    The shared predicate resolves through the sites a caller actually runs, so
    it holds however many owners a project has.
    """
    match scope_of(resource, role):
        case Scope.ALL:
            # Every row of the caller's office (ADR 0032).
            return "cmp_office_visible(p.office_id)", []
        case Scope.SCOPED:
            from cmp.db.repositories.projects import scope_predicate

            # Within the office already: the project predicate carries it.
            return scope_predicate(role, user_id)
        case Scope.OWN:
            return "p.created_by = %s AND cmp_office_visible(p.office_id)", [user_id]
        case _:
            return "FALSE", []


#: The collection owners: their project scope is "a project I run a site of",
#: which is wider than what they may see *inside* it. Exports and collections
#: carry people from particular sites, so for these roles the project predicate
#: is narrowed to the sites they run (`site_scope_predicate`).
_SITE_BOUND = frozenset({Role.DCO, Role.DCO_ADMIN, Role.RCO})


def _site_bound(role: Role | str) -> bool:
    try:
        return Role(role) in _SITE_BOUND
    except ValueError:
        return False


def _export_scope(role: Role | str, user_id: int) -> tuple[str, list[Any]]:
    """Which exports this caller may see.

    The project predicate alone let a DCO running one site of a project open,
    list and download an export another owner generated for another site - a
    file of names, contacts and live consent links. A collection owner sees an
    export they (or somebody they cover for) generated, or one every line of
    which falls within the sites they run.
    """
    pred, params = _scope("export", role, user_id)
    if not _site_bound(role):
        return pred, params
    from cmp.db.repositories.projects import site_scope_predicate

    line_site, line_params = site_scope_predicate(role, user_id, alias="s_xl")
    own_site, own_params = site_scope_predicate(role, user_id, alias="s_xo")
    return (
        f"""({pred}) AND (
            e.exported_by = %s
            OR e.exported_by IN (SELECT delegator_user_id FROM cmp_delegators_of(%s))
            OR (NOT EXISTS (
                    SELECT 1 FROM export_line el_x
                      JOIN consent_artefact ca_x ON ca_x.consent_id = el_x.consent_id
                      JOIN consent_link cl_x     ON cl_x.link_id = ca_x.link_id
                      JOIN project_site s_xl     ON s_xl.site_id = cl_x.site_id
                     WHERE el_x.export_id = e.export_id AND NOT ({line_site}))
                AND (e.site_id IS NULL OR EXISTS (
                    SELECT 1 FROM project_site s_xo
                     WHERE s_xo.site_id = e.site_id AND ({own_site}))))
        )""",
        [*params, user_id, user_id, *line_params, *own_params],
    )


def _collection_site_scope(role: Role | str, user_id: int) -> tuple[str, list[Any]]:
    """For a collection owner, the collections (alias `c`) of the sites they run.

    A collection names the site it was taken at; one imported without a site
    falls back on its source - the owner's own (DCO, RCO), or a third party's
    (DCO Admin). Everyone else: no further narrowing.
    """
    if not _site_bound(role):
        return "TRUE", []
    from cmp.db.repositories.projects import site_scope_predicate

    site_pred, site_params = site_scope_predicate(role, user_id, alias="s_cs")
    if Role(role) is Role.DCO_ADMIN:
        source_pred = """NOT EXISTS (SELECT 1 FROM processor pr_cs
                                      WHERE pr_cs.processor_id = ds_cs.processor_id
                                        AND pr_cs.is_in_house)"""
        source_params: list[Any] = []
    else:
        source_pred = """(ds_cs.owner_user_id = %s OR ds_cs.owner_user_id IN
                          (SELECT delegator_user_id FROM cmp_delegators_of(%s)))"""
        source_params = [user_id, user_id]
    return (
        f"""(EXISTS (SELECT 1 FROM project_site s_cs
                      WHERE s_cs.site_id = c.site_id AND ({site_pred}))
             OR (c.site_id IS NULL AND EXISTS (
                   SELECT 1 FROM data_source ds_cs
                    WHERE ds_cs.source_id = c.source_id AND {source_pred})))""",
        [*site_params, *source_params],
    )


def _collection_scope(resource: str, role: Role | str, user_id: int) -> tuple[str, list[Any]]:
    pred, params = _scope(resource, role, user_id)
    site_pred, site_params = _collection_site_scope(role, user_id)
    return f"({pred}) AND {site_pred}", [*params, *site_params]


# ------------------------------------------------------------------- exports
async def create_export(
    conn: Conn,
    *,
    project_id: int,
    #: None on a project export, which covers every site the exporter could see.
    #: The rows name their own site; the column is kept for the per-site exports
    #: that predate 0010.
    site_id: int | None,
    export_type: str,
    exported_by: int,
    row_count: int,
    file_hash: str,
    #: Where the generated bytes were kept. None only when storage refused
    #: them, in which case the download re-renders and says so.
    file_ref: str | None = None,
    #: Each destination, its country and the ground the transfer rested on (S2-04).
    transfer_basis: dict[str, Any] | None = None,
) -> Row:
    row = await fetch_one(
        conn,
        """
        INSERT INTO export_log (project_id, site_id, export_type, exported_by,
                                row_count, file_hash, file_ref, transfer_basis)
        VALUES (%s, %s, %s::export_type, %s, %s, %s, %s, %s)
        RETURNING export_id, export_uuid, export_type, exported_at, row_count, file_hash,
                  file_ref, transfer_basis
        """,
        (
            project_id,
            site_id,
            export_type,
            exported_by,
            row_count,
            file_hash,
            file_ref,
            Jsonb(transfer_basis) if transfer_basis is not None else None,
        ),
    )
    assert row is not None
    return row


async def add_export_lines(
    conn: Conn, export_id: int, lines: list[tuple[int, int, int | None, str | None]]
) -> int:
    """One row per subject in the file. This is the disclosure record.

    Each line: the person, the consent, and where the row went - the processor
    running its site and that processor's country, as they were at the export.
    """
    if not lines:
        return 0
    values = ", ".join(["(%s, %s, %s, %s, %s)"] * len(lines))
    params: list[Any] = []
    for user_id, consent_id, processor_id, country in lines:
        params.extend([export_id, user_id, consent_id, processor_id, country])
    cur = await conn.execute(
        f"""INSERT INTO export_line (export_id, auth_user_id, consent_id,
                                     destination_processor_id, destination_country)
            VALUES {values}""",
        params,
    )
    return cur.rowcount


async def export_by_uuid(
    conn: Conn, export_uuid: str, *, role: Role | str, user_id: int
) -> Row | None:
    pred, params = _export_scope(role, user_id)
    return await fetch_one(
        conn,
        f"""
        SELECT e.export_id, e.export_uuid, e.export_type, e.exported_at, e.row_count,
               e.file_hash, e.file_ref, p.project_uuid, p.project_name, p.project_id,
               s.site_uuid, s.site_label,
               u.uuid AS exported_by_uuid, u.full_name AS exported_by_name
        FROM export_log e
        JOIN project p      ON p.project_id = e.project_id
        LEFT JOIN project_site s ON s.site_id = e.site_id
        JOIN auth_user u    ON u.id = e.exported_by
        WHERE e.export_uuid = %s AND ({pred})
        """,
        [export_uuid, *params],
    )


async def exports_for_project(
    conn: Conn, project_id: int, *, role: Role | str, user_id: int
) -> list[Row]:
    pred, params = _export_scope(role, user_id)
    return await fetch_all(
        conn,
        f"""
        SELECT e.export_uuid, e.export_type, e.exported_at, e.row_count, e.file_hash,
               s.site_uuid, s.site_label,
               u.uuid AS exported_by_uuid, u.full_name AS exported_by_name
        FROM export_log e
        JOIN project p      ON p.project_id = e.project_id
        LEFT JOIN project_site s ON s.site_id = e.site_id
        JOIN auth_user u    ON u.id = e.exported_by
        WHERE e.project_id = %s AND ({pred})
        ORDER BY e.exported_at DESC
        """,
        [project_id, *params],
    )


async def export_lines(conn: Conn, export_id: int) -> list[Row]:
    """Who was in a given file. Combined with the consent record it answers s.11(1)(b)."""
    return await fetch_all(
        conn,
        """
        SELECT u.uuid AS subject_uuid, u.full_name AS subject_name, u.email AS subject_email,
               ca.consent_uuid, ca.affirmative_action_at
        FROM export_line el
        JOIN auth_user u        ON u.id = el.auth_user_id
        JOIN consent_artefact ca ON ca.consent_id = el.consent_id
        WHERE el.export_id = %s
        -- The order the file was written in; the name is sealed and cannot sort.
        ORDER BY el.line_id
        """,
        (export_id,),
    )


async def disclosures_for_user(conn: Conn, user_id: int) -> list[Row]:
    """ "Who was my data shared with?" - answered from the database, not an archive."""
    return await fetch_all(
        conn,
        """
        SELECT el.consent_id, e.export_uuid, e.export_type, e.exported_at,
               p.project_uuid, p.project_name,
               s.site_uuid, s.site_label,
               pr.legal_name AS processor_name
        FROM export_line el
        JOIN export_log e   ON e.export_id = el.export_id
        JOIN project p      ON p.project_id = e.project_id
        LEFT JOIN project_site s ON s.site_id = e.site_id
        LEFT JOIN processor pr ON pr.processor_id = s.processor_id
        WHERE el.auth_user_id = %s
        ORDER BY e.exported_at DESC
        """,
        (user_id,),
    )


async def project_consents(
    conn: Conn, *, project_id: int, role: Role | str, user_id: int
) -> list[Row]:
    """Every consent on a project this caller may see, one row each.

    **Scoped by site, not by project.** A project with two collection owners is
    one project and two sets of people; the DCO running a partner campus gets
    their campus's consents and not the in-house lab's. The same predicate the
    site and consent screens use, so an export cannot become a way around a
    boundary the console enforces.

    **Consented, partial and withdrawn - not declined.** An agent working from a
    consented-only list cannot tell "withdrew, stop collecting" from "never
    turned up", and the first is the case they must act on. Somebody who only
    ever declined is excluded: exporting the details of a person who refused, to
    the people who wanted to collect from them, is the thing consent is meant to
    prevent.

    A withdrawal artefact may carry no grants at all, so the grant join is a
    LEFT one - an inner join silently dropped exactly the rows that matter most.
    """
    from cmp.db.repositories.projects import site_scope_predicate

    pred, params = site_scope_predicate(role, user_id, alias="s")

    # Each person's latest chain head first, refusals included, and only then
    # the filter. Filtering in the grouping dropped a later full refusal on v2
    # before the choice, so an older consent on v1 won and the person went out
    # in the file as consenting.
    return await fetch_all(
        conn,
        f"""
        SELECT * FROM (
        SELECT u.id AS auth_user_id, u.uuid AS subject_uuid, u.full_name, u.email,
               u.mobile, u.organization_id, u.person_type,
               ca.consent_id, ca.consent_uuid, ca.affirmative_action_at,
               ca.is_withdrawal, ca.notice_content_hash,
               n.notice_uuid, n.notice_code, n.version AS notice_version,
               s.site_uuid, s.site_label, ds.source_code,
               s.processor_id AS destination_processor_id,
               dp.legal_name AS destination_name, dp.location_country AS destination_country,
               cl.link_uuid, cl.status AS link_status, cl.expires_at AS link_expires_at,
               cl.token_sealed,
               count(*) FILTER (WHERE g.granted)     AS granted_count,
               count(*) FILTER (WHERE NOT g.granted) AS refused_count,
               array_agg(p.purpose_code ORDER BY p.purpose_code)
                 FILTER (WHERE g.granted) AS granted_purposes,
               array_agg(p.purpose_code ORDER BY p.purpose_code)
                 FILTER (WHERE g.granted AND NOT p.cross_border_permitted)
                 AS granted_not_cross_border,
               row_number() OVER (PARTITION BY u.id
                                  ORDER BY ca.affirmative_action_at DESC, ca.consent_id DESC)
                 AS head_rank
          FROM v_current_consent ca
          JOIN notice n        ON n.notice_id = ca.notice_id
          JOIN consent_link cl ON cl.link_id = ca.link_id
          JOIN project_site s  ON s.site_id = cl.site_id
          LEFT JOIN processor dp ON dp.processor_id = s.processor_id
          LEFT JOIN data_source ds ON ds.source_id = s.source_id
          JOIN auth_user u     ON u.id = ca.auth_user_id
          LEFT JOIN consent_purpose_grant g ON g.consent_id = ca.consent_id
          LEFT JOIN purpose p  ON p.purpose_id = g.purpose_id
         WHERE n.project_id = %s AND ({pred})
         GROUP BY u.id, u.uuid, u.full_name, u.email, u.mobile, u.organization_id,
                  u.person_type, ca.consent_id, ca.consent_uuid,
                  ca.affirmative_action_at, ca.is_withdrawal, ca.notice_content_hash,
                  n.notice_uuid, n.notice_code, n.version,
                  s.site_uuid, s.site_label, ds.source_code,
                  s.processor_id, dp.legal_name, dp.location_country,
                  cl.link_uuid, cl.status, cl.expires_at, cl.token_sealed
        ) heads
         WHERE heads.head_rank = 1
           AND (heads.is_withdrawal OR heads.granted_count > 0)
         -- Not by name: the name is sealed. The service sorts once it is open.
         ORDER BY heads.auth_user_id, heads.affirmative_action_at
        """,
        [project_id, *params],
    )


async def transaction_time(conn: Conn) -> datetime:
    """`now()`: when this transaction began, and so the `exported_at` an export
    written in it will carry."""
    moment: datetime = await fetch_val(conn, "SELECT now()")
    return moment


async def dct_consents(conn: Conn, *, project_id: int, role: Role | str, user_id: int) -> list[Row]:
    """Every current consent on a project this caller may see, for the DCT's list.

    Scoped as `project_consents` is, by site, and over the same rows, so the two
    exports cannot disagree about who consented. What differs is what is read:
    the person's uuid, whether they are a child (`cmp_person_is_minor`, NULL when
    nobody knows), and when the consent lapses - the earliest
    `affirmative_action_at + consent_validity_period` among the purposes
    granted, the moment `apply_retention_lapse` acts on - and not their email,
    the link or the notice. Withdrawn rows come too: the service keeps each
    person's latest consent, and a latest one withdrawn leaves them out.
    """
    from cmp.db.repositories.projects import site_scope_predicate

    pred, params = site_scope_predicate(role, user_id, alias="s")

    # The latest head per person is chosen before refusals are dropped, as in
    # `project_consents`: a later full refusal must beat an older consent.
    return await fetch_all(
        conn,
        f"""
        SELECT * FROM (
        SELECT u.id AS auth_user_id, u.uuid AS person_uuid, u.full_name, u.mobile,
               cmp_person_is_minor(u.minor_until, u.adult_confirmed_at) AS is_minor,
               ca.consent_id, ca.consent_uuid, ca.affirmative_action_at, ca.is_withdrawal,
               s.processor_id AS destination_processor_id,
               dp.location_country AS destination_country,
               count(*) FILTER (WHERE g.granted)     AS granted_count,
               count(*) FILTER (WHERE NOT g.granted) AS refused_count,
               min(ca.affirmative_action_at + p.consent_validity_period)
                 FILTER (WHERE g.granted) AS consent_expires_at,
               array_agg(p.purpose_code ORDER BY p.purpose_code)
                 FILTER (WHERE g.granted AND NOT p.cross_border_permitted)
                 AS granted_not_cross_border,
               row_number() OVER (PARTITION BY u.id
                                  ORDER BY ca.affirmative_action_at DESC, ca.consent_id DESC)
                 AS head_rank
          FROM v_current_consent ca
          JOIN notice n        ON n.notice_id = ca.notice_id
          JOIN consent_link cl ON cl.link_id = ca.link_id
          JOIN project_site s  ON s.site_id = cl.site_id
          LEFT JOIN processor dp ON dp.processor_id = s.processor_id
          JOIN auth_user u     ON u.id = ca.auth_user_id
          LEFT JOIN consent_purpose_grant g ON g.consent_id = ca.consent_id
          LEFT JOIN purpose p  ON p.purpose_id = g.purpose_id
         WHERE n.project_id = %s AND ({pred})
         GROUP BY u.id, u.uuid, u.full_name, u.mobile, u.minor_until,
                  ca.consent_id, ca.consent_uuid, ca.affirmative_action_at, ca.is_withdrawal,
                  s.processor_id, dp.location_country
        ) heads
         WHERE heads.head_rank = 1
           AND (heads.is_withdrawal OR heads.granted_count > 0)
         ORDER BY heads.auth_user_id, heads.affirmative_action_at, heads.consent_id
        """,
        [project_id, *params],
    )


async def consents_in_export(conn: Conn, export_id: int) -> list[Row]:
    """The exact rows an export disclosed, for re-rendering it.

    Read from `export_line` rather than by re-running `project_consents`. Two
    reasons, and the second is the important one.

    A download has to be the file that was generated. Re-running the query would
    return whatever matches *now*, so a consent given after the export would
    appear in a download of it - and `file_hash` would flag a mismatch on a file
    nobody had changed.

    And the scope is already baked in. `export_line` holds what this exporter
    disclosed; re-running as somebody else would rebuild it against their scope,
    which is how a DCO's download could come to contain another site's people.

    Content drift is still surfaced: a person renamed after the export changes
    the rendered bytes and the hash comparison catches it, which is the case the
    hash exists for.
    """
    return await fetch_all(
        conn,
        """
        SELECT u.uuid AS subject_uuid, u.full_name, u.email, u.mobile,
               u.organization_id, u.person_type,
               ca.consent_uuid, ca.affirmative_action_at, ca.is_withdrawal,
               ca.notice_content_hash,
               n.notice_code, n.version AS notice_version,
               s.site_label, ds.source_code,
               cl.link_uuid, cl.status AS link_status, cl.expires_at AS link_expires_at,
               cl.token_sealed,
               count(*) FILTER (WHERE g.granted)     AS granted_count,
               count(*) FILTER (WHERE NOT g.granted) AS refused_count,
               array_agg(p.purpose_code ORDER BY p.purpose_code)
                 FILTER (WHERE g.granted) AS granted_purposes
          FROM export_line el
          JOIN consent_artefact ca ON ca.consent_id = el.consent_id
          JOIN auth_user u     ON u.id = el.auth_user_id
          JOIN notice n        ON n.notice_id = ca.notice_id
          JOIN consent_link cl ON cl.link_id = ca.link_id
          JOIN project_site s  ON s.site_id = cl.site_id
          LEFT JOIN data_source ds ON ds.source_id = s.source_id
          LEFT JOIN consent_purpose_grant g ON g.consent_id = ca.consent_id
          LEFT JOIN purpose p  ON p.purpose_id = g.purpose_id
         WHERE el.export_id = %s
         GROUP BY u.uuid, u.full_name, u.email, u.mobile, u.organization_id,
                  u.person_type, ca.consent_uuid, ca.affirmative_action_at,
                  ca.is_withdrawal, ca.notice_content_hash, n.notice_code, n.version,
                  s.site_label, ds.source_code,
                  cl.link_uuid, cl.status, cl.expires_at, cl.token_sealed
         -- Not by name: the name is sealed. The service sorts once it is open.
         ORDER BY u.id, ca.affirmative_action_at
        """,
        (export_id,),
    )


async def consented_subjects(conn: Conn, *, project_id: int, site_id: int) -> list[Row]:
    """Export B: only subjects whose current artefact grants at least one purpose."""
    return await fetch_all(
        conn,
        """
        SELECT u.id AS auth_user_id, u.uuid AS subject_uuid, u.full_name, u.email, u.mobile,
               u.organization_id, u.person_type,
               ca.consent_id, ca.consent_uuid, ca.affirmative_action_at,
               ca.notice_content_hash,
               n.notice_uuid, n.notice_code, n.version AS notice_version,
               array_agg(p.purpose_code ORDER BY p.purpose_code)
                 FILTER (WHERE g.granted) AS granted_purposes
        FROM v_current_consent ca
        JOIN notice n        ON n.notice_id = ca.notice_id
        JOIN consent_link cl ON cl.link_id = ca.link_id
        JOIN auth_user u     ON u.id = ca.auth_user_id
        JOIN consent_purpose_grant g ON g.consent_id = ca.consent_id
        JOIN purpose p       ON p.purpose_id = g.purpose_id
        WHERE n.project_id = %s
          AND cl.site_id = %s
        GROUP BY u.id, u.uuid, u.full_name, u.email, u.mobile, u.organization_id,
                 u.person_type, ca.consent_id, ca.consent_uuid, ca.affirmative_action_at,
                 ca.notice_content_hash, n.notice_uuid, n.notice_code, n.version
        HAVING count(*) FILTER (WHERE g.granted) > 0
        -- Not by name: the name is sealed.
        ORDER BY u.id
        """,
        (project_id, site_id),
    )


# ------------------------------------------------------------------- imports
async def create_batch(
    conn: Conn,
    *,
    source_id: int,
    project_id: int | None,
    file_name: str,
    file_hash: str,
    declared_rows: int,
    imported_by: int,
) -> Row:
    file_name = (await seal("import_batch", {"file_name": file_name}))["file_name"]
    row = await fetch_one(
        conn,
        """
        INSERT INTO import_batch (source_id, project_id, file_name, file_hash,
                                  declared_rows, imported_by, status)
        VALUES (%s, %s, %s, %s, %s, %s, 'validating')
        RETURNING batch_id, batch_uuid, file_name, file_hash, declared_rows, status, received_at
        """,
        (source_id, project_id, file_name, file_hash, declared_rows, imported_by),
    )
    assert row is not None
    return row


async def finish_batch(
    conn: Conn,
    batch_id: int,
    *,
    accepted: int,
    rejected: int,
    status: str,
    error_report: str | None,
) -> Row:
    row = await fetch_one(
        conn,
        """
        UPDATE import_batch
           SET accepted_rows = %s, rejected_rows = %s,
               status = %s::batch_status, error_report = %s
         WHERE batch_id = %s
        RETURNING batch_uuid, accepted_rows, rejected_rows, status, error_report, received_at
        """,
        (accepted, rejected, status, error_report, batch_id),
    )
    assert row is not None
    return row


async def batch_by_file_hash(conn: Conn, *, source_id: int, file_hash: str) -> Row | None:
    """Same file, same source, already accepted - the idempotency short-circuit."""
    return await fetch_one(
        conn,
        """SELECT batch_id, batch_uuid, status, accepted_rows, rejected_rows, received_at
           FROM import_batch
           WHERE source_id = %s AND file_hash = %s AND status IN ('accepted','partial')
           ORDER BY received_at DESC LIMIT 1""",
        (source_id, file_hash),
    )


async def batch_by_uuid(
    conn: Conn, batch_uuid: str, *, role: Role | str, user_id: int
) -> Row | None:
    pred, params = _scope("import", role, user_id)
    return await fetch_one(
        conn,
        f"""
        SELECT b.batch_id, b.batch_uuid, b.file_name, b.file_hash, b.declared_rows,
               b.accepted_rows, b.rejected_rows, b.status, b.error_report, b.received_at,
               ds.source_uuid, ds.source_code, ds.name AS source_name,
               p.project_uuid, p.project_name,
               u.uuid AS imported_by_uuid, u.full_name AS imported_by_name
        FROM import_batch b
        JOIN data_source ds ON ds.source_id = b.source_id
        LEFT JOIN project p ON p.project_id = b.project_id
        JOIN auth_user u    ON u.id = b.imported_by
        WHERE b.batch_uuid = %s AND (b.project_id IS NULL OR ({pred}))
        """,
        [batch_uuid, *params],
    )


BATCH_SORTS = ("received_at",)


async def list_batches(
    conn: Conn,
    req: PageRequest,
    *,
    role: Role | str,
    user_id: int,
    source_uuid: str | None = None,
    status: str | None = None,
) -> tuple[list[Row], str | None, int]:
    pred, sparams = _scope("import", role, user_id)
    where = [f"(b.project_id IS NULL OR ({pred}))"]
    params: list[Any] = [*sparams]

    if source_uuid:
        where.append("ds.source_uuid = %s")
        params.append(source_uuid)
    if status:
        where.append("b.status = %s::batch_status")
        params.append(status)

    clause = " AND ".join(where)
    keyset, kparams = keyset_clause(req, alias="b", id_column="batch_id")
    base = """
        FROM import_batch b
        JOIN data_source ds ON ds.source_id = b.source_id
        LEFT JOIN project p ON p.project_id = b.project_id
    """
    rows = await fetch_all(
        conn,
        f"""SELECT b.batch_id AS _row_id, b.batch_uuid, b.file_name, b.declared_rows,
            b.accepted_rows, b.rejected_rows, b.status, b.received_at,
            ds.source_uuid, ds.source_code, p.project_uuid, p.project_name
            {base} WHERE {clause}{keyset}""",
        [*params, *kparams],
    )
    total = await fetch_one(conn, f"SELECT count(*) AS n {base} WHERE {clause}", params)
    items, cursor = build_page(rows, req)
    return items, cursor, int((total or {}).get("n", 0))


# --------------------------------------------------- collections and assets
async def source_serves_project(conn: Conn, *, source_id: int, project_id: int) -> bool:
    """Whether a source collects for a project: deployed at one of its active
    sites, or under a processor the DPO approved on it."""
    return bool(
        await fetch_val(
            conn,
            """
            SELECT EXISTS (
                     SELECT 1 FROM project_site ps
                      WHERE ps.project_id = %s AND ps.source_id = %s AND ps.status = 'active')
                OR EXISTS (
                     SELECT 1 FROM project_processor pp
                       JOIN data_source ds ON ds.processor_id = pp.processor_id
                      WHERE pp.project_id = %s AND ds.source_id = %s
                        AND pp.status = 'approved')
            """,
            (project_id, source_id, project_id, source_id),
        )
    )


async def consent_for_import(conn: Conn, consent_uuid: str) -> Row | None:
    """What a manifest row's consent reference must be checked against: its
    project, whether it is a withdrawal, whether a later artefact replaced it,
    how many purposes it grants, when it was given and when the first of them
    lapses."""
    return await fetch_one(
        conn,
        """
        SELECT ca.consent_id, n.project_id, ca.is_withdrawal, ca.affirmative_action_at,
               EXISTS (SELECT 1 FROM consent_artefact nx
                        WHERE nx.supersedes_consent_id = ca.consent_id) AS superseded,
               (SELECT count(*) FROM consent_purpose_grant g
                 WHERE g.consent_id = ca.consent_id AND g.granted) AS granted_count,
               (SELECT min(ca.affirmative_action_at + p.consent_validity_period)
                  FROM consent_purpose_grant g
                  JOIN purpose p ON p.purpose_id = g.purpose_id
                 WHERE g.consent_id = ca.consent_id AND g.granted) AS lapses_at
          FROM consent_artefact ca
          JOIN notice n ON n.notice_id = ca.notice_id
         WHERE ca.consent_uuid = %s
        """,
        (consent_uuid,),
    )


async def upsert_collection(
    conn: Conn,
    *,
    source_id: int,
    source_collection_ref: str,
    project_id: int,
    site_id: int | None,
    batch_id: int,
    agent_ref: str | None,
    collected_on: date,
    declared_asset_count: int,
) -> tuple[Row, bool]:
    """Idempotent on (source_id, source_collection_ref). Returns (row, created)."""
    row = await fetch_one(
        conn,
        """
        INSERT INTO collection (source_id, source_collection_ref, project_id, site_id,
                                batch_id, agent_ref, collected_on, declared_asset_count)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (source_id, source_collection_ref) DO UPDATE
          SET declared_asset_count = EXCLUDED.declared_asset_count
        RETURNING collection_id, collection_uuid, source_collection_ref, collected_on,
                  declared_asset_count, created_at, (xmax = 0) AS created
        """,
        (
            source_id,
            source_collection_ref,
            project_id,
            site_id,
            batch_id,
            agent_ref,
            collected_on,
            declared_asset_count,
        ),
    )
    assert row is not None
    return row, bool(row.pop("created", False))


async def upsert_asset(
    conn: Conn,
    *,
    source_id: int,
    source_asset_ref: str,
    collection_id: int,
    asset_type: str,
    storage_ref: str | None,
    has_unmapped_subjects: bool,
) -> tuple[Row, bool]:
    row = await fetch_one(
        conn,
        """
        INSERT INTO data_asset (source_id, source_asset_ref, collection_id, asset_type,
                                storage_ref, has_unmapped_subjects)
        VALUES (%s, %s, %s, %s::asset_type, %s, %s)
        ON CONFLICT (source_id, source_asset_ref) DO UPDATE
          SET storage_ref           = EXCLUDED.storage_ref,
              has_unmapped_subjects = EXCLUDED.has_unmapped_subjects
        RETURNING asset_id, asset_uuid, source_asset_ref, asset_type, storage_ref,
                  has_unmapped_subjects, created_at, (xmax = 0) AS created
        """,
        (
            source_id,
            source_asset_ref,
            collection_id,
            asset_type,
            storage_ref,
            has_unmapped_subjects,
        ),
    )
    assert row is not None
    return row, bool(row.pop("created", False))


async def link_asset_subject(
    conn: Conn,
    *,
    asset_id: int,
    consent_id: int | None,
    subject_role: str,
    disposition: str | None = "active",
) -> Row:
    row = await fetch_one(
        conn,
        """
        INSERT INTO asset_consent (asset_id, consent_id, subject_role, disposition,
                                   disposition_at)
        VALUES (%s, %s, %s::subject_role, %s::disposition, now())
        RETURNING asset_consent_id, subject_role, disposition
        """,
        (asset_id, consent_id, subject_role, disposition),
    )
    assert row is not None
    return row


async def asset_subject_exists(conn: Conn, *, asset_id: int, consent_id: int | None) -> bool:
    row = await fetch_one(
        conn,
        """SELECT EXISTS (
             SELECT 1 FROM asset_consent
             WHERE asset_id = %s AND consent_id IS NOT DISTINCT FROM %s
           ) AS present""",
        (asset_id, consent_id),
    )
    return bool((row or {}).get("present"))


COLLECTION_SORTS = ("collected_on", "created_at")


async def list_collections(
    conn: Conn, req: PageRequest, *, project_id: int, role: Role | str, user_id: int
) -> tuple[list[Row], str | None, int]:
    """A project's collections - for a collection owner, those of their sites."""
    pred, sparams = _collection_site_scope(role, user_id)
    keyset, kparams = keyset_clause(req, alias="c", id_column="collection_id")
    rows = await fetch_all(
        conn,
        f"""
        SELECT c.collection_id AS _row_id, c.collection_uuid, c.source_collection_ref,
               c.collected_on, c.declared_asset_count, c.agent_ref, c.created_at,
               ds.source_uuid, ds.source_code, ds.name AS source_name,
               s.site_uuid, s.site_label,
               (SELECT count(*) FROM data_asset a WHERE a.collection_id = c.collection_id)
                 AS mapped_asset_count
        FROM collection c
        JOIN data_source ds ON ds.source_id = c.source_id
        LEFT JOIN project_site s ON s.site_id = c.site_id
        WHERE c.project_id = %s AND {pred}{keyset}
        """,
        [project_id, *sparams, *kparams],
    )
    total = await fetch_one(
        conn,
        f"SELECT count(*) AS n FROM collection c WHERE c.project_id = %s AND {pred}",
        [project_id, *sparams],
    )
    items, cursor = build_page(rows, req)
    return items, cursor, int((total or {}).get("n", 0))


async def collection_by_uuid(
    conn: Conn, collection_uuid: str, *, role: Role | str, user_id: int
) -> Row | None:
    pred, params = _collection_scope("collection", role, user_id)
    return await fetch_one(
        conn,
        f"""
        SELECT c.collection_id, c.collection_uuid, c.source_collection_ref, c.collected_on,
               c.declared_asset_count, c.agent_ref, c.created_at,
               ds.source_uuid, ds.source_code, ds.name AS source_name,
               p.project_uuid, p.project_name,
               s.site_uuid, s.site_label,
               b.batch_uuid,
               (SELECT count(*) FROM data_asset a WHERE a.collection_id = c.collection_id)
                 AS mapped_asset_count
        FROM collection c
        JOIN data_source ds  ON ds.source_id = c.source_id
        JOIN project p       ON p.project_id = c.project_id
        JOIN import_batch b  ON b.batch_id = c.batch_id
        LEFT JOIN project_site s ON s.site_id = c.site_id
        WHERE c.collection_uuid = %s AND ({pred})
        """,
        [collection_uuid, *params],
    )


async def assets_of_collection(conn: Conn, collection_id: int) -> list[Row]:
    return await fetch_all(
        conn,
        """
        SELECT a.asset_uuid, a.source_asset_ref, a.asset_type, a.storage_ref,
               a.has_unmapped_subjects, a.created_at,
               (SELECT count(*) FROM asset_consent ac WHERE ac.asset_id = a.asset_id)
                 AS subject_count,
               (SELECT count(*) FROM asset_consent ac
                 WHERE ac.asset_id = a.asset_id AND ac.consent_id IS NULL) AS bystander_count
        FROM data_asset a
        WHERE a.collection_id = %s
        ORDER BY a.source_asset_ref
        """,
        (collection_id,),
    )


async def collection_exceptions(conn: Conn, collection_id: int) -> dict[str, Any]:
    """Declared against mapped, plus assets flagged as containing unmapped subjects.

    The failure mode this exists for is not a rejected file. It is 500 declared
    and 480 mapped, with 20 sitting in an unlawful state nobody sees.
    """
    counts = await fetch_one(
        conn,
        """
        SELECT c.declared_asset_count,
               (SELECT count(*) FROM data_asset a WHERE a.collection_id = c.collection_id)
                 AS mapped_asset_count,
               (SELECT count(*) FROM data_asset a
                 WHERE a.collection_id = c.collection_id AND a.has_unmapped_subjects)
                 AS flagged_asset_count,
               (SELECT count(*) FROM data_asset a
                  JOIN asset_consent ac ON ac.asset_id = a.asset_id
                 WHERE a.collection_id = c.collection_id AND ac.consent_id IS NULL)
                 AS bystander_rows
        FROM collection c WHERE c.collection_id = %s
        """,
        (collection_id,),
    )
    flagged = await fetch_all(
        conn,
        """
        SELECT a.asset_uuid, a.source_asset_ref, a.asset_type,
               (SELECT count(*) FROM asset_consent ac WHERE ac.asset_id = a.asset_id)
                 AS subject_count
        FROM data_asset a
        WHERE a.collection_id = %s AND a.has_unmapped_subjects
        ORDER BY a.source_asset_ref
        """,
        (collection_id,),
    )
    c = counts or {}
    declared = int(c.get("declared_asset_count") or 0)
    mapped = int(c.get("mapped_asset_count") or 0)
    return {
        "declared_asset_count": declared,
        "mapped_asset_count": mapped,
        "unaccounted": max(0, declared - mapped),
        "flagged_asset_count": int(c.get("flagged_asset_count") or 0),
        "bystander_rows": int(c.get("bystander_rows") or 0),
        "reconciled": declared == mapped and not flagged,
        "flagged_assets": flagged,
    }


async def asset_by_uuid(
    conn: Conn, asset_uuid: str, *, role: Role | str, user_id: int
) -> Row | None:
    pred, params = _collection_scope("asset", role, user_id)
    return await fetch_one(
        conn,
        f"""
        SELECT a.asset_id, a.asset_uuid, a.source_asset_ref, a.asset_type, a.storage_ref,
               a.has_unmapped_subjects, a.created_at,
               c.collection_uuid, c.collected_on,
               ds.source_uuid, ds.source_code,
               p.project_uuid, p.project_name
        FROM data_asset a
        JOIN collection c   ON c.collection_id = a.collection_id
        JOIN data_source ds ON ds.source_id = a.source_id
        JOIN project p      ON p.project_id = c.project_id
        WHERE a.asset_uuid = %s AND ({pred})
        """,
        [asset_uuid, *params],
    )


async def asset_subjects(conn: Conn, asset_id: int) -> list[Row]:
    """One row per subject in the asset, including bystanders with a null consent id."""
    return await fetch_all(
        conn,
        """
        SELECT ac.subject_role, ac.disposition, ac.disposition_at, ac.created_at,
               ca.consent_uuid, u.uuid AS subject_uuid, u.full_name AS subject_name
        FROM asset_consent ac
        LEFT JOIN consent_artefact ca ON ca.consent_id = ac.consent_id
        LEFT JOIN auth_user u         ON u.id = ca.auth_user_id
        WHERE ac.asset_id = %s
        ORDER BY ac.subject_role, ac.asset_consent_id
        """,
        (asset_id,),
    )


# ---------------------------------------------------- cross-project listing
EXPORT_SORTS = ("exported_at",)


async def list_all_exports(
    conn: Conn,
    req: PageRequest,
    *,
    role: Role | str,
    user_id: int,
    export_type: str | None = None,
) -> tuple[list[Row], str | None, int]:
    """Every export this caller may see, across projects.

    This is the disclosure register: what left the platform, when, to which site,
    and how many people were in it.
    """
    pred, sparams = _export_scope(role, user_id)
    where = [pred]
    params: list[Any] = [*sparams]

    if export_type:
        where.append("e.export_type = %s::export_type")
        params.append(export_type)

    clause = " AND ".join(where)
    keyset, kparams = keyset_clause(req, alias="e", id_column="export_id")
    base = """
        FROM export_log e
        JOIN project p      ON p.project_id = e.project_id
        LEFT JOIN project_site s ON s.site_id = e.site_id
        JOIN auth_user u    ON u.id = e.exported_by
    """
    rows = await fetch_all(
        conn,
        f"""SELECT e.export_id AS _row_id, e.export_uuid, e.export_type, e.exported_at,
            e.row_count, e.file_hash,
            p.project_uuid, p.project_name, s.site_uuid, s.site_label,
            u.uuid AS exported_by_uuid, u.full_name AS exported_by_name,
            (SELECT count(*) FROM export_line el WHERE el.export_id = e.export_id)
              AS line_count
            {base} WHERE {clause}{keyset}""",
        [*params, *kparams],
    )
    total = await fetch_one(conn, f"SELECT count(*) AS n {base} WHERE {clause}", params)
    items, cursor = build_page(rows, req)
    return items, cursor, int((total or {}).get("n", 0))


async def list_all_collections(
    conn: Conn,
    req: PageRequest,
    *,
    role: Role | str,
    user_id: int,
    q: str | None = None,
    project_uuid: str | None = None,
    gap: bool = False,
    collected_from: date | None = None,
    collected_to: date | None = None,
) -> tuple[list[Row], str | None, int]:
    """Every collection this caller may see, with its reconciliation gap.

    `unaccounted` is the number the DCO actually needs: declared minus mapped.
    Surfacing it in the list means nobody has to open each collection to find the
    one with twenty assets in an unlawful state.
    """
    pred, sparams = _collection_scope("collection", role, user_id)
    # Narrowing (2026-11-30): words, a project, the ones with a gap, a period.
    where = [pred]
    params: list[Any] = [*sparams]
    if q and q.strip():
        like = f"%{q.strip()}%"
        where.append(
            "(c.source_collection_ref ILIKE %s OR p.project_name ILIKE %s"
            " OR ds.name ILIKE %s OR s.site_label ILIKE %s)"
        )
        params += [like, like, like, like]
    if project_uuid:
        where.append("p.project_uuid = %s")
        params.append(project_uuid)
    if gap:
        where.append(
            "c.declared_asset_count >"
            " (SELECT count(*) FROM data_asset a WHERE a.collection_id = c.collection_id)"
        )
    if collected_from is not None:
        where.append("c.collected_on >= %s")
        params.append(collected_from)
    if collected_to is not None:
        where.append("c.collected_on <= %s")
        params.append(collected_to)
    pred = " AND ".join(where)
    sparams = params
    keyset, kparams = keyset_clause(req, alias="c", id_column="collection_id")
    base = """
        FROM collection c
        JOIN project p      ON p.project_id = c.project_id
        JOIN data_source ds ON ds.source_id = c.source_id
        LEFT JOIN project_site s ON s.site_id = c.site_id
    """
    rows = await fetch_all(
        conn,
        f"""SELECT c.collection_id AS _row_id, c.collection_uuid, c.source_collection_ref,
            c.collected_on, c.declared_asset_count, c.agent_ref, c.created_at,
            ds.source_uuid, ds.source_code, ds.name AS source_name,
            p.project_uuid, p.project_name, s.site_uuid, s.site_label,
            (SELECT count(*) FROM data_asset a WHERE a.collection_id = c.collection_id)
              AS mapped_asset_count,
            greatest(0, c.declared_asset_count -
              (SELECT count(*) FROM data_asset a WHERE a.collection_id = c.collection_id))
              AS unaccounted
            {base} WHERE {pred}{keyset}""",
        [*sparams, *kparams],
    )
    total = await fetch_one(conn, f"SELECT count(*) AS n {base} WHERE {pred}", sparams)
    items, cursor = build_page(rows, req)
    return items, cursor, int((total or {}).get("n", 0))


# -------------------------------------------------------- restricted countries
_RESTRICTED = """
  rc.country_id, rc.country_uuid, rc.country_code, rc.notification_ref, rc.listed_at, rc.lifted_at,
  lb.full_name AS listed_by_name, fb.full_name AS lifted_by_name
  FROM restricted_country rc
  JOIN auth_user lb      ON lb.id = rc.listed_by
  LEFT JOIN auth_user fb ON fb.id = rc.lifted_by
"""


async def restricted_active(conn: Conn, country_code: str) -> Row | None:
    """The listing that restricts this country now, if there is one."""
    return await fetch_one(
        conn,
        f"SELECT {_RESTRICTED} WHERE rc.country_code = %s AND rc.lifted_at IS NULL",
        (country_code,),
    )


async def restricted_list(conn: Conn, *, active_only: bool) -> list[Row]:
    where = "WHERE rc.lifted_at IS NULL" if active_only else ""
    return await fetch_all(
        conn, f"SELECT {_RESTRICTED} {where} ORDER BY rc.country_code, rc.listed_at DESC"
    )


async def restricted_by_uuid(conn: Conn, country_uuid: str) -> Row | None:
    return await fetch_one(
        conn, f"SELECT {_RESTRICTED} WHERE rc.country_uuid = %s", (country_uuid,)
    )


async def restrict_country(
    conn: Conn, *, country_code: str, notification_ref: str, listed_by: int
) -> Row:
    row = await fetch_one(
        conn,
        """INSERT INTO restricted_country (country_code, notification_ref, listed_by)
           VALUES (%s, %s, %s) RETURNING country_uuid""",
        (country_code, notification_ref, listed_by),
    )
    assert row is not None
    listed = await restricted_by_uuid(conn, str(row["country_uuid"]))
    assert listed is not None
    return listed


async def lift_restriction(conn: Conn, country_uuid: str, *, lifted_by: int) -> None:
    await conn.execute(
        """UPDATE restricted_country SET lifted_at = clock_timestamp(), lifted_by = %s
            WHERE country_uuid = %s AND lifted_at IS NULL""",
        (lifted_by, country_uuid),
    )
