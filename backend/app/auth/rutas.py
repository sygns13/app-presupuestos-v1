from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response

from app.auth import servicio
from app.auth.dependencias import COOKIE, Actual, Ahora
from app.auth.esquemas import Credenciales, UsuarioActual
from app.auth.limitador import Limitador
from app.config import Config, obtener_config
from app.db import Db
from app.errores import ErrorApi, ErrorRespuesta

publicas = APIRouter(prefix="/auth", tags=["auth"])
privadas = APIRouter(prefix="/auth", tags=["auth"])

Ajustes = Annotated[Config, Depends(obtener_config)]


@publicas.post("/login", responses={401: {"model": ErrorRespuesta}, 429: {"model": ErrorRespuesta}})
def login(
    datos: Credenciales,
    request: Request,
    response: Response,
    db: Db,
    ahora: Ahora,
    config: Ajustes,
) -> UsuarioActual:
    limitador: Limitador = request.app.state.limitador
    clave = (datos.username.lower(), request.client.host if request.client else "")
    if not limitador.reservar(clave, ahora):
        raise ErrorApi(
            429, "DEMASIADOS_INTENTOS", "Demasiados intentos. Espera 15 minutos y vuelve a probar."
        )
    usuario = servicio.autenticar(db, datos.username, datos.password)
    if usuario is None:
        raise ErrorApi(401, "CREDENCIALES_INCORRECTAS", "Usuario o contraseña incorrectos.")
    limitador.olvidar(clave)

    actual = UsuarioActual.model_validate(usuario)
    response.set_cookie(
        COOKIE,
        servicio.abrir_sesion(db, usuario, ahora),
        max_age=int(servicio.VIDA_MAX.total_seconds()),
        path="/api",
        secure=config.cookie_segura,
        httponly=True,
        samesite="lax",
    )
    return actual


@privadas.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: Db, config: Ajustes) -> None:
    servicio.cerrar_sesion(db, request.cookies[COOKIE])
    response.delete_cookie(
        COOKIE, path="/api", secure=config.cookie_segura, httponly=True, samesite="lax"
    )


@privadas.get("/yo")
def yo(usuario: Actual) -> UsuarioActual:
    return UsuarioActual.model_validate(usuario)
