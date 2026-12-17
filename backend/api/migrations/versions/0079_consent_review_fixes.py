"""Platform review fixes for notices and consent (2026-12-17).

1. A withdrawal under an earlier notice version could not be recorded.
   Publishing a new version moves the project's live links to it
   (`move_links_to_notice`), so a withdrawal - which carries the notice the
   consent was given under - failed `cmp_consent_coherent`'s "link belongs to
   this notice" check and the person got an error, with their consent left in
   force. An artefact that supersedes another, under the same link and notice
   as the one it supersedes, is a continuation of that consent: the check is
   met by its predecessor, so the link's current notice does not decide it.

2. A published notice's language approval could be rewritten. The freeze
   trigger covered the text and its hash; who approved the rendition and when
   are part of the evidence of what a person was shown, and now freeze too.

Revision ID: 0079
Revises: 0078
"""

from __future__ import annotations

from alembic import op

revision = "0079"
down_revision = "0078"
branch_labels = None
depends_on = None

COHERENT = """
CREATE OR REPLACE FUNCTION cmp_consent_coherent() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  lang_notice int;
  lang_hash   text;
  lnk_notice  int;
  n_status    notice_status;
  continues   boolean := false;
BEGIN
  SELECT nl.notice_id, nl.content_hash INTO lang_notice, lang_hash
  FROM notice_language nl WHERE nl.notice_language_id = NEW.notice_language_id;

  IF lang_notice IS DISTINCT FROM NEW.notice_id THEN
    RAISE EXCEPTION USING
      MESSAGE = 'notice_language belongs to a different notice', ERRCODE = '23514';
  END IF;

  IF NEW.notice_content_hash IS DISTINCT FROM lang_hash THEN
    RAISE EXCEPTION USING
      MESSAGE = 'notice_content_hash must be the hash of the text served (INV-4)',
      ERRCODE = '23514';
  END IF;

  IF NEW.supersedes_consent_id IS NOT NULL THEN
    SELECT (p.link_id = NEW.link_id AND p.notice_id = NEW.notice_id) INTO continues
    FROM consent_artefact p WHERE p.consent_id = NEW.supersedes_consent_id;
  END IF;

  IF NOT coalesce(continues, false) THEN
    SELECT cl.notice_id INTO lnk_notice FROM consent_link cl WHERE cl.link_id = NEW.link_id;
    IF lnk_notice IS DISTINCT FROM NEW.notice_id THEN
      RAISE EXCEPTION USING
        MESSAGE = 'consent link belongs to a different notice', ERRCODE = '23514';
    END IF;
  END IF;

  SELECT status INTO n_status FROM notice WHERE notice_id = NEW.notice_id;
  IF n_status NOT IN ('published', 'superseded') THEN
    RAISE EXCEPTION USING
      MESSAGE = 'Consent cannot be recorded against an unpublished notice (s.5(1))',
      ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;
"""

FREEZE = """
CREATE OR REPLACE FUNCTION cmp_notice_language_freeze() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  parent_status notice_status;
BEGIN
  SELECT status INTO parent_status FROM notice WHERE notice_id = OLD.notice_id;
  IF parent_status IN ('published', 'superseded')
     AND (NEW.rendered_text <> OLD.rendered_text
          OR NEW.content_hash <> OLD.content_hash
          OR NEW.approved_by IS DISTINCT FROM OLD.approved_by
          OR NEW.approved_at IS DISTINCT FROM OLD.approved_at) THEN
    RAISE EXCEPTION
      USING MESSAGE = 'The text a data subject was shown cannot be edited (INV-4)',
            ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
"""

OLD_COHERENT = """
CREATE OR REPLACE FUNCTION cmp_consent_coherent() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  lang_notice int;
  lang_hash   text;
  lnk_notice  int;
  n_status    notice_status;
BEGIN
  SELECT nl.notice_id, nl.content_hash INTO lang_notice, lang_hash
  FROM notice_language nl WHERE nl.notice_language_id = NEW.notice_language_id;
  IF lang_notice IS DISTINCT FROM NEW.notice_id THEN
    RAISE EXCEPTION USING
      MESSAGE = 'notice_language belongs to a different notice', ERRCODE = '23514';
  END IF;
  IF NEW.notice_content_hash IS DISTINCT FROM lang_hash THEN
    RAISE EXCEPTION USING
      MESSAGE = 'notice_content_hash must be the hash of the text served (INV-4)',
      ERRCODE = '23514';
  END IF;
  SELECT cl.notice_id INTO lnk_notice FROM consent_link cl WHERE cl.link_id = NEW.link_id;
  IF lnk_notice IS DISTINCT FROM NEW.notice_id THEN
    RAISE EXCEPTION USING
      MESSAGE = 'consent link belongs to a different notice', ERRCODE = '23514';
  END IF;
  SELECT status INTO n_status FROM notice WHERE notice_id = NEW.notice_id;
  IF n_status NOT IN ('published', 'superseded') THEN
    RAISE EXCEPTION USING
      MESSAGE = 'Consent cannot be recorded against an unpublished notice (s.5(1))',
      ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
"""

OLD_FREEZE = """
CREATE OR REPLACE FUNCTION cmp_notice_language_freeze() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  parent_status notice_status;
BEGIN
  SELECT status INTO parent_status FROM notice WHERE notice_id = OLD.notice_id;
  IF parent_status IN ('published', 'superseded')
     AND (NEW.rendered_text <> OLD.rendered_text
          OR NEW.content_hash <> OLD.content_hash) THEN
    RAISE EXCEPTION
      USING MESSAGE = 'The text a data subject was shown cannot be edited (INV-4)',
            ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
"""


def upgrade() -> None:
    op.execute(COHERENT)
    op.execute(FREEZE)


def downgrade() -> None:
    op.execute(OLD_FREEZE)
    op.execute(OLD_COHERENT)
