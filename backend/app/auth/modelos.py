from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, Index, LargeBinary, String, Text, func, true
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import ESQUEMA, Base


class Usuario(Base):
    __tablename__ = "usuario"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    username: Mapped[str] = mapped_column(String(50))
    nombre: Mapped[str] = mapped_column(String(100))
    password_hash: Mapped[str] = mapped_column(Text)
    activo: Mapped[bool] = mapped_column(default=True, server_default=true())
    creado_en: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


Index("uq_usuario_username_lower", func.lower(Usuario.username), unique=True)


class Sesion(Base):
    __tablename__ = "sesion"

    token_hash: Mapped[bytes] = mapped_column(LargeBinary, primary_key=True)
    usuario_id: Mapped[UUID] = mapped_column(
        ForeignKey(f"{ESQUEMA}.usuario.id", ondelete="CASCADE"), index=True
    )
    creada_en: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ultimo_uso_en: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expira_en: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    usuario: Mapped[Usuario] = relationship(lazy="joined", innerjoin=True)
