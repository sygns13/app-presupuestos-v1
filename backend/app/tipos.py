"""Tipos de entrada y salida compartidos por la API."""

import re
import unicodedata
from datetime import date
from decimal import Decimal
from typing import Annotated, Any

from pydantic import (
    AfterValidator,
    BeforeValidator,
    Field,
    PlainSerializer,
    StringConstraints,
    WithJsonSchema,
)
from pydantic_core import PydanticCustomError

IMPORTE_MAX = Decimal("999999999.99")


def regla(mensaje: str) -> PydanticCustomError:
    """Error de validación cuyo mensaje se muestra tal cual al usuario."""
    return PydanticCustomError("regla", "{mensaje}", {"mensaje": mensaje})


def limpiar_espacios(v: Any) -> Any:
    return " ".join(v.split()) if isinstance(v, str) else v


def sin_control(v: str) -> str:
    # PostgreSQL no admite el carácter nulo.
    if any(unicodedata.category(c) in {"Cc", "Cs"} for c in v):
        raise regla("Tiene caracteres no permitidos.")
    return v


Nombre = Annotated[
    str,
    BeforeValidator(limpiar_espacios),
    StringConstraints(min_length=1, max_length=100),
    AfterValidator(sin_control),
]


def _leer_importe(v: Any) -> Any:
    if isinstance(v, Decimal):
        return v
    # Solo texto: un número JSON ya pasó por coma flotante.
    if not isinstance(v, str) or not re.fullmatch(r"-?[0-9]{1,12}(\.[0-9]{1,2})?", v):
        raise regla("No es un importe válido.")
    return Decimal(v)


Importe = Annotated[
    Decimal,
    BeforeValidator(_leer_importe),
    PlainSerializer(lambda v: f"{v:.2f}", return_type=str),
    WithJsonSchema({"type": "string", "examples": ["1200.50"]}),
]
ImportePositivo = Annotated[Importe, Field(gt=0, le=IMPORTE_MAX)]
ImporteConSigno = Annotated[Importe, Field(ge=-IMPORTE_MAX, le=IMPORTE_MAX)]


def _leer_fecha(v: Any) -> Any:
    if isinstance(v, date):
        return v
    if isinstance(v, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", v):
        try:
            return date.fromisoformat(v)
        except ValueError:
            pass
    raise regla("No es una fecha válida.")


Fecha = Annotated[
    date,
    BeforeValidator(_leer_fecha),
    WithJsonSchema({"type": "string", "format": "date", "examples": ["2027-01-15"]}),
]


def _leer_mes(v: Any) -> Any:
    if isinstance(v, date):
        return v
    if isinstance(v, str) and re.fullmatch(r"20[0-9]{2}-(0[1-9]|1[0-2])", v):
        return date.fromisoformat(f"{v}-01")
    raise regla("No es un mes válido.")


Mes = Annotated[
    date,
    BeforeValidator(_leer_mes),
    PlainSerializer(lambda v: v.strftime("%Y-%m"), return_type=str),
    WithJsonSchema({"type": "string", "examples": ["2027-01"]}),
]
