from typing import Annotated, Literal

from fastapi import APIRouter, Depends, FastAPI
from pydantic import BaseModel
from sqlalchemy import Engine, text

from app.auth import rutas as auth
from app.auth.dependencias import usuario_actual
from app.auth.limitador import Limitador
from app.db import obtener_engine
from app.errores import ErrorRespuesta, registrar_manejadores
from app.planillas.rutas import rutas as planillas
from app.seguridad import verificar_origen


class Salud(BaseModel):
    estado: Literal["ok"]


publicas = APIRouter(prefix="/api", responses={422: {"model": ErrorRespuesta}})
# Toda ruta nueva va aquí: exige sesión.
privadas = APIRouter(
    prefix="/api",
    dependencies=[Depends(usuario_actual)],
    responses={401: {"model": ErrorRespuesta}, 422: {"model": ErrorRespuesta}},
)


@publicas.get("/salud", responses={503: {"model": ErrorRespuesta}})
def salud(engine: Annotated[Engine, Depends(obtener_engine)]) -> Salud:
    with engine.connect() as con:
        con.execute(text("SELECT 1"))
    return Salud(estado="ok")


publicas.include_router(auth.publicas)
privadas.include_router(auth.privadas)
privadas.include_router(planillas)


def crear_app() -> FastAPI:
    app = FastAPI(
        title="Finanzas personales",
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
        dependencies=[Depends(verificar_origen)],
    )
    app.state.limitador = Limitador()
    registrar_manejadores(app)
    app.include_router(publicas)
    app.include_router(privadas)
    return app


app = crear_app()
