"""notice, notice_purpose, notice_language.

The notice is the artefact a data subject actually reads, so its integrity is the
integrity of the consent. Publication freezes the text and its hash; from then on
edits create a version rather than changing what was shown.
"""

from __future__ import annotations

from typing import Any

from cmp.core.pagination import PageRequest, build_page
from cmp.core.permissions import Role, Scope, scope_of
from cmp.db.sql import Conn, Row, fetch_all, fetch_one, keyset_clause

NOTICE_COLUMNS = """
  n.notice_uuid, n.notice_code, n.version, n.withdraw_url, n.exercise_rights_url,
  n.board_complaint_url, n.dpo_contact, n.recipients_text, n.status,
  n.note, n.applicable_to,
  n.change_class, n.published_at, n.created_at, n.updated_at,
  (SELECT t.template_code FROM notice_template t WHERE t.template_id = n.template_id)
    AS template_code
"""

#: Repeated in the RETURNING clauses, which cannot use `NOTICE_COLUMNS` because
#: RETURNING has no table alias to qualify with - nor can they reach the project
#: the notice belongs to, which is why `create` and `update_draft` read the row
#: back through `by_id` rather than handing this straight to a caller.
NOTICE_RETURNING = """
  notice_id, notice_uuid, notice_code, version, withdraw_url,
  exercise_rights_url, board_complaint_url, dpo_contact, recipients_text,
  status, note, applicable_to, change_class, published_at, created_at, updated_at
"""


def _project_scope(role: Role | str, user_id: int) -> tuple[str, list[Any]]:
    """The notices this caller may read: their role's scope, within their
    office (ADR 0032)."""
    pred, params = _role_scope(role, user_id)
    return f"({pred}) AND cmp_office_visible(p.office_id)", params


def _role_scope(role: Role | str, user_id: int) -> tuple[str, list[Any]]:
    match scope_of("notice", role):
        case Scope.ALL:
            return "TRUE", []
        case Scope.SCOPED:
            # A DCO Admin holds every third-party project rather than an assigned
            # set, so their notices follow the same rule. Written here rather
            # than imported from the projects repository because a circular
            # import between two repositories is worse than one repeated EXISTS.
            if Role(role) is Role.DCO_ADMIN:
                return (
                    """EXISTS (SELECT 1 FROM project_processor pp
                                 JOIN processor pr ON pr.processor_id = pp.processor_id
                                WHERE pp.project_id = p.project_id AND NOT pr.is_in_house)""",
                    [],
                )
            if Role(role) is Role.HR_USER:
                # An activity's notice: the categories assigned to them.
                return (
                    """EXISTS (SELECT 1 FROM hr_poc_category a
                                WHERE a.category_id = p.category_id AND a.user_id = %s)""",
                    [user_id],
                )
            return "p.dco_user_id = %s", [user_id]
        case Scope.OWN:
            return "p.created_by = %s", [user_id]
        case _:
            return "FALSE", []


async def by_uuid(conn: Conn, notice_uuid: str, *, role: Role | str, user_id: int) -> Row | None:
    pred, params = _project_scope(role, user_id)
    return await fetch_one(
        conn,
        f"""
        SELECT n.notice_id, {NOTICE_COLUMNS},
               p.project_uuid, p.project_name, p.project_id, p.project_status,
               a.uuid AS approved_by_uuid, a.full_name AS approved_by_name,
               (SELECT count(*) FROM notice_purpose np WHERE np.notice_id = n.notice_id)
                 AS purpose_count,
               (SELECT count(*) FROM notice_language nl WHERE nl.notice_id = n.notice_id)
                 AS language_count
        FROM notice n
        JOIN project p ON p.project_id = n.project_id
        LEFT JOIN auth_user a ON a.id = n.approved_by
        WHERE n.notice_uuid = %s AND ({pred})
        """,
        [notice_uuid, *params],
    )


#: Notices anybody who may author one may start from: the Privacy Office has
#: approved the text. A draft is still being written and is its project's own;
#: a superseded notice was corrected, and copying the uncorrected text would
#: bring back what the correction removed.
COPYABLE = "n.status IN ('approved', 'published')"


async def projects_of_code(conn: Conn, notice_code: str) -> set[int]:
    """The projects a notice code is already used on - one, or none."""
    rows = await fetch_all(
        conn,
        "SELECT DISTINCT project_id FROM notice WHERE notice_code = %s",
        (notice_code,),
    )
    return {int(r["project_id"]) for r in rows}


async def copy_sources(conn: Conn) -> list[Row]:
    """Every notice that may be copied as a starting point, whoever wrote it.

    Deliberately not scoped to the caller's projects. An R&D User reads only
    their own projects' notices, but a text the Privacy Office has approved for
    one study is exactly what another study should start from - the copy
    arrives as a draft, and its legal approval does not come with it. Only what
    the picker shows is selected: no URLs, no recipients, no note.
    """
    return await fetch_all(
        conn,
        f"""
        SELECT n.notice_uuid, n.notice_code, n.version, n.status, n.published_at,
               n.created_at, p.project_uuid, p.project_name,
               (SELECT count(*) FROM notice_purpose np WHERE np.notice_id = n.notice_id)
                 AS purpose_count,
               (SELECT count(*) FROM notice_language nl WHERE nl.notice_id = n.notice_id)
                 AS language_count
        FROM notice n
        JOIN project p ON p.project_id = n.project_id
        WHERE {COPYABLE}
        ORDER BY (n.status = 'approved') DESC, n.created_at DESC, n.notice_id DESC
        """,
    )


async def copy_source(conn: Conn, notice_uuid: str) -> Row | None:
    """One notice from `copy_sources`, in full, for the copy to read from."""
    return await fetch_one(
        conn,
        f"""
        SELECT n.notice_id, {NOTICE_COLUMNS},
               p.project_uuid, p.project_name, p.project_id, p.project_status
        FROM notice n
        JOIN project p ON p.project_id = n.project_id
        WHERE n.notice_uuid = %s AND {COPYABLE}
        """,
        [notice_uuid],
    )


async def by_id(conn: Conn, notice_id: int) -> Row | None:
    return await fetch_one(
        conn,
        f"""SELECT n.notice_id, {NOTICE_COLUMNS}, p.project_uuid, p.project_id, p.project_name
            FROM notice n JOIN project p ON p.project_id = n.project_id
            WHERE n.notice_id = %s""",
        (notice_id,),
    )


async def lock(conn: Conn, notice_id: int) -> Row:
    from cmp.db.sql import require_one

    return await require_one(
        conn,
        "SELECT notice_id, notice_code, version, status, project_id "
        "FROM notice WHERE notice_id = %s FOR UPDATE",
        (notice_id,),
        entity="Notice",
    )


async def create(
    conn: Conn,
    *,
    project_id: int,
    notice_code: str,
    version: int,
    withdraw_url: str,
    exercise_rights_url: str,
    board_complaint_url: str,
    dpo_contact: str,
    note: str | None = None,
    applicable_to: str | None = None,
    change_class: str | None = None,
    template_id: int | None = None,
    template_version_id: int | None = None,
) -> Row:
    row = await fetch_one(
        conn,
        """
        INSERT INTO notice (notice_code, project_id, version, withdraw_url,
                            exercise_rights_url, board_complaint_url, dpo_contact,
                            note, applicable_to, change_class, template_id,
                            template_version_id)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::notice_audience, %s::change_class, %s,
                %s)
        RETURNING """
        + NOTICE_RETURNING,
        (
            notice_code,
            project_id,
            version,
            withdraw_url,
            exercise_rights_url,
            board_complaint_url,
            dpo_contact,
            note,
            applicable_to,
            change_class,
            template_id,
            template_version_id,
        ),
    )
    assert row is not None
    # Read back rather than return the RETURNING row. A notice row is expected
    # to carry the project it belongs to - the API's `NoticeOut` requires it -
    # and RETURNING cannot join. Handing the bare insert back made the shape
    # depend on which function produced it, which is how the list route came to
    # answer 500.
    return await by_id(conn, row["notice_id"]) or row


async def update_draft(conn: Conn, notice_id: int, **f: Any) -> Row:
    row = await fetch_one(
        conn,
        """
        UPDATE notice SET
          withdraw_url        = COALESCE(%(withdraw_url)s, withdraw_url),
          exercise_rights_url = COALESCE(%(exercise_rights_url)s, exercise_rights_url),
          board_complaint_url = COALESCE(%(board_complaint_url)s, board_complaint_url),
          dpo_contact         = COALESCE(%(dpo_contact)s, dpo_contact),
          note                = COALESCE(%(note)s, note),
          applicable_to       = COALESCE(%(applicable_to)s::notice_audience, applicable_to),
          change_class        = COALESCE(%(change_class)s::change_class, change_class)
        WHERE notice_id = %(notice_id)s
        RETURNING """
        + NOTICE_RETURNING,
        {**f, "notice_id": notice_id},
    )
    assert row is not None
    return await by_id(conn, row["notice_id"]) or row


async def list_for_project(conn: Conn, project_id: int) -> list[Row]:
    return await fetch_all(
        conn,
        f"""SELECT n.notice_id, {NOTICE_COLUMNS},
            p.project_uuid, p.project_name,
            (SELECT count(*) FROM notice_purpose np WHERE np.notice_id = n.notice_id)
              AS purpose_count,
            (SELECT count(*) FROM notice_language nl WHERE nl.notice_id = n.notice_id)
              AS language_count
            FROM notice n JOIN project p ON p.project_id = n.project_id
            WHERE n.project_id = %s
            ORDER BY n.version DESC, n.notice_id DESC""",
        (project_id,),
    )


async def versions(conn: Conn, notice_code: str) -> list[Row]:
    return await fetch_all(
        conn,
        f"""SELECT n.notice_id, {NOTICE_COLUMNS}, p.project_uuid, p.project_name
            FROM notice n JOIN project p ON p.project_id = n.project_id
            WHERE n.notice_code = %s ORDER BY n.version DESC""",
        (notice_code,),
    )


async def max_version(conn: Conn, notice_code: str) -> int:
    row = await fetch_one(
        conn,
        "SELECT coalesce(max(version), 0) AS v FROM notice WHERE notice_code = %s",
        (notice_code,),
    )
    return int((row or {}).get("v", 0))


async def publish(conn: Conn, notice_id: int, *, recipients_text: str, approved_by: int) -> Row:
    row = await fetch_one(
        conn,
        """
        UPDATE notice
           SET status = 'published', recipients_text = %s, approved_by = %s, published_at = now()
         WHERE notice_id = %s
        RETURNING notice_id, notice_uuid, notice_code, version, status,
                  recipients_text, published_at
        """,
        (recipients_text, approved_by, notice_id),
    )
    assert row is not None
    return row


async def supersede(conn: Conn, notice_id: int) -> None:
    await conn.execute("UPDATE notice SET status = 'superseded' WHERE notice_id = %s", (notice_id,))


# ------------------------------------------------------------ notice_purpose
async def attach_purpose(
    conn: Conn, *, notice_id: int, purpose_id: int, display_order: int, is_mandatory: bool
) -> Row:
    row = await fetch_one(
        conn,
        """
        INSERT INTO notice_purpose (notice_id, purpose_id, display_order, is_mandatory)
        VALUES (%s, %s, %s, %s)
        ON CONFLICT (notice_id, purpose_id)
          DO UPDATE SET display_order = EXCLUDED.display_order,
                        is_mandatory  = EXCLUDED.is_mandatory
        RETURNING notice_purpose_id, display_order, is_mandatory
        """,
        (notice_id, purpose_id, display_order, is_mandatory),
    )
    assert row is not None
    return row


async def lock_code(conn: Conn, notice_code: str) -> None:
    """Serialise work on one notice code until the transaction ends."""
    await conn.execute(
        "SELECT pg_advisory_xact_lock(hashtext('notice_code:' || %s))", (notice_code,)
    )


async def copy_purposes(conn: Conn, *, from_notice_id: int, to_notice_id: int) -> None:
    """Attach one notice's purposes to another, overrides and attribution included."""
    await conn.execute(
        """
        INSERT INTO notice_purpose (notice_id, purpose_id, display_order, is_mandatory,
                                    data_categories_override, uses_override,
                                    overridden_by, overridden_at)
        SELECT %s, purpose_id, display_order, is_mandatory,
               data_categories_override, uses_override, overridden_by, overridden_at
          FROM notice_purpose WHERE notice_id = %s
        ON CONFLICT (notice_id, purpose_id) DO NOTHING
        """,
        (to_notice_id, from_notice_id),
    )


async def detach_purpose(conn: Conn, *, notice_id: int, purpose_id: int) -> int:
    cur = await conn.execute(
        "DELETE FROM notice_purpose WHERE notice_id = %s AND purpose_id = %s",
        (notice_id, purpose_id),
    )
    return cur.rowcount


async def purposes_of(conn: Conn, notice_id: int) -> list[Row]:
    return await fetch_all(
        conn,
        """
        -- purpose_id is included because the consent service needs it to write
        -- grants. It must never reach a response: every route that returns these
        -- rows declares a response model, which filters it out.
        SELECT p.purpose_id,
               p.purpose_uuid, p.purpose_code, p.name, p.description,
               p.lawful_basis, p.s7_clause, p.retention_period,
               p.retention_basis, p.erasure_trigger, p.cross_border_permitted,
               p.permitted_for_minors, p.status,
               np.display_order, np.is_mandatory,

               -- Rule 3(b): what this notice actually says, which is the
               -- override where one exists and the purpose's own otherwise.
               -- Resolved here rather than in the caller so the notice text,
               -- the checklist and the consent screen cannot disagree about
               -- what was promised.
               COALESCE(np.data_categories_override, p.data_categories) AS data_categories,
               COALESCE(np.uses_override, p.uses)                       AS uses,

               -- The purpose's own wording, kept alongside so the DPO editing a
               -- notice can see what they are narrowing from.
               p.data_categories AS purpose_data_categories,
               p.uses            AS purpose_uses,

               (np.data_categories_override IS NOT NULL
                OR np.uses_override IS NOT NULL) AS is_overridden,
               np.overridden_at,
               ov.full_name AS overridden_by_name
        FROM notice_purpose np
        JOIN purpose p ON p.purpose_id = np.purpose_id
        LEFT JOIN auth_user ov ON ov.id = np.overridden_by
        WHERE np.notice_id = %s
        ORDER BY np.display_order, p.name
        """,
        (notice_id,),
    )


# ----------------------------------------------------------- notice_language
async def upsert_language(
    conn: Conn,
    *,
    notice_id: int,
    language_code: str,
    rendered_text: str,
    content_hash: str,
    created_by: int,
) -> Row:
    row = await fetch_one(
        conn,
        """
        INSERT INTO notice_language (notice_id, language_code, rendered_text,
                                     content_hash, created_by)
        VALUES (%s, %s::language_code, %s, %s, %s)
        ON CONFLICT (notice_id, language_code)
          DO UPDATE SET rendered_text = EXCLUDED.rendered_text,
                        content_hash  = EXCLUDED.content_hash,
                        approved_by   = NULL,
                        approved_at   = NULL
        RETURNING notice_language_id, notice_language_uuid, language_code,
                  content_hash, approved_at, created_at, updated_at
        """,
        (notice_id, language_code, rendered_text, content_hash, created_by),
    )
    assert row is not None
    return row


async def approve_language(
    conn: Conn, *, notice_id: int, language_code: str, approved_by: int
) -> Row | None:
    return await fetch_one(
        conn,
        """
        UPDATE notice_language
           SET approved_by = %s, approved_at = now()
         WHERE notice_id = %s AND language_code = %s::language_code
        RETURNING notice_language_uuid, language_code, content_hash, approved_at
        """,
        (approved_by, notice_id, language_code),
    )


async def unapprove_languages(conn: Conn, *, notice_id: int, except_language: str) -> int:
    """Clear the legal approval of a draft's renditions other than one."""
    cur = await conn.execute(
        """
        UPDATE notice_language SET approved_by = NULL, approved_at = NULL
         WHERE notice_id = %s AND language_code <> %s::language_code
           AND approved_at IS NOT NULL
        """,
        (notice_id, except_language),
    )
    return cur.rowcount


async def languages_of(conn: Conn, notice_id: int, *, with_text: bool = False) -> list[Row]:
    text_col = "nl.rendered_text," if with_text else ""
    return await fetch_all(
        conn,
        f"""
        SELECT nl.notice_language_uuid, nl.language_code, {text_col}
               nl.content_hash, nl.approved_at, nl.created_at, nl.updated_at,
               a.uuid AS approved_by_uuid, a.full_name AS approved_by_name
        FROM notice_language nl
        LEFT JOIN auth_user a ON a.id = nl.approved_by
        WHERE nl.notice_id = %s
        ORDER BY nl.language_code
        """,
        (notice_id,),
    )


async def language_row(conn: Conn, *, notice_id: int, language_code: str) -> Row | None:
    return await fetch_one(
        conn,
        """SELECT notice_language_id, notice_language_uuid, language_code, rendered_text,
                  content_hash, approved_at
           FROM notice_language
           WHERE notice_id = %s AND language_code = %s::language_code""",
        (notice_id, language_code),
    )


async def recipients_text(conn: Conn, project_id: int) -> str:
    """Generated from project_site at publication, never typed by hand.

    A hand-typed recipient list is a list that stops matching the sites the data
    actually goes to, and the notice then misstates the disclosure.
    """
    held = await fetch_all(
        conn,
        """SELECT pr.legal_name, cp.processor_role
             FROM project p
             JOIN category_processor cp ON cp.category_id = p.category_id
                                       AND cp.removed_at IS NULL
             JOIN processor pr ON pr.processor_id = cp.processor_id
            WHERE p.project_id = %s
            ORDER BY cp.category_processor_id""",
        (project_id,),
    )
    if held:
        # An HR activity's data is held by its category's processors - the HR
        # system, its databases, the vendors (ADR 0033) - not by a site.
        role = {"hrms": "HR system", "database": "HR database", "vendor": "vendor"}
        return "; ".join(f"{r['legal_name']} ({role[r['processor_role']]})" for r in held)

    rows = await fetch_all(
        conn,
        """
        SELECT s.site_label, s.location, pr.legal_name AS processor_name
        FROM project_site s
        LEFT JOIN processor pr ON pr.processor_id = s.processor_id
        WHERE s.project_id = %s AND s.status = 'active'
        ORDER BY s.site_label
        """,
        (project_id,),
    )
    if not rows:
        return "No external recipients. Processed only within the organisation."

    parts = []
    for r in rows:
        label = r["site_label"]
        if r["processor_name"]:
            label = f"{label} (operated by {r['processor_name']})"
        if r["location"]:
            label = f"{label}, {r['location']}"
        parts.append(label)
    return "; ".join(parts)


# ---------------------------------------------------- cross-project listing
LIST_SORTS = ("created_at", "published_at", "version")


async def list_all(
    conn: Conn,
    req: PageRequest,
    *,
    role: Role | str,
    user_id: int,
    status: str | None = None,
    project_uuid: str | None = None,
    unapproved_languages: bool = False,
) -> tuple[list[Row], str | None, int]:
    """Every notice this caller may see, across projects.

    The per-project route answers "what does this project have"; the console's
    Notices section asks "what is outstanding anywhere", which is a different
    question and cannot be assembled client-side without N+1 requests.
    """
    pred, params_scope = _project_scope(role, user_id)
    where = [pred]
    params: list[Any] = [*params_scope]

    if status:
        where.append("n.status = %s::notice_status")
        params.append(status)
    if project_uuid:
        where.append("p.project_uuid = %s")
        params.append(project_uuid)
    if unapproved_languages:
        # The rows the dashboard counts as notice text awaiting approval.
        where.append(
            "EXISTS (SELECT 1 FROM notice_language nl "
            "WHERE nl.notice_id = n.notice_id AND nl.approved_at IS NULL)"
        )

    clause = " AND ".join(where)
    keyset, kparams = keyset_clause(req, alias="n", id_column="notice_id")
    base = " FROM notice n JOIN project p ON p.project_id = n.project_id "

    rows = await fetch_all(
        conn,
        f"""SELECT n.notice_id AS _row_id, {NOTICE_COLUMNS},
            p.project_uuid, p.project_name,
            (SELECT count(*) FROM notice_purpose np WHERE np.notice_id = n.notice_id)
              AS purpose_count,
            (SELECT count(*) FROM notice_language nl WHERE nl.notice_id = n.notice_id)
              AS language_count,
            (SELECT count(*) FROM notice_language nl
              WHERE nl.notice_id = n.notice_id AND nl.approved_at IS NULL)
              AS unapproved_languages
            {base} WHERE {clause}{keyset}""",
        [*params, *kparams],
    )
    total = await fetch_one(conn, f"SELECT count(*) AS n {base} WHERE {clause}", params)
    items, cursor = build_page(rows, req)
    return items, cursor, int((total or {}).get("n", 0))


async def set_purpose_override(
    conn: Conn,
    *,
    notice_id: int,
    purpose_id: int,
    data_categories: list[str] | None,
    uses: str | None,
    actor_id: int,
) -> Row | None:
    """Narrow Rule 3(b) for one notice, or clear the narrowing.

    Both values null clears the override and the attribution together — a notice
    that says "no longer narrowed, by nobody, at no time" would be a row the
    `override_is_attributed` constraint refuses, and rightly.
    """
    clearing = data_categories is None and uses is None
    return await fetch_one(
        conn,
        """
        UPDATE notice_purpose
           SET data_categories_override = %s,
               uses_override            = %s,
               overridden_by            = CASE WHEN %s THEN NULL ELSE %s END,
               overridden_at            = CASE WHEN %s THEN NULL ELSE now() END
         WHERE notice_id = %s AND purpose_id = %s
        RETURNING notice_purpose_id, data_categories_override, uses_override
        """,
        (data_categories, uses, clearing, actor_id, clearing, notice_id, purpose_id),
    )


async def published_by_uuid(conn: Conn, notice_uuid: str) -> Row | None:
    """A notice the public may read: published, or superseded by a later one.

    A published notice is a public document; a draft is not, and is absent here
    rather than refused.
    """
    return await fetch_one(
        conn,
        """SELECT n.notice_id, n.notice_uuid, n.notice_code, n.version, n.status,
                  n.withdraw_url, n.exercise_rights_url, n.board_complaint_url,
                  n.dpo_contact, n.recipients_text, n.published_at,
                  p.project_name
           FROM notice n JOIN project p ON p.project_id = n.project_id
           WHERE n.notice_uuid = %s AND n.status IN ('published','superseded')""",
        (notice_uuid,),
    )


async def first_settled(conn: Conn, project_id: int) -> Row | None:
    """The project's first notice that is no longer a draft, if any.

    Asked of the notices themselves rather than of `project.current_notice_id`:
    that column names the notice in force, and a notice approved but not yet in
    force, or one already superseded, is equally not a draft.
    """
    return await fetch_one(
        conn,
        """SELECT notice_code, status FROM notice
            WHERE project_id = %s AND status <> 'draft'
            ORDER BY notice_id LIMIT 1""",
        (project_id,),
    )


# ---------------------------------------------- deleting a draft (2026-12-11)
async def delete_blockers(conn: Conn, notice_id: int) -> Row:
    """What would make deleting this notice destroy something somebody relied on."""
    row = await fetch_one(
        conn,
        """
        SELECT
          (SELECT count(*) FROM consent_link     WHERE notice_id = %(id)s) AS links,
          (SELECT count(*) FROM consent_artefact WHERE notice_id = %(id)s) AS consents,
          EXISTS (SELECT 1 FROM project WHERE current_notice_id = %(id)s)  AS is_current
        """,
        {"id": notice_id},
    )
    assert row is not None
    return row


async def delete_draft(conn: Conn, notice_id: int) -> None:
    await conn.execute("DELETE FROM notice_language WHERE notice_id = %s", (notice_id,))
    await conn.execute("DELETE FROM notice_purpose WHERE notice_id = %s", (notice_id,))
    await conn.execute(
        "DELETE FROM notice WHERE notice_id = %s AND status IN ('draft', 'approved')",
        (notice_id,),
    )


async def template_refs(conn: Conn, notice_id: int) -> Row:
    row = await fetch_one(
        conn,
        "SELECT template_id, template_version_id FROM notice WHERE notice_id = %s",
        (notice_id,),
    )
    assert row is not None
    return row


async def open_draft_of_code(conn: Conn, notice_code: str) -> Row | None:
    """A version of this code still being written, if there is one."""
    return await fetch_one(
        conn,
        """SELECT notice_uuid, version FROM notice
            WHERE notice_code = %s AND status IN ('draft', 'approved')
            ORDER BY version DESC LIMIT 1""",
        (notice_code,),
    )
