from datetime import date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Numeric, SmallInteger, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import ESQUEMA, Base

Dinero = Numeric(14, 2)


class Monto(Base):
    __tablename__ = "monto"
    __table_args__ = (CheckConstraint("importe > 0", name="importe"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    concepto_id: Mapped[UUID] = mapped_column(
        ForeignKey(f"{ESQUEMA}.concepto.id", ondelete="CASCADE"), index=True
    )
    fecha: Mapped[date]
    importe: Mapped[Decimal] = mapped_column(Dinero)
    detalle: Mapped[str | None] = mapped_column(String(200))
    orden: Mapped[int] = mapped_column(SmallInteger)


class Concepto(Base):
    __tablename__ = "concepto"
    __table_args__ = (
        CheckConstraint("tipo IN ('INGRESO', 'EGRESO')", name="tipo"),
        CheckConstraint("nombre <> ''", name="nombre"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    planilla_id: Mapped[UUID] = mapped_column(
        ForeignKey(f"{ESQUEMA}.planilla.id", ondelete="CASCADE"), index=True
    )
    tipo: Mapped[str] = mapped_column(String(7))
    nombre: Mapped[str] = mapped_column(String(100))
    orden: Mapped[int] = mapped_column(SmallInteger)

    montos: Mapped[list[Monto]] = relationship(order_by=(Monto.fecha, Monto.orden), viewonly=True)


class Planilla(Base):
    __tablename__ = "planilla"
    __table_args__ = (
        CheckConstraint("nombre <> ''", name="nombre"),
        CheckConstraint("extract(day FROM mes_inicio) = 1", name="mes_inicio"),
        CheckConstraint("num_meses BETWEEN 1 AND 12", name="num_meses"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    usuario_id: Mapped[UUID] = mapped_column(
        ForeignKey(f"{ESQUEMA}.usuario.id", ondelete="CASCADE"), index=True
    )
    nombre: Mapped[str] = mapped_column(String(100))
    mes_inicio: Mapped[date]
    num_meses: Mapped[int] = mapped_column(SmallInteger)
    moneda: Mapped[str] = mapped_column(String(3))
    saldo_inicial: Mapped[Decimal] = mapped_column(Dinero, server_default="0")
    version: Mapped[int] = mapped_column(server_default="1")
    creada_en: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    actualizada_en: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    # Ingresos primero ("INGRESO" > "EGRESO").
    conceptos: Mapped[list[Concepto]] = relationship(
        order_by=(Concepto.tipo.desc(), Concepto.orden), viewonly=True
    )
