
"""create customers table

Revision ID: 1e64c9237d9c
Revises: b813fe09e05e
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "1e64c9237d9c"
down_revision: Union[str, Sequence[str], None] = "b813fe09e05e"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "customers",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("company_name", sa.String(200), nullable=False),
        sa.Column("contact_person", sa.String(150), nullable=True),
        sa.Column("email", sa.String(255), nullable=True),
        sa.Column("phone", sa.String(30), nullable=True),
        sa.Column("billing_address", sa.String(500), nullable=True),
        sa.Column("tax_id", sa.String(50), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_index(
        "ix_customers_id",
        "customers",
        ["id"],
        unique=False,
    )

    op.create_index(
        "ix_customers_user_id",
        "customers",
        ["user_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_customers_user_id", table_name="customers")
    op.drop_index("ix_customers_id", table_name="customers")
    op.drop_table("customers")
