"""Usuarios y sesiones."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

ESQUEMA = "finanzas"


def upgrade() -> None:
    op.create_table(
        "usuario",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("username", sa.String(50), nullable=False),
        sa.Column("nombre", sa.String(100), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("activo", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column(
            "creado_en", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name="pk_usuario"),
        schema=ESQUEMA,
    )
    op.create_index(
        "uq_usuario_username_lower",
        "usuario",
        [sa.text("lower(username)")],
        unique=True,
        schema=ESQUEMA,
    )
    op.create_table(
        "sesion",
        sa.Column("token_hash", sa.LargeBinary(), nullable=False),
        sa.Column("usuario_id", sa.Uuid(), nullable=False),
        sa.Column("creada_en", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ultimo_uso_en", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expira_en", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["usuario_id"],
            [f"{ESQUEMA}.usuario.id"],
            name="fk_sesion_usuario_id",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("token_hash", name="pk_sesion"),
        schema=ESQUEMA,
    )
    op.create_index("ix_sesion_usuario_id", "sesion", ["usuario_id"], schema=ESQUEMA)


def downgrade() -> None:
    op.drop_table("sesion", schema=ESQUEMA)
    op.drop_table("usuario", schema=ESQUEMA)
