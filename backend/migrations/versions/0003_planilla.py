"""Planillas, conceptos y montos."""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

ESQUEMA = "finanzas"


def upgrade() -> None:
    op.create_table(
        "planilla",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("usuario_id", sa.Uuid(), nullable=False),
        sa.Column("nombre", sa.String(100), nullable=False),
        sa.Column("mes_inicio", sa.Date(), nullable=False),
        sa.Column("num_meses", sa.SmallInteger(), nullable=False),
        sa.Column("moneda", sa.String(3), nullable=False),
        sa.Column("saldo_inicial", sa.Numeric(14, 2), server_default="0", nullable=False),
        sa.Column("version", sa.Integer(), server_default="1", nullable=False),
        sa.Column("creada_en", sa.DateTime(timezone=True), nullable=False),
        sa.Column("actualizada_en", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("nombre <> ''", name=op.f("ck_planilla_nombre")),
        sa.CheckConstraint("extract(day FROM mes_inicio) = 1", name=op.f("ck_planilla_mes_inicio")),
        sa.CheckConstraint("num_meses BETWEEN 1 AND 12", name=op.f("ck_planilla_num_meses")),
        sa.ForeignKeyConstraint(
            ["usuario_id"],
            [f"{ESQUEMA}.usuario.id"],
            name=op.f("fk_planilla_usuario_id"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_planilla")),
        schema=ESQUEMA,
    )
    op.create_index("ix_planilla_usuario_id", "planilla", ["usuario_id"], schema=ESQUEMA)
    op.create_table(
        "concepto",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("planilla_id", sa.Uuid(), nullable=False),
        sa.Column("tipo", sa.String(7), nullable=False),
        sa.Column("nombre", sa.String(100), nullable=False),
        sa.Column("orden", sa.SmallInteger(), nullable=False),
        sa.CheckConstraint("tipo IN ('INGRESO', 'EGRESO')", name=op.f("ck_concepto_tipo")),
        sa.CheckConstraint("nombre <> ''", name=op.f("ck_concepto_nombre")),
        sa.ForeignKeyConstraint(
            ["planilla_id"],
            [f"{ESQUEMA}.planilla.id"],
            name=op.f("fk_concepto_planilla_id"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_concepto")),
        schema=ESQUEMA,
    )
    op.create_index("ix_concepto_planilla_id", "concepto", ["planilla_id"], schema=ESQUEMA)
    op.create_table(
        "monto",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("concepto_id", sa.Uuid(), nullable=False),
        sa.Column("fecha", sa.Date(), nullable=False),
        sa.Column("importe", sa.Numeric(14, 2), nullable=False),
        sa.Column("detalle", sa.String(200), nullable=True),
        sa.Column("orden", sa.SmallInteger(), nullable=False),
        sa.CheckConstraint("importe > 0", name=op.f("ck_monto_importe")),
        sa.ForeignKeyConstraint(
            ["concepto_id"],
            [f"{ESQUEMA}.concepto.id"],
            name=op.f("fk_monto_concepto_id"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_monto")),
        schema=ESQUEMA,
    )
    op.create_index("ix_monto_concepto_id", "monto", ["concepto_id"], schema=ESQUEMA)


def downgrade() -> None:
    op.drop_table("monto", schema=ESQUEMA)
    op.drop_table("concepto", schema=ESQUEMA)
    op.drop_table("planilla", schema=ESQUEMA)
