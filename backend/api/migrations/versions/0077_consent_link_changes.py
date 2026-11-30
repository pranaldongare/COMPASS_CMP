"""A consent link's expiry and use limit, changed in place (2026-11-30).

Until now a link's terms were fixed when it was made: running out meant a new
link, and a new URL to hand out again. A link's expiry - later or sooner - and
its use limit can now be changed, keeping its URL, and a link that has run out
renewed that way. A revoked link never comes back.

`consent_link_change` is each change: who, when, the terms before and after,
and why - the reason sealed (FREE_TEXT), as every reason is; the trail only
marks that one was given (ADR 0015). It is the link's office's.

Revision ID: 0077
Revises: 0076
"""

from __future__ import annotations

import os

from alembic import op

revision = "0077"
down_revision = "0076"
branch_labels = None
depends_on = None

APP_ROLE = os.getenv("CMP_DB_APP_ROLE", "cmp_app")

_OFFICE = (
    "current_setting('app.office', true) = 'all' "
    "OR office_id = (SELECT o.office_id FROM office o "
    "WHERE o.office_code = current_setting('app.office', true))"
)

UPGRADE = f"""
CREATE TABLE consent_link_change (
  change_id        serial PRIMARY KEY,
  change_uuid      uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  link_id          int NOT NULL REFERENCES consent_link(link_id),
  changed_by       int NOT NULL REFERENCES auth_user(id),
  changed_at       timestamptz NOT NULL DEFAULT now(),
  renewed          boolean NOT NULL DEFAULT false,
  expires_before   timestamptz NOT NULL,
  expires_after    timestamptz NOT NULL,
  max_uses_before  int,
  max_uses_after   int,
  reason           text NOT NULL,
  office_id        int NOT NULL REFERENCES office(office_id)
);
COMMENT ON TABLE consent_link_change IS
  'A consent link''s expiry or use limit changed in place, keeping its URL; the reason sealed';
CREATE INDEX idx_consent_link_change_link ON consent_link_change (link_id, changed_at);

ALTER TABLE consent_link_change ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_link_change FORCE ROW LEVEL SECURITY;
CREATE POLICY office_isolation ON consent_link_change USING ({_OFFICE}) WITH CHECK ({_OFFICE});
"""

DOWNGRADE = "DROP TABLE IF EXISTS consent_link_change;"


def _grants(role: str) -> str:
    return f"""
DO $$
DECLARE r text := {role!r};
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
    RAISE NOTICE 'Role % does not exist; skipping grants', r;
    RETURN;
  END IF;
  EXECUTE format('GRANT SELECT, INSERT ON TABLE consent_link_change TO %I', r);
  EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE consent_link_change_change_id_seq TO %I', r);
END $$;
"""


def upgrade() -> None:
    op.execute(UPGRADE)
    op.execute(_grants(APP_ROLE))


def downgrade() -> None:
    op.execute(DOWNGRADE)
