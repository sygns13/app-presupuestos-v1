from uuid import UUID

from fastapi import APIRouter

from app.auth.dependencias import Actual, Ahora
from app.config import Ajustes
from app.db import Db
from app.errores import ErrorRespuesta
from app.planillas import servicio
from app.planillas.esquemas import (
    Periodo,
    Planilla,
    PlanillaContenido,
    PlanillaNueva,
    PlanillaResumen,
)

rutas = APIRouter(prefix="/planillas", tags=["planillas"])
una = APIRouter(prefix="/{planilla_id}", responses={404: {"model": ErrorRespuesta}})


@rutas.get("")
def listar(usuario: Actual, db: Db) -> list[PlanillaResumen]:
    return servicio.listar(db, usuario.id)


@rutas.post("", status_code=201)
def crear(datos: PlanillaNueva, usuario: Actual, db: Db, ahora: Ahora, config: Ajustes) -> Planilla:
    return servicio.crear(db, usuario.id, datos, config.ingresos, ahora)


@una.get("")
def obtener(planilla_id: UUID, usuario: Actual, db: Db) -> Planilla:
    return servicio.obtener(db, usuario.id, planilla_id)


@una.put("", responses={409: {"model": ErrorRespuesta}})
def guardar(
    planilla_id: UUID, datos: PlanillaContenido, usuario: Actual, db: Db, ahora: Ahora
) -> Planilla:
    return servicio.guardar(db, usuario.id, planilla_id, datos, ahora)


@una.put("/periodo", responses={409: {"model": ErrorRespuesta}})
def cambiar_periodo(
    planilla_id: UUID, datos: Periodo, usuario: Actual, db: Db, ahora: Ahora
) -> Planilla:
    return servicio.cambiar_periodo(db, usuario.id, planilla_id, datos, ahora)


@una.post("/duplicar", status_code=201)
def duplicar(planilla_id: UUID, usuario: Actual, db: Db, ahora: Ahora) -> Planilla:
    return servicio.duplicar(db, usuario.id, planilla_id, ahora)


@una.delete("", status_code=204)
def eliminar(planilla_id: UUID, usuario: Actual, db: Db) -> None:
    servicio.eliminar(db, usuario.id, planilla_id)


rutas.include_router(una)
