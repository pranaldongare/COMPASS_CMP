"""A person confirms they are 18 or over, in place of a date of birth (2026-12-03).

The product owner decided (2026-12-03) that sign-up, signing up from a consent
link, and the screen that asked an account with no age for one, take a
confirmation - "I confirm I am over 18 years" - and no date of birth. Sign-up
is allowed only with it.

`auth_user.adult_confirmed_at` is when the person confirmed it, NULL until they
do. A date of birth already on record stays, and is still read first.

`cmp_person_is_minor(minor_until, adult_confirmed_at)` is section 9's answer
for a person from then on, one rule for every reader:
- a date of birth on record decides, as before (`cmp_is_minor(minor_until)`):
  a person whose date says child is a child whatever box they ticked;
- otherwise a confirmation makes them an adult (false);
- otherwise NULL - unknown, which is not adult, and nothing is recorded for
  them until they confirm.

Revision ID: 0078
Revises: 0077
"""

from __future__ import annotations

from alembic import op

revision = "0078"
down_revision = "0077"
branch_labels = None
depends_on = None

UPGRADE = """
ALTER TABLE auth_user ADD COLUMN adult_confirmed_at timestamptz;
COMMENT ON COLUMN auth_user.adult_confirmed_at IS
  'When the person confirmed they are 18 or over (sign-up, a consent link, or '
  'the portal at sign-in); NULL until they do. A date of birth, where held, '
  'still decides first (cmp_person_is_minor).';

CREATE FUNCTION cmp_person_is_minor(until date, adult_confirmed timestamptz)
RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN until IS NOT NULL THEN cmp_is_minor(until)
    WHEN adult_confirmed IS NOT NULL THEN false
    ELSE NULL
  END;
$$;
COMMENT ON FUNCTION cmp_person_is_minor(date, timestamptz) IS
  'Section 9 for a person: their date of birth where held, else their '
  'confirmation of being 18 or over, else NULL (unknown, not adult).';
"""

DOWNGRADE = """
DROP FUNCTION IF EXISTS cmp_person_is_minor(date, timestamptz);
ALTER TABLE auth_user DROP COLUMN IF EXISTS adult_confirmed_at;
"""


def upgrade() -> None:
    op.execute(UPGRADE)


def downgrade() -> None:
    op.execute(DOWNGRADE)
