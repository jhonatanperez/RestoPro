"""Make username/email unique per tenant (composite with restaurante_id)

Revision ID: 001
Revises: None
Create Date: 2026-07-01
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


revision: str = "001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Drop global unique index on username, keep as non-unique index
    op.drop_index("ix_usuarios_username", table_name="usuarios")
    op.create_index("ix_usuarios_username", "usuarios", ["username"])

    # Drop global unique index on email, keep as non-unique index
    op.drop_index("ix_usuarios_email", table_name="usuarios")
    op.create_index("ix_usuarios_email", "usuarios", ["email"])

    # Add composite unique constraints
    op.create_unique_constraint(
        "_username_restaurante_uc", "usuarios", ["username", "restaurante_id"],
    )
    op.create_unique_constraint(
        "_email_restaurante_uc", "usuarios", ["email", "restaurante_id"],
    )


def downgrade() -> None:
    op.drop_constraint("_username_restaurante_uc", "usuarios", type_="unique")
    op.drop_constraint("_email_restaurante_uc", "usuarios", type_="unique")

    op.drop_index("ix_usuarios_username", table_name="usuarios")
    op.create_index("ix_usuarios_username", "usuarios", ["username"], unique=True)

    op.drop_index("ix_usuarios_email", table_name="usuarios")
    op.create_index("ix_usuarios_email", "usuarios", ["email"], unique=True)
