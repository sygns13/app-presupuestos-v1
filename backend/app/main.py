import logging
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, FastAPI
from pydantic import BaseModel
from sqlalchemy import Engine, text
from sqlalchemy.exc import SQLAlchemyError

from app.db import obtener_engine
from app.errores import ErrorApi, ErrorRespuesta, manejar_error_api

log = logging.getLogger("finanzas")
rutas = APIRouter(prefix="/api")


class Salud(BaseModel):
    estado: Literal["ok"]


@rutas.get("/salud", responses={503: {"model": ErrorRespuesta}})
def salud(engine: Annotated[Engine, Depends(obtener_engine)]) -> Salud:
    try:
        with engine.connect() as con:
            con.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        # Solo el tipo: el mensaje puede incluir datos de conexión.
        log.error("BD no disponible: %s", type(exc).__name__)
        raise ErrorApi(503, "BD_NO_DISPONIBLE", "La base de datos no responde.") from exc
    return Salud(estado="ok")


def crear_app() -> FastAPI:
    app = FastAPI(
        title="Finanzas personales",
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
    )
    app.add_exception_handler(ErrorApi, manejar_error_api)
    app.include_router(rutas)
    return app


app = crear_app()
