from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, Request

from app.auth import servicio
from app.auth.modelos import Usuario
from app.db import Db
from app.errores import ErrorApi

COOKIE = "finanzas_sesion"


def reloj() -> datetime:
    return datetime.now(UTC)


Ahora = Annotated[datetime, Depends(reloj)]


def usuario_actual(request: Request, db: Db, ahora: Ahora) -> Usuario:
    token = request.cookies.get(COOKIE)
    usuario = servicio.usuario_de_sesion(db, token, ahora) if token else None
    if usuario is None:
        raise ErrorApi(401, "SIN_SESION", "Inicia sesión para continuar.")
    return usuario


Actual = Annotated[Usuario, Depends(usuario_actual)]
