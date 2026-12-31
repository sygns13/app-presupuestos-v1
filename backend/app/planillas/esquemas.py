from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

from app.tipos import (
    Fecha,
    Importe,
    ImporteConSigno,
    ImportePositivo,
    Mes,
    Nombre,
    limpiar_espacios,
    regla,
    sin_control,
)

MAX_CONCEPTOS = 200
MAX_MONTOS = 5000

Moneda = Literal["PEN", "USD", "EUR"]
Tipo = Literal["INGRESO", "EGRESO"]
Detalle = Annotated[
    Annotated[
        str,
        BeforeValidator(limpiar_espacios),
        StringConstraints(max_length=200),
        AfterValidator(sin_control),
    ]
    | None,
    AfterValidator(lambda v: v or None),
]


class _DesdeModelo(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Monto(_DesdeModelo):
    id: UUID
    fecha: Fecha
    importe: ImportePositivo
    detalle: Detalle = None


class Concepto(_DesdeModelo):
    id: UUID
    tipo: Tipo
    nombre: Nombre
    montos: list[Monto]


class PlanillaNueva(BaseModel):
    nombre: Nombre
    mes_inicio: Mes
    num_meses: Annotated[int, Field(ge=1, le=12)]
    moneda: Moneda
    saldo_inicial: ImporteConSigno


class Periodo(BaseModel):
    version: Annotated[int, Field(ge=1)]
    mes_inicio: Mes
    num_meses: Annotated[int, Field(ge=1, le=12)]
    # Confirma que se pierden los importes que queden fuera.
    eliminar_fuera: bool = False


class PlanillaContenido(BaseModel):
    """Contenido completo: lo que no viene se elimina."""

    version: Annotated[int, Field(ge=1)]
    nombre: Nombre
    saldo_inicial: ImporteConSigno
    conceptos: Annotated[list[Concepto], Field(max_length=MAX_CONCEPTOS)]

    @model_validator(mode="after")
    def _limites(self) -> Self:
        montos = [m.id for c in self.conceptos for m in c.montos]
        if len(montos) > MAX_MONTOS:
            raise regla(f"Una planilla admite hasta {MAX_MONTOS} importes.")
        if len(set(montos)) < len(montos) or len({c.id for c in self.conceptos}) < len(
            self.conceptos
        ):
            raise regla("Hay identificadores repetidos.")
        return self


class Planilla(_DesdeModelo):
    id: UUID
    version: int
    nombre: str
    mes_inicio: Mes
    num_meses: int
    moneda: Moneda
    saldo_inicial: Importe
    actualizada_en: datetime
    conceptos: list[Concepto]


class TotalesAnio(_DesdeModelo):
    anio: int
    total_ingresos: Importe
    total_egresos: Importe


class PlanillaResumen(_DesdeModelo):
    id: UUID
    nombre: str
    mes_inicio: Mes
    num_meses: int
    moneda: Moneda
    saldo_inicial: Importe
    total_ingresos: Importe
    total_egresos: Importe
    # Según la fecha de cada importe; solo años con importes.
    por_anio: list[TotalesAnio]
    actualizada_en: datetime
