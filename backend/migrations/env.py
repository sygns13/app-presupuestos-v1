from alembic import context
from sqlalchemy import create_engine

from app.auth import modelos as _auth  # noqa: F401  (registra las tablas)
from app.config import obtener_config
from app.db import ESQUEMA, Base
from app.planillas import modelos as _planillas  # noqa: F401


def solo_esquema_propio(nombre: str | None, tipo: str, _: object) -> bool:
    return nombre == ESQUEMA if tipo == "schema" else True


engine = create_engine(obtener_config().database_url)
with engine.connect() as con:
    context.configure(
        connection=con,
        target_metadata=Base.metadata,
        version_table_schema=ESQUEMA,
        include_schemas=True,
        include_name=solo_esquema_propio,
    )
    with context.begin_transaction():
        context.run_migrations()
engine.dispose()
