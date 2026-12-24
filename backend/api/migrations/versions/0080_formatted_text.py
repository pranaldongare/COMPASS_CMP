"""Formatted text (2026-12-24, ADR 0052).

A notice, a purpose, a project's description and an activity's description may
carry formatting, held in the same column as a small canonical markup
(`cmp.core.richtext`). Only one column cared how long its text is: an activity's
description was capped at 4000 characters, counted with any markup. The limit
a person is held to is the template version's, counted in what they wrote and
checked by the service and the transition; this one bounds the row.

Nothing stored changes: plain text stays plain, and no notice's hash moves.

Revision ID: 0080
Revises: 0079
"""

from __future__ import annotations

from alembic import op

revision = "0080"
down_revision = "0079"
branch_labels = None
depends_on = None


def _limit(characters: int) -> None:
    op.execute("ALTER TABLE project DROP CONSTRAINT project_description_length")
    op.execute(
        "ALTER TABLE project ADD CONSTRAINT project_description_length "
        f"CHECK (activity_description IS NULL OR char_length(activity_description) <= {characters})"
    )


def upgrade() -> None:
    _limit(200_000)


def downgrade() -> None:
    _limit(4000)
