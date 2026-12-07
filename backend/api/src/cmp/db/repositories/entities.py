"""Resolving `(entity_type, entity_id)` into something a person can read.

The audit trail records what was touched as a table name and a surrogate key,
because that is the only reference guaranteed to stay valid: a notice code can be
reused, a project renamed, a user deleted from a directory. `notice#42` is
precise and permanent, and completely useless to the person reading the screen.

This module is the bridge. It takes the pairs a page of audit rows contains and
returns, for each, a label, the public uuid, and where in the product it lives -
so "Notice published" becomes "NTC-GAIT-2026 v1" with a link to the notice, and
the DPO can see *what* was published without running a query by hand.

Two rules hold throughout:

* **One query per entity type, never one per row.** A page of 25 rows touching
  four tables costs four queries, not twenty-five.
* **A row that no longer exists resolves to nothing, not to an error.** The audit
  trail outlives what it describes; a deleted source must not make the whole page
  fail to load.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from cmp.core.permissions import Role, nav_for
from cmp.db.repositories.audit import for_subject_reader
from cmp.db.sql import Conn, fetch_all


@dataclass(frozen=True)
class _Spec:
    """How to turn one table's ids into labels.

    `sql` must select `id`, `uuid` and `label`, and may select `label_parts`: a
    text array whose elements the reader joins with spaces. A label that names
    a person is built this way rather than concatenated in SQL - the name is a
    sealed column, and `SE::...` glued to plaintext is a value the portal can
    neither open nor show, and the key service refuses the whole batch it is
    in. Kept apart, the portal opens the name and joins the parts itself.
    `label` then carries the plaintext part alone, for a reader that ignores
    the parts. `href` is a template over `uuid`,
    or None where the product has no page for that thing - a link to nowhere is
    worse than no link.
    """

    sql: str
    href: str | None = None
    #: Where a *data principal* should be sent for the same thing, when there is
    #: anywhere. Almost always None: the staff routes are consoles she has no
    #: business on, and offering her one is how she ends up looking at the
    #: account register. Defaulting to None means a new entity type is
    #: unlinkable for her until somebody decides otherwise, which is the safe
    #: direction for a default to fail in.
    subject_href: str | None = None
    #: Shown next to the label so "Priya Menon" reads as an account rather than a
    #: data subject, and a consent record reads as a consent record.
    noun: str = ""


_SPECS: dict[str, _Spec] = {
    "project": _Spec(
        sql="""SELECT project_id AS id, project_uuid::text AS uuid,
                      project_name AS label
               FROM project WHERE project_id = ANY(%s)""",
        href="/projects/{uuid}",
        noun="Project",
    ),
    "notice": _Spec(
        sql="""SELECT n.notice_id AS id, n.notice_uuid::text AS uuid,
                      n.notice_code || ' v' || n.version || ' — ' || p.project_name AS label
               FROM notice n JOIN project p ON p.project_id = n.project_id
               WHERE n.notice_id = ANY(%s)""",
        href="/notices/{uuid}",
        # A notice she was served is shown with the consent she gave against it.
        # The staff notice page is an editor and refuses her.
        subject_href="/my-consents",
        noun="Notice",
    ),
    "notice_template": _Spec(
        sql="""SELECT template_id AS id, template_uuid::text AS uuid,
                      template_code AS label
               FROM notice_template WHERE template_id = ANY(%s)""",
        href="/notices/templates/{uuid}",
        noun="Notice template",
    ),
    "template_version": _Spec(
        # A version has no page of its own; it lives on its template's.
        sql="""SELECT v.version_id AS id, t.template_uuid::text AS uuid,
                      t.template_code || ' v' || v.version AS label
               FROM template_version v JOIN notice_template t USING (template_id)
               WHERE v.version_id = ANY(%s)""",
        href="/notices/templates/{uuid}#versions",
        noun="Template version",
    ),
    "hr_category": _Spec(
        sql="""SELECT category_id AS id, category_uuid::text AS uuid,
                      category_code || ' — ' || name AS label
               FROM hr_category WHERE category_id = ANY(%s)""",
        href="/hr-categories/{uuid}",
        noun="HR category",
    ),
    "notice_language": _Spec(
        # The language rendition has no page of its own; it lives on the notice,
        # so that is where the link points.
        sql="""SELECT nl.notice_language_id AS id, n.notice_uuid::text AS uuid,
                      n.notice_code || ' v' || n.version
                        || ' (' || nl.language_code || ')' AS label
               FROM notice_language nl JOIN notice n ON n.notice_id = nl.notice_id
               WHERE nl.notice_language_id = ANY(%s)""",
        href="/notices/{uuid}",
        noun="Notice rendition",
    ),
    "notice_purpose": _Spec(
        sql="""SELECT np.notice_purpose_id AS id, n.notice_uuid::text AS uuid,
                      pu.name || ' on ' || n.notice_code || ' v' || n.version AS label
               FROM notice_purpose np
               JOIN notice n  ON n.notice_id = np.notice_id
               JOIN purpose pu ON pu.purpose_id = np.purpose_id
               WHERE np.notice_purpose_id = ANY(%s)""",
        href="/notices/{uuid}",
        noun="Purpose on notice",
    ),
    "purpose": _Spec(
        sql="""SELECT purpose_id AS id, purpose_uuid::text AS uuid,
                      name || ' (' || purpose_code || ')' AS label
               FROM purpose WHERE purpose_id = ANY(%s)""",
        href="/purposes/{uuid}",
        noun="Purpose",
    ),
    "processor": _Spec(
        sql="""SELECT processor_id AS id, processor_uuid::text AS uuid,
                      legal_name AS label
               FROM processor WHERE processor_id = ANY(%s)""",
        href="/processors",
        noun="Processor",
    ),
    "data_source": _Spec(
        sql="""SELECT source_id AS id, source_uuid::text AS uuid,
                      name || ' (' || source_code || ')' AS label
               FROM data_source WHERE source_id = ANY(%s)""",
        href="/sources",
        noun="Data source",
    ),
    "project_site": _Spec(
        sql="""SELECT s.site_id AS id, s.site_uuid::text AS uuid,
                      s.site_label || ' — ' || p.project_name AS label
               FROM project_site s JOIN project p ON p.project_id = s.project_id
               WHERE s.site_id = ANY(%s)""",
        href="/sites",
        noun="Collection site",
    ),
    "project_approval": _Spec(
        sql="""SELECT a.approval_id AS id, a.approval_uuid::text AS uuid,
                      a.approval_type::text || ' ' || a.reference_no
                        || ' — ' || p.project_name AS label
               FROM project_approval a JOIN project p ON p.project_id = a.project_id
               WHERE a.approval_id = ANY(%s)""",
        href="/approvals",
        noun="Approval",
    ),
    "consent_link": _Spec(
        sql="""SELECT cl.link_id AS id, cl.link_uuid::text AS uuid,
                      s.site_label || ' — ' || p.project_name AS label
               FROM consent_link cl
               JOIN project_site s ON s.site_id = cl.site_id
               JOIN notice n       ON n.notice_id = cl.notice_id
               JOIN project p      ON p.project_id = n.project_id
               WHERE cl.link_id = ANY(%s)""",
        href="/links",
        noun="Consent link",
    ),
    "consent_artefact": _Spec(
        sql="""SELECT ca.consent_id AS id, ca.consent_uuid::text AS uuid,
                      p.project_name AS label,
                      ARRAY[u.full_name, '—', p.project_name] AS label_parts
               FROM consent_artefact ca
               JOIN auth_user u ON u.id = ca.auth_user_id
               JOIN notice n    ON n.notice_id = ca.notice_id
               JOIN project p   ON p.project_id = n.project_id
               WHERE ca.consent_id = ANY(%s)""",
        href="/consents/{uuid}",
        # The staff register, versus her own record. Same event, two readers,
        # two pages - and only one of them will open for her. Hers opens on the
        # card (UX review); a superseded record's uuid simply opens the list.
        subject_href="/my-consents?consent={uuid}",
        noun="Consent record",
    ),
    "import_batch": _Spec(
        sql="""SELECT batch_id AS id, batch_uuid::text AS uuid, file_name AS label
               FROM import_batch WHERE batch_id = ANY(%s)""",
        href="/imports/{uuid}",
        noun="Import batch",
    ),
    "collection": _Spec(
        sql="""SELECT collection_id AS id, collection_uuid::text AS uuid,
                      source_collection_ref AS label
               FROM collection WHERE collection_id = ANY(%s)""",
        href="/collections/{uuid}",
        noun="Collection",
    ),
    "export_log": _Spec(
        sql="""SELECT e.export_id AS id, e.export_uuid::text AS uuid,
                      e.export_type::text || ' — ' || p.project_name AS label
               FROM export_log e JOIN project p ON p.project_id = e.project_id
               WHERE e.export_id = ANY(%s)""",
        href="/exports",
        noun="Export",
    ),
    "auth_user": _Spec(
        sql="""SELECT id, uuid::text AS uuid, full_name AS label
               FROM auth_user WHERE id = ANY(%s)""",
        # That person in the register, not the register (UX review 2026-10-05).
        href="/users?person={uuid}",
        # Her own registration and sign-ins resolve to her own account. Before
        # this they resolved to `/users` - the administrator's account register -
        # for every reader, which is how a data principal following a
        # notification about herself arrived at an admin screen.
        # `/account` - her own page. It pointed at `/profile`, which the
        # portal has never had.
        subject_href="/account",
        noun="Account",
    ),
    "person_type_history": _Spec(
        sql="""SELECT h.history_id AS id, u.uuid::text AS uuid,
                      coalesce(h.from_type::text, 'none') || ' → ' || h.to_type::text AS label,
                      ARRAY[u.full_name, ':',
                            coalesce(h.from_type::text, 'none') || ' → ' || h.to_type::text]
                        AS label_parts
               FROM person_type_history h JOIN auth_user u ON u.id = h.auth_user_id
               WHERE h.history_id = ANY(%s)""",
        href="/users?person={uuid}",
        noun="Person type change",
    ),
    "delegation": _Spec(
        sql="""SELECT d.delegation_id AS id, d.delegation_uuid::text AS uuid,
                      'cover arrangement' AS label,
                      ARRAY[de.full_name, 'covering for', dr.full_name] AS label_parts
               FROM delegation d
               JOIN auth_user dr ON dr.id = d.delegator_user_id
               JOIN auth_user de ON de.id = d.delegate_user_id
               WHERE d.delegation_id = ANY(%s)""",
        # `/delegate` - the console's cover page. `/cover` never existed.
        href="/delegate",
        noun="Cover arrangement",
    ),
    "rights_request": _Spec(
        sql="""SELECT r.request_id AS id, r.request_uuid::text AS uuid,
                      r.reference || ' — ' || r.request_type::text AS label,
                      CASE WHEN s.full_name IS NULL THEN NULL
                           ELSE ARRAY[r.reference || ' — ' || r.request_type::text,
                                      '—', s.full_name]
                      END AS label_parts
               FROM rights_request r LEFT JOIN auth_user s ON s.id = r.subject_user_id
               WHERE r.request_id = ANY(%s)""",
        href="/requests/{uuid}",
        # Her own request, on her own page. The staff console refuses her.
        # Her request opened on her page, not the top of the list (UX review).
        subject_href="/my-requests?request={uuid}",
        noun="Rights request",
    ),
    "rights_request_holder": _Spec(
        sql="""SELECT h.holder_id AS id, r.request_uuid::text AS uuid,
                      h.label || ' — ' || r.reference AS label
               FROM rights_request_holder h JOIN rights_request r ON r.request_id = h.request_id
               WHERE h.holder_id = ANY(%s)""",
        href="/requests/{uuid}",
        subject_href="/my-requests",
        noun="Holder ticket",
    ),
    "rights_request_item": _Spec(
        sql="""SELECT i.item_id AS id, r.request_uuid::text AS uuid,
                      da.source_asset_ref || ' — ' || r.reference AS label
               FROM rights_request_item i
               JOIN rights_request r ON r.request_id = i.request_id
               JOIN asset_consent ac ON ac.asset_consent_id = i.asset_consent_id
               JOIN data_asset da    ON da.asset_id = ac.asset_id
               WHERE i.item_id = ANY(%s)""",
        href="/requests/{uuid}",
        subject_href="/my-requests",
        noun="Erasure scope item",
    ),
    "legal_hold": _Spec(
        sql="""SELECT h.hold_id AS id, h.hold_uuid::text AS uuid,
                      CASE WHEN h.asset_id IS NULL THEN 'Legal hold on a person'
                           ELSE 'Legal hold on ' || da.source_asset_ref END AS label
               FROM legal_hold h LEFT JOIN data_asset da ON da.asset_id = h.asset_id
               WHERE h.hold_id = ANY(%s)""",
        href=None,
        noun="Legal hold",
    ),
    "breach": _Spec(
        # The reference, never the title: the title is the office's words, and
        # the administrator reads this trail without reaching the register.
        # An incident until a *yes* records it as a breach (ADR 0022); a row
        # logged before that order carries one reference for both.
        sql="""SELECT b.breach_id AS id, b.breach_uuid::text AS uuid,
                      CASE WHEN rec.reference IS NULL THEN 'Incident ' || b.reference
                           WHEN rec.reference = b.reference THEN 'Breach ' || rec.reference
                           ELSE 'Breach ' || rec.reference || ' (' || b.reference || ')'
                      END AS label
               FROM breach b LEFT JOIN breach_recording rec ON rec.breach_id = b.breach_id
               WHERE b.breach_id = ANY(%s)""",
        href="/breaches/{uuid}",
        noun="Incident or breach",
    ),
    "breach_notice": _Spec(
        sql="""SELECT n.notice_id AS id, b.breach_uuid::text AS uuid,
                      'Notice about personal data breach '
                        || coalesce(rec.reference, b.reference) AS label
               FROM breach_notice n JOIN breach b ON b.breach_id = n.breach_id
               LEFT JOIN breach_recording rec ON rec.breach_id = b.breach_id
               WHERE n.notice_id = ANY(%s)""",
        href="/breaches/{uuid}",
        # Her own page of the notices written to her account.
        subject_href="/breach-notices",
        noun="Breach notice",
    ),
    "breach_ticket": _Spec(
        # The breach reference and nothing more: the administrator reads this
        # trail without reaching the register, and a holder reads their bell
        # without reaching the breach (BD-13).
        sql="""SELECT t.ticket_id AS id, b.breach_uuid::text AS uuid,
                      'Breach ticket on ' || coalesce(rec.reference, b.reference) AS label
               FROM breach_ticket t JOIN breach b ON b.breach_id = t.breach_id
               LEFT JOIN breach_recording rec ON rec.breach_id = b.breach_id
               WHERE t.ticket_id = ANY(%s)""",
        href="/breaches/{uuid}#tickets",
        noun="Breach ticket",
    ),
    "incident_report": _Spec(
        # The number and nothing more: the report's words are the office's.
        sql="""SELECT r.report_id AS id, r.report_uuid::text AS uuid,
                      'Incident report ' || r.reference AS label
               FROM incident_report r WHERE r.report_id = ANY(%s)""",
        href=None,
        noun="Incident report",
    ),
    "breach_settings": _Spec(
        sql="""SELECT settings_id::int AS id, NULL::text AS uuid, 'Breach settings' AS label
               FROM breach_settings WHERE settings_id = ANY(%s)""",
        href=None,
        noun="Breach settings",
    ),
    "portal_address": _Spec(
        sql="""SELECT address_id::int AS id, NULL::text AS uuid,
                      'Portal address' AS label
               FROM portal_address WHERE address_id = ANY(%s)""",
        href=None,
        noun="Portal address",
    ),
    "datavault_connection": _Spec(
        sql="""SELECT connection_id::int AS id, NULL::text AS uuid,
                      'DataVault connection' AS label
               FROM datavault_connection WHERE connection_id = ANY(%s)""",
        href=None,
        noun="DataVault connection",
    ),
    "retention_review": _Spec(
        sql="""SELECT review_id AS id, review_uuid::text AS uuid, reference AS label
               FROM retention_review WHERE review_id = ANY(%s)""",
        href="/retention/{uuid}",
        noun="Retention review",
    ),
    "retention_setting": _Spec(
        sql="""SELECT setting_id::int AS id, NULL::text AS uuid, 'Retention settings' AS label
               FROM retention_setting WHERE setting_id = ANY(%s)""",
        href=None,
        noun="Retention settings",
    ),
    "employee_check_connection": _Spec(
        sql="""SELECT connection_id::int AS id, NULL::text AS uuid,
                      'Employee check' AS label
               FROM employee_check_connection WHERE connection_id = ANY(%s)""",
        href=None,
        noun="Employee check",
    ),
    "restricted_country": _Spec(
        sql="""SELECT country_id AS id, country_uuid::text AS uuid,
                      'Restricted country ' || country_code AS label
               FROM restricted_country WHERE country_id = ANY(%s)""",
        href=None,
        noun="Restricted country",
    ),
    "nomination": _Spec(
        sql="""SELECT n.nomination_id AS id, n.nomination_uuid::text AS uuid,
                      'nomination' AS label,
                      ARRAY[n.nominee_name, 'for', p.full_name] AS label_parts
               FROM nomination n JOIN auth_user p ON p.id = n.principal_user_id
               WHERE n.nomination_id = ANY(%s)""",
        href=None,
        subject_href="/my-requests",
        noun="Nomination",
    ),
}


#: Every console section a link can land in - the first segment of its path,
#: the same key the console's section guard and `nav_for` use.
_SECTIONS = frozenset(section for role in Role for section in nav_for(role))


def _openable(href: str | None, reader_role: Role | str | None) -> str | None:
    """The link, if the reader's own menu has the section it lands in.

    A staff link used to be the same for every reader, so a DCO's bell linked a
    notice page (no Notices section) and an R&D User's the exports register,
    and both landed on "Not part of your account". The entry still reads the
    same; only the link a reader cannot follow is dropped.
    """
    if href is None or reader_role is None:
        return href
    parts = href.strip("/").split("/")
    section = parts[0]
    nav = nav_for(reader_role)
    # A template is either office's: the DPO's under Notices, the Legal
    # PoC's a section of its own (0052). The console's guard says the same.
    if parts[:2] == ["notices", "templates"] and "templates" in nav:
        return href
    if section in _SECTIONS and section not in nav:
        return None
    return href


async def resolve(
    conn: Conn,
    refs: list[tuple[str, int]],
    *,
    for_subject: bool = False,
    reader_role: Role | str | None = None,
) -> dict[tuple[str, int], dict[str, Any]]:
    """Label a batch of `(entity_type, entity_id)` pairs.

    Unknown entity types and rows that no longer exist are simply absent from the
    result; the caller renders the raw `type#id` for those, which is still true.

    `for_subject` picks the route the *reader* can actually open. The label and
    the noun are the same for everybody - what happened is what happened - but
    the link is not: a data principal following her own consent record belongs
    on `/my-consents`, and sending her to the staff register was how she ended
    up on a console that refuses her.
    """
    by_type: dict[str, set[int]] = {}
    for entity_type, entity_id in refs:
        if entity_type in _SPECS and entity_id:
            by_type.setdefault(entity_type, set()).add(entity_id)

    resolved: dict[tuple[str, int], dict[str, Any]] = {}
    for entity_type, ids in by_type.items():
        spec = _SPECS[entity_type]
        rows = await fetch_all(conn, spec.sql, (list(ids),))
        template = spec.subject_href if for_subject else spec.href
        for row in rows:
            uuid = row["uuid"]
            resolved[(entity_type, int(row["id"]))] = {
                "entity_uuid": uuid,
                "entity_label": row["label"],
                "entity_label_parts": list(row["label_parts"]) if row.get("label_parts") else None,
                "entity_noun": spec.noun,
                "entity_href": _openable(
                    template.format(uuid=uuid) if template else None,
                    None if for_subject else reader_role,
                ),
            }
    return resolved


async def attach(
    conn: Conn,
    rows: list[dict[str, Any]],
    *,
    for_subject: bool = False,
    reader_role: Role | str | None = None,
) -> list[dict[str, Any]]:
    """Enrich audit rows in place with their resolved entity, and return them.

    Pass `for_subject=True` on anything a data principal reads. A keyword with a
    safe default rather than a positional argument, so a caller who has not
    thought about it gets the staff routes - which is what the staff endpoints
    want - and the two endpoints she can reach say so explicitly.
    """
    if for_subject:
        # Her view of the rows: no office roles, nothing of DataVault, none of
        # the office's working in the detail (2026-12-07).
        rows = for_subject_reader(rows)
    refs = [(str(r.get("entity_type") or ""), int(r.get("entity_id") or 0)) for r in rows]
    resolved = await resolve(conn, refs, for_subject=for_subject, reader_role=reader_role)
    for row, ref in zip(rows, refs, strict=True):
        row.update(
            resolved.get(
                ref,
                {
                    "entity_uuid": None,
                    "entity_label": None,
                    "entity_label_parts": None,
                    "entity_noun": "",
                    "entity_href": None,
                },
            )
        )
    if not for_subject:
        await _attach_reasons(conn, rows)
    return rows


#: Events whose reason the trail only marks as given (ADR 0015) and whose words
#: a reader of the trail is shown all the same: the detail names the ticket
#: message that holds them.
_REASON_IN_MESSAGE = frozenset({"rights.ticket_date_changed"})


async def _attach_reasons(conn: Conn, rows: list[dict[str, Any]]) -> None:
    """Give each such row its `reason`: the message's own sealed words, read
    now from the row that keeps them. One query for the page. A message that
    is gone leaves `reason` None - the trail still says one was given, and
    that is all it ever held. Never for a data principal: these are the
    office's and a holder's words about the work, not hers to read."""
    wanted: dict[str, list[dict[str, Any]]] = {}
    for row in rows:
        if str(row.get("event_type")) not in _REASON_IN_MESSAGE:
            continue
        row["reason"] = None
        message_uuid = (row.get("detail") or {}).get("message_uuid")
        if isinstance(message_uuid, str) and message_uuid:
            wanted.setdefault(message_uuid, []).append(row)
    if not wanted:
        return
    found = await fetch_all(
        conn,
        """SELECT message_uuid::text AS uuid, body
             FROM rights_ticket_message
            WHERE message_uuid = ANY(%s::uuid[])""",
        (list(wanted),),
    )
    for message in found:
        for row in wanted.get(str(message["uuid"]), []):
            row["reason"] = message["body"]


def nouns() -> dict[str, str]:
    """The reader's word for each entity type the resolver knows."""
    return {entity_type: spec.noun for entity_type, spec in _SPECS.items()}
