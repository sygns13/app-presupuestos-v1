import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.exc import OperationalError
from sqlalchemy.exc import TimeoutError as PoolAgotado
from starlette.exceptions import HTTPException

log = logging.getLogger("finanzas")


class ErrorRespuesta(BaseModel):
    codigo: str
    mensaje: str
    campos: dict[str, str] | None = None
    meses: list[str] | None = None


class ErrorApi(Exception):
    def __init__(
        self,
        estado: int,
        codigo: str,
        mensaje: str,
        campos: dict[str, str] | None = None,
        meses: list[str] | None = None,
    ) -> None:
        super().__init__(mensaje)
        self.estado = estado
        self.codigo = codigo
        self.mensaje = mensaje
        self.campos = campos
        self.meses = meses


MENSAJES_CAMPO = {
    "missing": "Es obligatorio.",
    "string_too_short": "Es demasiado corto.",
    "string_too_long": "Es demasiado largo.",
    "too_short": "Es demasiado corto.",
    "too_long": "Es demasiado largo.",
    "greater_than": "Debe ser mayor.",
    "greater_than_equal": "Debe ser mayor.",
    "less_than_equal": "Debe ser menor.",
}


def _mensaje_campo(error: dict[str, Any]) -> str:
    # "regla": validaciones propias, con el mensaje ya en español (app/tipos.py).
    if error["type"] == "regla":
        return str(error["msg"])
    return MENSAJES_CAMPO.get(error["type"], "No es válido.")


def _responder(
    estado: int,
    codigo: str,
    mensaje: str,
    campos: dict[str, str] | None = None,
    meses: list[str] | None = None,
) -> JSONResponse:
    cuerpo = ErrorRespuesta(codigo=codigo, mensaje=mensaje, campos=campos, meses=meses)
    return JSONResponse(cuerpo.model_dump(exclude_none=True), status_code=estado)


def registrar_manejadores(app: FastAPI) -> None:
    @app.exception_handler(ErrorApi)
    def error_api(_: Request, exc: ErrorApi) -> JSONResponse:
        return _responder(exc.estado, exc.codigo, exc.mensaje, exc.campos, exc.meses)

    @app.exception_handler(RequestValidationError)
    def datos_invalidos(_: Request, exc: RequestValidationError) -> JSONResponse:
        # No se devuelve el valor recibido: puede ser una contraseña.
        campos = {
            ".".join(str(p) for p in e["loc"][1:]) or "general": _mensaje_campo(e)
            for e in exc.errors()
        }
        return _responder(422, "DATOS_INVALIDOS", "Revisa los datos enviados.", campos)

    @app.exception_handler(HTTPException)
    def error_http(_: Request, exc: HTTPException) -> JSONResponse:
        if exc.status_code == 404:
            return _responder(404, "NO_ENCONTRADO", "No encontrado.")
        return _responder(exc.status_code, "PETICION_INVALIDA", "Petición no válida.")

    @app.exception_handler(OperationalError)
    @app.exception_handler(PoolAgotado)
    def sin_bd(_: Request, exc: Exception) -> JSONResponse:
        # Solo el tipo: el mensaje puede incluir datos de conexión.
        log.error("BD no disponible: %s", type(exc).__name__)
        return _responder(503, "BD_NO_DISPONIBLE", "La base de datos no responde.")
