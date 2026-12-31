from collections.abc import Iterable
from datetime import date, datetime
from decimal import Decimal
from itertools import groupby
from uuid import UUID, uuid4

from sqlalchemy import ColumnElement, Integer, case, delete, extract, func, insert, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.errores import ErrorApi
from app.planillas import esquemas as e
from app.planillas.modelos import Concepto, Monto, Planilla

LARGO_NOMBRE = 100
SUFIJO_COPIA = " (copia)"

EGRESOS_SUGERIDOS = (
    "Vivienda",
    "Alimentación",
    "Transporte",
    "Servicios",
    "Salud",
    "Otros gastos",
)


def fin_periodo(mes_inicio: date, num_meses: int) -> date:
    """Primer día del mes siguiente al último del periodo."""
    meses = mes_inicio.year * 12 + mes_inicio.month - 1 + num_meses
    return date(meses // 12, meses % 12 + 1, 1)


def listar(db: Session, usuario_id: UUID) -> list[e.PlanillaResumen]:
    def total(tipo: str) -> ColumnElement[Decimal]:
        return func.coalesce(func.sum(case((Concepto.tipo == tipo, Monto.importe))), 0)

    # Una fila por planilla y año; sin importes, el año viene vacío.
    anio = extract("year", Monto.fecha).cast(Integer)
    filas = db.execute(
        select(
            Planilla.id,
            Planilla.nombre,
            Planilla.mes_inicio,
            Planilla.num_meses,
            Planilla.moneda,
            Planilla.saldo_inicial,
            Planilla.actualizada_en,
            anio.label("anio"),
            total("INGRESO").label("total_ingresos"),
            total("EGRESO").label("total_egresos"),
        )
        .outerjoin(Concepto, Concepto.planilla_id == Planilla.id)
        .outerjoin(Monto, Monto.concepto_id == Concepto.id)
        .where(Planilla.usuario_id == usuario_id)
        .group_by(Planilla.id, anio)
        .order_by(Planilla.actualizada_en.desc(), Planilla.id, anio)
    )
    lista = []
    for _, grupo in groupby(filas, key=lambda f: f.id):
        suyas = list(grupo)
        datos = suyas[0]._asdict()
        # Se suman aquí, de la misma lectura: tarjeta y resumen no pueden discrepar.
        for campo in ("total_ingresos", "total_egresos"):
            datos[campo] = sum((getattr(f, campo) for f in suyas), Decimal())
        datos["por_anio"] = [f for f in suyas if f.anio is not None]
        lista.append(e.PlanillaResumen.model_validate(datos))
    return lista


def obtener(db: Session, usuario_id: UUID, planilla_id: UUID) -> e.Planilla:
    planilla = db.scalar(
        select(Planilla)
        .where(Planilla.id == planilla_id, Planilla.usuario_id == usuario_id)
        .options(selectinload(Planilla.conceptos).selectinload(Concepto.montos))
        .execution_options(populate_existing=True)
    )
    if planilla is None:
        raise _no_encontrada()
    return e.Planilla.model_validate(planilla)


def crear(
    db: Session,
    usuario_id: UUID,
    datos: e.PlanillaNueva,
    ingresos: Iterable[str],
    ahora: datetime,
) -> e.Planilla:
    sugeridos: list[tuple[e.Tipo, str]] = [
        *(("INGRESO", n) for n in ingresos),
        *(("EGRESO", n) for n in EGRESOS_SUGERIDOS),
    ]
    planilla = Planilla(
        id=uuid4(),
        usuario_id=usuario_id,
        creada_en=ahora,
        actualizada_en=ahora,
        version=1,
        nombre=datos.nombre,
        mes_inicio=datos.mes_inicio,
        num_meses=datos.num_meses,
        moneda=datos.moneda,
        saldo_inicial=datos.saldo_inicial,
    )
    db.add(planilla)
    db.flush()
    _insertar(
        db,
        planilla.id,
        [e.Concepto(id=uuid4(), tipo=t, nombre=n, montos=[]) for t, n in sugeridos],
    )
    return _confirmar(db, usuario_id, planilla.id)


def guardar(
    db: Session, usuario_id: UUID, planilla_id: UUID, datos: e.PlanillaContenido, ahora: datetime
) -> e.Planilla:
    planilla = _bloquear(db, usuario_id, planilla_id, datos.version)
    _validar_fechas(planilla, datos.conceptos)

    planilla.nombre = datos.nombre
    planilla.saldo_inicial = datos.saldo_inicial
    planilla.version += 1
    planilla.actualizada_en = ahora
    db.execute(delete(Concepto).where(Concepto.planilla_id == planilla_id))
    try:
        _insertar(db, planilla_id, datos.conceptos)
    except IntegrityError as exc:
        db.rollback()
        raise ErrorApi(
            422, "DATOS_INVALIDOS", "Hay identificadores que no pertenecen a esta planilla."
        ) from exc
    return _confirmar(db, usuario_id, planilla_id)


def cambiar_periodo(
    db: Session, usuario_id: UUID, planilla_id: UUID, datos: e.Periodo, ahora: datetime
) -> e.Planilla:
    planilla = _bloquear(db, usuario_id, planilla_id, datos.version)
    hasta = fin_periodo(datos.mes_inicio, datos.num_meses)
    fuera = (
        Monto.concepto_id.in_(select(Concepto.id).where(Concepto.planilla_id == planilla_id)),
        or_(Monto.fecha < datos.mes_inicio, Monto.fecha >= hasta),
    )
    if datos.eliminar_fuera:
        db.execute(delete(Monto).where(*fuera))
    else:
        fechas = db.scalars(select(Monto.fecha).where(*fuera).distinct())
        meses = sorted({f"{f:%Y-%m}" for f in fechas})
        if meses:
            raise ErrorApi(
                422,
                "MONTOS_FUERA_DE_PERIODO",
                "Hay importes fuera del nuevo periodo.",
                meses=meses,
            )
    planilla.mes_inicio = datos.mes_inicio
    planilla.num_meses = datos.num_meses
    planilla.version += 1
    planilla.actualizada_en = ahora
    db.flush()
    return _confirmar(db, usuario_id, planilla_id)


def duplicar(db: Session, usuario_id: UUID, planilla_id: UUID, ahora: datetime) -> e.Planilla:
    original = obtener(db, usuario_id, planilla_id)
    copia = Planilla(
        id=uuid4(),
        usuario_id=usuario_id,
        nombre=original.nombre[: LARGO_NOMBRE - len(SUFIJO_COPIA)].rstrip() + SUFIJO_COPIA,
        mes_inicio=original.mes_inicio,
        num_meses=original.num_meses,
        moneda=original.moneda,
        saldo_inicial=original.saldo_inicial,
        version=1,
        creada_en=ahora,
        actualizada_en=ahora,
    )
    db.add(copia)
    db.flush()
    _insertar(
        db,
        copia.id,
        [
            c.model_copy(
                update={
                    "id": uuid4(),
                    "montos": [m.model_copy(update={"id": uuid4()}) for m in c.montos],
                }
            )
            for c in original.conceptos
        ],
    )
    return _confirmar(db, usuario_id, copia.id)


def eliminar(db: Session, usuario_id: UUID, planilla_id: UUID) -> None:
    borrada = db.scalar(
        delete(Planilla)
        .where(Planilla.id == planilla_id, Planilla.usuario_id == usuario_id)
        .returning(Planilla.id)
    )
    if borrada is None:
        raise _no_encontrada()
    db.commit()


def _bloquear(db: Session, usuario_id: UUID, planilla_id: UUID, version: int) -> Planilla:
    # El bloqueo ordena dos guardados simultáneos: el segundo verá la versión nueva.
    planilla = db.scalar(
        select(Planilla)
        .where(Planilla.id == planilla_id, Planilla.usuario_id == usuario_id)
        .with_for_update()
    )
    if planilla is None:
        raise _no_encontrada()
    if planilla.version != version:
        raise ErrorApi(409, "VERSION_DESFASADA", "Esta planilla cambió en otra pestaña.")
    return planilla


def _no_encontrada() -> ErrorApi:
    # Igual si no existe o si es de otro usuario.
    return ErrorApi(404, "NO_ENCONTRADO", "No encontramos esta planilla.")


def _validar_fechas(planilla: Planilla, conceptos: Iterable[e.Concepto]) -> None:
    desde, hasta = planilla.mes_inicio, fin_periodo(planilla.mes_inicio, planilla.num_meses)
    fuera = {
        f"conceptos.{i}.montos.{j}.fecha": "Está fuera del periodo de la planilla."
        for i, c in enumerate(conceptos)
        for j, m in enumerate(c.montos)
        if not desde <= m.fecha < hasta
    }
    if fuera:
        raise ErrorApi(422, "DATOS_INVALIDOS", "Hay fechas fuera del periodo.", fuera)


def _insertar(db: Session, planilla_id: UUID, conceptos: list[e.Concepto]) -> None:
    if not conceptos:
        return
    db.execute(
        insert(Concepto),
        [
            {
                "id": c.id,
                "planilla_id": planilla_id,
                "tipo": c.tipo,
                "nombre": c.nombre,
                "orden": i,
            }
            for i, c in enumerate(conceptos)
        ],
    )
    montos = [
        {
            "id": m.id,
            "concepto_id": c.id,
            "fecha": m.fecha,
            "importe": m.importe,
            "detalle": m.detalle,
            "orden": i,
        }
        for c in conceptos
        for i, m in enumerate(c.montos)
    ]
    if montos:
        db.execute(insert(Monto), montos)


def _confirmar(db: Session, usuario_id: UUID, planilla_id: UUID) -> e.Planilla:
    # Se lee antes de confirmar: la respuesta es exactamente lo que se guardó aquí.
    planilla = obtener(db, usuario_id, planilla_id)
    db.commit()
    return planilla
