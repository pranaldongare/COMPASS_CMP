"""Projects, sites and exports: fixes from the platform review (2026-12-17).

One project, two collection owners - a DCO running a partner campus (CIT) and
an RCO running the in-house lab (SE) - and the places where reaching the
project used to mean reaching the other owner's people: their exports, their
collections and assets, their sites. Then the imports that took a manifest
from anybody's rig against any consent, collection carrying on under a
suspended processor, the exports that let an older consent beat a later
refusal, a purpose edit that cleared what it was not sent, a source that could
never be redeployed, and a project closed with its links still live.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from typing import Any
from uuid import UUID

import pytest

from cmp.core.errors import Conflict, Forbidden, NotFound, ValidationFailed
from cmp.core.pagination import PageRequest
from cmp.core.permissions import Role
from cmp.db.repositories import exchange as exchange_repo
from cmp.db.repositories import projects as project_repo
from cmp.db.repositories import registry as registry_repo
from cmp.db.sql import fetch_one, fetch_val
from cmp.domain.consent import service as consent_service
from cmp.domain.exchange import service as exchange_service
from cmp.domain.projects import service as project_service
from cmp.domain.registry import service as registry_service
from tests.security import test_project_export as tpe

pytestmark = pytest.mark.asyncio

HEADER = (
    "source_collection_ref,source_asset_ref,asset_type,collected_on,subject_role,"
    "consent_uuid,site_uuid,declared_asset_count"
)


async def _two_owners(conn: Any, seeded: dict[str, Any]) -> dict[str, int]:
    who = await tpe.TestTheExportFollowsTheExportersScope()._two_owners(conn, seeded)
    # Each works for the processor of their kind (0050), as the administrator
    # would have assigned them.
    for role, key in (("dco", "external"), ("rco", "in_house")):
        await conn.execute(
            "INSERT INTO collection_owner_processor (user_id, processor_id) VALUES (%s, %s)",
            (who[role], seeded["processors"][key]["processor_id"]),
        )
    return who


async def _row(conn: Any, sql: str, *params: Any) -> dict[str, Any]:
    row = await fetch_one(conn, sql, params)
    assert row is not None, sql
    return row


async def _site(conn: Any, seeded: dict[str, Any], label: str) -> dict[str, Any]:
    return await _row(
        conn,
        "SELECT site_id, site_uuid, source_id FROM project_site"
        " WHERE project_id = %s AND site_label = %s",
        seeded["project"]["project_id"],
        label,
    )


async def _source_uuid(conn: Any, code: str) -> str:
    return str(
        (await _row(conn, "SELECT source_uuid FROM data_source WHERE source_code = %s", code))[
            "source_uuid"
        ]
    )


async def _consent_of(conn: Any, person: str) -> dict[str, Any]:
    """The person's latest artefact. Names are sealed, so found by email."""
    email = f"{person.replace(' ', '.').lower()}@example.org"
    from tests.conftest import hashed

    return await _row(
        conn,
        """SELECT ca.consent_id, ca.consent_uuid, ca.auth_user_id
             FROM consent_artefact ca JOIN auth_user u ON u.id = ca.auth_user_id
            WHERE u.email_hash = %s ORDER BY ca.consent_id DESC LIMIT 1""",
        hashed("email", email),
    )


async def _supersede(conn: Any, artefact: dict[str, Any]) -> int:
    """A later artefact in the same chain, granting nothing yet."""
    row = await _row(
        conn,
        """INSERT INTO consent_artefact
                  (auth_user_id, notice_id, notice_language_id, notice_content_hash,
                   link_id, served_at, affirmative_action_at, action_type, is_withdrawal,
                   supersedes_consent_id)
           SELECT auth_user_id, notice_id, notice_language_id, notice_content_hash,
                  link_id, now(), now(), action_type, false, consent_id
             FROM consent_artefact WHERE consent_id = %s
           RETURNING consent_id""",
        artefact["consent_id"],
    )
    return int(row["consent_id"])


def _manifest(*rows: tuple[str, str, str, str, str]) -> bytes:
    """Rows of (collection ref, asset ref, collected on, consent uuid, site uuid)."""
    lines = [HEADER] + [
        f"{c},{a},image,{on},consented,{consent},{site},1" for c, a, on, consent, site in rows
    ]
    return ("\n".join(lines) + "\n").encode()


async def _import(
    conn: Any, seeded: dict[str, Any], *, source: str, raw: bytes, role: Role, user: int
) -> dict[str, Any]:
    return await exchange_service.import_manifest(
        conn,
        source_uuid=source,
        project_uuid=str(seeded["project"]["project_uuid"]),
        file_name=f"m-{abs(hash(raw))}.csv",
        raw=raw,
        actor_id=user,
        role=role,
    )


def _today() -> str:
    return datetime.now(UTC).date().isoformat()


def _page() -> PageRequest:
    return PageRequest(limit=100, cursor=None, sort_field="created_at", descending=True)


# ----------------------------------------------------------- 1. exports
class TestAnExportIsItsOwnersNotTheProjects:
    async def test_a_dco_cannot_reach_the_rcos_export(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        who = await _two_owners(conn, seeded)
        export = await exchange_service.generate(
            conn,
            project_uuid=str(seeded["project"]["project_uuid"]),
            actor_id=who["rco"],
            role=Role.RCO,
        )
        uuid = str(export["export_uuid"])

        assert (
            await exchange_repo.export_by_uuid(conn, uuid, role=Role.DCO, user_id=who["dco"])
            is None
        )
        with pytest.raises(NotFound):
            await exchange_service.download(conn, uuid, role=Role.DCO, user_id=who["dco"])
        listed, _, _ = await exchange_repo.list_all_exports(
            conn,
            PageRequest(limit=100, cursor=None, sort_field="exported_at", descending=True),
            role=Role.DCO,
            user_id=who["dco"],
        )
        assert uuid not in {str(e["export_uuid"]) for e in listed}
        per_project = await exchange_repo.exports_for_project(
            conn, seeded["project"]["project_id"], role=Role.DCO, user_id=who["dco"]
        )
        assert uuid not in {str(e["export_uuid"]) for e in per_project}

        # Its own owner and the DPO still have it.
        assert await exchange_repo.export_by_uuid(conn, uuid, role=Role.RCO, user_id=who["rco"])
        assert await exchange_repo.export_by_uuid(
            conn, uuid, role=Role.DPO, user_id=seeded["users"]["dpo"]["id"]
        )

    async def test_a_dco_keeps_their_own_export(self, conn: Any, seeded: dict[str, Any]) -> None:
        who = await _two_owners(conn, seeded)
        export = await exchange_service.generate(
            conn,
            project_uuid=str(seeded["project"]["project_uuid"]),
            actor_id=who["dco"],
            role=Role.DCO,
        )
        mine = await exchange_repo.export_by_uuid(
            conn, str(export["export_uuid"]), role=Role.DCO, user_id=who["dco"]
        )
        assert mine is not None
        assert await exchange_repo.export_lines(conn, mine["export_id"])


# --------------------------------------------- 2 and 3. collections, imports
class TestImportsAndCollectionsKeepToTheirSite:
    async def _rco_collection(self, conn: Any, seeded: dict[str, Any]) -> dict[str, Any]:
        who = await _two_owners(conn, seeded)
        se = await _site(conn, seeded, "SE")
        lab = await _consent_of(conn, "Lab Person")
        result = await _import(
            conn,
            seeded,
            source=await _source_uuid(conn, "SRC-S-SE"),
            raw=_manifest(
                ("RUN-SE", "IMG-SE", _today(), str(lab["consent_uuid"]), str(se["site_uuid"]))
            ),
            role=Role.RCO,
            user=who["rco"],
        )
        assert result["accepted_rows"] == 1, result
        coll = await _row(
            conn,
            "SELECT collection_uuid FROM collection WHERE source_collection_ref = 'RUN-SE'",
        )
        asset = await _row(
            conn, "SELECT asset_uuid FROM data_asset WHERE source_asset_ref = 'IMG-SE'"
        )
        return {
            **who,
            "collection": str(coll["collection_uuid"]),
            "asset": str(asset["asset_uuid"]),
        }

    async def test_a_dco_does_not_see_the_labs_collection_or_asset(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        w = await self._rco_collection(conn, seeded)
        items, _, total = await exchange_repo.list_collections(
            conn,
            _page(),
            project_id=seeded["project"]["project_id"],
            role=Role.DCO,
            user_id=w["dco"],
        )
        assert w["collection"] not in {str(c["collection_uuid"]) for c in items}
        assert total == len(items)
        everywhere, _, _ = await exchange_repo.list_all_collections(
            conn, _page(), role=Role.DCO, user_id=w["dco"]
        )
        assert w["collection"] not in {str(c["collection_uuid"]) for c in everywhere}
        assert (
            await exchange_repo.collection_by_uuid(
                conn, w["collection"], role=Role.DCO, user_id=w["dco"]
            )
            is None
        )
        assert (
            await exchange_repo.asset_by_uuid(conn, w["asset"], role=Role.DCO, user_id=w["dco"])
            is None
        )

        # The RCO who took it sees all three.
        mine, _, _ = await exchange_repo.list_collections(
            conn,
            _page(),
            project_id=seeded["project"]["project_id"],
            role=Role.RCO,
            user_id=w["rco"],
        )
        assert w["collection"] in {str(c["collection_uuid"]) for c in mine}
        assert await exchange_repo.collection_by_uuid(
            conn, w["collection"], role=Role.RCO, user_id=w["rco"]
        )
        assert await exchange_repo.asset_by_uuid(conn, w["asset"], role=Role.RCO, user_id=w["rco"])

    async def test_a_dco_cannot_import_under_the_rcos_source(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        who = await _two_owners(conn, seeded)
        lab = await _consent_of(conn, "Lab Person")
        with pytest.raises(NotFound):
            await _import(
                conn,
                seeded,
                source=await _source_uuid(conn, "SRC-S-SE"),
                raw=_manifest(("RUN-X", "IMG-X", _today(), str(lab["consent_uuid"]), "")),
                role=Role.DCO,
                user=who["dco"],
            )

    async def test_a_source_that_does_not_collect_for_the_project_is_refused(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        stranger = await _row(
            conn,
            """INSERT INTO processor (legal_name, type, contract_ref, security_confirmed_at,
                                      is_in_house)
               VALUES ('Unrelated Ltd', 'lab', 'C-9', current_date, false)
               RETURNING processor_id""",
        )
        src = await _row(
            conn,
            """INSERT INTO data_source (source_code, name, source_role, exchange_mode,
                                        processor_id)
               VALUES ('SRC-STRANGER', 'Elsewhere', 'collection', 'manual_upload', %s)
               RETURNING source_uuid""",
            stranger["processor_id"],
        )
        with pytest.raises(ValidationFailed):
            await _import(
                conn,
                seeded,
                source=str(src["source_uuid"]),
                raw=_manifest(("RUN-Y", "IMG-Y", _today(), str(UUID(int=1)), "")),
                role=Role.DPO,
                user=seeded["users"]["dpo"]["id"],
            )

    async def test_a_site_is_looked_up_as_the_importer(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        who = await _two_owners(conn, seeded)
        cit = await _site(conn, seeded, "CIT")
        lab = await _consent_of(conn, "Lab Person")
        result = await _import(
            conn,
            seeded,
            source=await _source_uuid(conn, "SRC-S-SE"),
            raw=_manifest(
                ("RUN-Z", "IMG-Z", _today(), str(lab["consent_uuid"]), str(cit["site_uuid"]))
            ),
            role=Role.RCO,
            user=who["rco"],
        )
        assert result["accepted_rows"] == 0
        assert result["errors"][0]["field"] == "site_uuid"

    async def test_a_consent_must_be_in_force_on_the_day(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        who = await _two_owners(conn, seeded)
        await tpe._site_with_consent(
            conn,
            seeded,
            kind="in_house",
            code="SRC-S-W",
            label="W",
            owner=who["rco"],
            person="Gone Person",
            withdrawn=True,
        )
        await tpe._site_with_consent(
            conn,
            seeded,
            kind="in_house",
            code="SRC-S-R",
            label="R",
            owner=who["rco"],
            person="Refusing Person",
        )
        await tpe._site_with_consent(
            conn,
            seeded,
            kind="in_house",
            code="SRC-S-P",
            label="P",
            owner=who["rco"],
            person="Replaced Person",
        )
        gone = await _consent_of(conn, "Gone Person")
        # Grants are append-only: the refusal is a new artefact replacing the
        # consent, granting nothing.
        refused = await _supersede(conn, await _consent_of(conn, "Refusing Person"))
        await conn.execute(
            """INSERT INTO consent_purpose_grant (consent_id, purpose_id, granted)
               VALUES (%s, %s, false)""",
            (refused, seeded["purpose"]["purpose_id"]),
        )
        refusing = await _consent_of(conn, "Refusing Person")
        replaced = await _consent_of(conn, "Replaced Person")
        await _supersede(conn, replaced)
        lab = await _consent_of(conn, "Lab Person")
        yesterday = (datetime.now(UTC).date() - timedelta(days=1)).isoformat()

        result = await _import(
            conn,
            seeded,
            source=await _source_uuid(conn, "SRC-S-SE"),
            raw=_manifest(
                ("RUN-C", "IMG-1", _today(), str(gone["consent_uuid"]), ""),
                ("RUN-C", "IMG-2", _today(), str(refusing["consent_uuid"]), ""),
                ("RUN-C", "IMG-3", _today(), str(replaced["consent_uuid"]), ""),
                ("RUN-D", "IMG-4", yesterday, str(lab["consent_uuid"]), ""),
                ("RUN-C", "IMG-5", _today(), str(lab["consent_uuid"]), ""),
            ),
            role=Role.DPO,
            user=seeded["users"]["dpo"]["id"],
        )
        assert result["accepted_rows"] == 1, result
        errors = {e["row"]: e["error"] for e in result["errors"]}
        assert "withdrawal" in errors[2]
        assert "no purpose" in errors[3]
        assert "replaced" in errors[4]
        assert "after the collection date" in errors[5]


# ------------------------------------------------- 4. suspended processor
class TestNothingCollectsUnderASuspendedProcessor:
    async def test_every_way_of_carrying_on_is_refused(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        who = await _two_owners(conn, seeded)
        dpo = seeded["users"]["dpo"]["id"]
        external = seeded["processors"]["external"]
        fresh = await _row(
            conn,
            """INSERT INTO data_source (source_code, name, source_role, exchange_mode,
                                        processor_id, owner_user_id)
               VALUES ('SRC-SUSP', 'Suspended rig', 'collection', 'manual_upload', %s, %s)
               RETURNING source_uuid""",
            external["processor_id"],
            who["dco"],
        )
        await registry_repo.suspend_processor(conn, external["processor_id"])
        project_uuid = str(seeded["project"]["project_uuid"])

        with pytest.raises(Conflict) as added:
            await project_service.add_site(
                conn,
                project_uuid=project_uuid,
                actor_id=dpo,
                role=Role.DPO,
                source_uuid=str(fresh["source_uuid"]),
            )
        assert added.value.code == "processor_suspended"

        with pytest.raises(Conflict) as routed:
            await project_service.assign_source(
                conn,
                project_uuid=project_uuid,
                site_uuid=str(seeded["site"]["site_uuid"]),
                source_uuid=str(fresh["source_uuid"]),
                actor_id=dpo,
                role=Role.DPO,
            )
        assert routed.value.code == "processor_suspended"

        cit = await _site(conn, seeded, "CIT")
        with pytest.raises(Conflict) as linked:
            await consent_service.create_link(
                conn,
                site_uuid=str(cit["site_uuid"]),
                expires_at=datetime.now(UTC) + timedelta(days=3),
                max_uses=None,
                actor_id=dpo,
                role=Role.DPO,
            )
        assert linked.value.code == "processor_suspended"

        campus = await _consent_of(conn, "Campus Person")
        with pytest.raises(Conflict) as imported:
            await _import(
                conn,
                seeded,
                source=await _source_uuid(conn, "SRC-S-CIT"),
                raw=_manifest(("RUN-S", "IMG-S", _today(), str(campus["consent_uuid"]), "")),
                role=Role.DPO,
                user=dpo,
            )
        assert imported.value.code == "processor_suspended"

        await conn.execute(
            """INSERT INTO project_processor (project_id, processor_id, added_by, status)
               VALUES (%s, %s, %s, 'pending')
               ON CONFLICT (project_id, processor_id) DO UPDATE SET status = 'pending'""",
            (
                seeded["project"]["project_id"],
                external["processor_id"],
                seeded["users"]["rnd_user"]["id"],
            ),
        )
        with pytest.raises(Conflict) as approved:
            await project_service.decide_processor(
                conn,
                project_uuid=project_uuid,
                processor_uuid=str(external["processor_uuid"]),
                approved=True,
                reason=None,
                actor_id=dpo,
                role=Role.DPO,
            )
        assert approved.value.code == "processor_suspended"


# ------------------------------------------- 5. a later refusal wins
class TestTheLatestConsentWinsEvenWhenItRefuses:
    async def test_a_refusal_on_v2_beats_a_consent_on_v1(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        who = await _two_owners(conn, seeded)
        lab = await _consent_of(conn, "Lab Person")
        se = await _site(conn, seeded, "SE")
        v2 = await _row(
            conn,
            """INSERT INTO notice (notice_code, project_id, version, withdraw_url,
                                   exercise_rights_url, board_complaint_url, dpo_contact)
               VALUES ('N-TEST-2', %s, 2, 'https://x/w', 'https://x/r', 'https://dpb.gov.in',
                       'dpo@test.local')
               RETURNING notice_id""",
            seeded["project"]["project_id"],
        )
        lang = await _row(
            conn,
            """INSERT INTO notice_language (notice_id, language_code, rendered_text,
                                            content_hash, created_by, approved_by, approved_at)
               VALUES (%s, 'english', 'v2', 'h2', %s, %s, now())
               RETURNING notice_language_id""",
            v2["notice_id"],
            seeded["users"]["dpo"]["id"],
            seeded["users"]["dpo"]["id"],
        )
        await conn.execute(
            "INSERT INTO notice_purpose (notice_id, purpose_id) VALUES (%s, %s)",
            (v2["notice_id"], seeded["purpose"]["purpose_id"]),
        )
        # One published notice per project: v1 steps aside, as publishing v2 does.
        await conn.execute(
            "UPDATE notice SET status = 'superseded' WHERE notice_id = %s",
            (seeded["notice"]["notice_id"],),
        )
        await conn.execute(
            """UPDATE notice SET status = 'published', recipients_text = 'Test Site',
                      approved_by = %s, published_at = now()
                WHERE notice_id = %s""",
            (seeded["users"]["dpo"]["id"], v2["notice_id"]),
        )
        link = await _row(
            conn,
            """INSERT INTO consent_link (notice_id, site_id, token, expires_at, created_by)
               VALUES (%s, %s, 'tok-v2-refusal', now() + interval '7 days', %s)
               RETURNING link_id""",
            v2["notice_id"],
            se["site_id"],
            seeded["users"]["dpo"]["id"],
        )
        refusal = await _row(
            conn,
            """INSERT INTO consent_artefact
                      (auth_user_id, notice_id, notice_language_id, notice_content_hash,
                       link_id, served_at, affirmative_action_at, action_type, is_withdrawal)
               VALUES (%s, %s, %s, 'h2', %s, now(), now() + interval '1 minute',
                       'checkbox_click', false)
               RETURNING consent_id""",
            lab["auth_user_id"],
            v2["notice_id"],
            lang["notice_language_id"],
            link["link_id"],
        )
        await conn.execute(
            """INSERT INTO consent_purpose_grant (consent_id, purpose_id, granted)
               VALUES (%s, %s, false)""",
            (refusal["consent_id"], seeded["purpose"]["purpose_id"]),
        )

        for query in (exchange_repo.project_consents, exchange_repo.dct_consents):
            rows = await query(
                conn, project_id=seeded["project"]["project_id"], role=Role.RCO, user_id=who["rco"]
            )
            assert lab["auth_user_id"] not in {r["auth_user_id"] for r in rows}, query.__name__


# ------------------------------------------------------ 6. the site list
class TestTheSiteListKeepsToTheSitesYouRun:
    async def test_a_dco_does_not_list_the_labs_site(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        who = await _two_owners(conn, seeded)
        items, _, total = await project_repo.list_all_sites(
            conn, _page(), role=Role.DCO, user_id=who["dco"]
        )
        labels = {s["site_label"] for s in items}
        assert "CIT" in labels
        assert "SE" not in labels
        assert total == len(items)


# -------------------------------------------------- 7. a partial purpose PUT
class TestAPurposeEditKeepsWhatItWasNotSent:
    async def test_a_description_edit_keeps_the_s7_clause_and_validity(
        self, conn: Any, seeded: dict[str, Any]
    ) -> None:
        from cmp.api.routers.v1.registry import PurposeUpdate, _purpose_fields

        purpose = await _row(
            conn,
            """INSERT INTO purpose (name, description, uses, lawful_basis, s7_clause,
                                    data_categories, retention_period, retention_basis,
                                    erasure_trigger, consent_validity_period, created_by,
                                    office_id)
               VALUES ('S7 thing', 'd', 'u', 'legitimate_use_s7', 's7_i_employment',
                       ARRAY['contact'], interval '400 days', 'business_policy',
                       'withdrawal', interval '90 days', %s,
                       (SELECT office_id FROM office WHERE office_code = 'rnd'))
               RETURNING purpose_uuid""",
            seeded["users"]["dpo"]["id"],
        )
        uuid = str(purpose["purpose_uuid"])
        body = PurposeUpdate(description="Better words")
        updated = await registry_service.update_purpose(
            conn, uuid, fields=_purpose_fields(body), sent=body.model_fields_set
        )
        assert updated["description"] == "Better words"
        assert updated["s7_clause"] == "s7_i_employment"
        assert updated["consent_validity_period"] == timedelta(days=90)
        assert updated["retention_period"] == timedelta(days=400)

        # An explicit null is a value: no validity.
        body = PurposeUpdate(consent_validity_days=None)
        cleared = await registry_service.update_purpose(
            conn, uuid, fields=_purpose_fields(body), sent=body.model_fields_set
        )
        assert cleared["consent_validity_period"] is None

        # And an s.7 purpose with its clause taken away is a field error, not a 500.
        body = PurposeUpdate(s7_clause=None)
        with pytest.raises(ValidationFailed) as refused:
            await registry_service.update_purpose(
                conn, uuid, fields=_purpose_fields(body), sent=body.model_fields_set
            )
        assert refused.value.field == "s7_clause"


# --------------------------------------------- 8. redeploying a source
class TestASourceCanBeDeployedAgainAfterItsSiteClosed:
    async def test_redeploy_after_deactivation(self, conn: Any, seeded: dict[str, Any]) -> None:
        dpo = seeded["users"]["dpo"]["id"]
        src = await _row(
            conn,
            """INSERT INTO data_source (source_code, name, source_role, exchange_mode,
                                        processor_id)
               VALUES ('SRC-AGAIN', 'Again rig', 'collection', 'manual_upload', %s)
               RETURNING source_uuid""",
            seeded["processors"]["external"]["processor_id"],
        )
        args = {
            "project_uuid": str(seeded["project"]["project_uuid"]),
            "actor_id": dpo,
            "role": Role.DPO,
            "source_uuid": str(src["source_uuid"]),
        }
        first = await project_service.add_site(conn, **args)
        with pytest.raises(Conflict):
            await project_service.add_site(conn, **args)
        await project_service.deactivate_site(
            conn, str(first["site_uuid"]), role=Role.DPO, actor_id=dpo
        )
        again = await project_service.add_site(conn, **args)
        assert str(again["site_uuid"]) != str(first["site_uuid"])


# ------------------------------------------- 9. closing by the transition
class TestClosingByTheTransitionRevokesTheLinks:
    async def test_the_generic_transition_revokes(self, conn: Any, seeded: dict[str, Any]) -> None:
        result = await project_service.transition(
            conn,
            project_uuid=str(seeded["project"]["project_uuid"]),
            target="closed",
            role=Role.DPO,
            actor_id=seeded["users"]["dpo"]["id"],
        )
        assert result["links_revoked"] >= 1
        live = await fetch_val(
            conn,
            """SELECT count(*) FROM consent_link cl JOIN notice n ON n.notice_id = cl.notice_id
                WHERE n.project_id = %s AND cl.status = 'active'""",
            (seeded["project"]["project_id"],),
        )
        assert live == 0


# ------------------------------------------------- 10. PUT /sites/{uuid}
class TestOnlyTheSiteEditorsChangeASite:
    @pytest.mark.parametrize("role", [Role.LEGAL, Role.HR_USER])
    async def test_a_reader_is_refused(self, role: Role) -> None:
        from cmp.api.routers.v1.projects import SiteUpdate, update_site

        with pytest.raises(Forbidden):
            await update_site(
                UUID(int=7),
                SiteUpdate(site_label="Renamed"),
                SimpleNamespace(role=role, user_id=1),
            )
