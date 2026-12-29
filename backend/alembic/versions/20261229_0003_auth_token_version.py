"""Add token version for server-side logout invalidation.

Revision ID: 20261229_0003
Revises: 20261226_0002, 20261227_0002
"""

import sqlalchemy as sa

from alembic import op

revision = "20261229_0003"
down_revision = ("20261226_0002", "20261227_0002")
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "token_version",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
    )
    op.create_check_constraint(
        "users_token_version_nonnegative",
        "users",
        "token_version >= 0",
    )


def downgrade() -> None:
    op.drop_constraint("users_token_version_nonnegative", "users", type_="check")
    op.drop_column("users", "token_version")
