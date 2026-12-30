from datetime import date
from decimal import Decimal
from typing import Any
from uuid import uuid4

import pytest
from pydantic import TypeAdapter, ValidationError

from app.planillas.esquemas import MAX_CONCEPTOS, MAX_MONTOS, Detalle, PlanillaContenido
from app.planillas.servicio import fin_periodo
from app.tipos import Fecha, ImporteConSigno, ImportePositivo, Mes, Nombre


def valido(tipo: Any, valor: Any) -> bool:
    try:
        TypeAdapter(tipo).validate_python(valor)
    except ValidationError:
        return False
    return True


def test_importe_se_lee_exacto_y_sale_con_dos_decimales() -> None:
    t = TypeAdapter(ImportePositivo)
    assert t.validate_python("0.1") + t.validate_python("0.2") == Decimal("0.3")
    assert t.dump_python(Decimal("1200.5")) == "1200.50"


@pytest.mark.parametrize(
    "valor",
    [
        "0",
        "0.00",
        "-1",
        "1.234",
        "1e3",
        "NaN",
        "Infinity",
        "1,5",
        "",
        " 1",
        "٣",
        "1000000000",
        1.5,
        7,
    ],
)
def test_importe_positivo_rechaza(valor: Any) -> None:
    assert not valido(ImportePositivo, valor)


def test_limites_de_importe() -> None:
    assert valido(ImportePositivo, "999999999.99")
    assert valido(ImporteConSigno, "-999999999.99")
    assert valido(ImporteConSigno, "0")
    assert not valido(ImporteConSigno, "-1000000000")


def test_fecha_y_mes() -> None:
    assert TypeAdapter(Fecha).validate_python("2028-02-29") == date(2028, 2, 29)
    for mala in (
        "2027-02-29",
        "2027-02-31",
        "29/02/2028",
        "2027-1-5",
        "20270105",
        1700000000,
        None,
    ):
        assert not valido(Fecha, mala)
    assert TypeAdapter(Mes).validate_python("2027-02") == date(2027, 2, 1)
    for malo in ("2027-13", "2027-00", "2027-02-01", "1999-01"):
        assert not valido(Mes, malo)


def test_texto_se_normaliza_y_rechaza_caracteres_de_control() -> None:
    assert TypeAdapter(Nombre).validate_python("  Luz \n y\u00a0agua ") == "Luz y agua"
    assert valido(Nombre, "ñ" * 100)
    for malo in ("", "   ", "a\x00b", "\ud800", "x" * 101):
        assert not valido(Nombre, malo)
    assert TypeAdapter(Detalle).validate_python("  ") is None


def test_fin_periodo() -> None:
    assert fin_periodo(date(2026, 11, 1), 1) == date(2026, 12, 1)
    assert fin_periodo(date(2026, 11, 1), 2) == date(2027, 1, 1)
    assert fin_periodo(date(2027, 1, 1), 12) == date(2028, 1, 1)


def test_limites_de_contenido() -> None:
    def contenido(conceptos: int, montos: int) -> dict[str, Any]:
        cs: list[dict[str, Any]] = [
            {"id": str(uuid4()), "tipo": "EGRESO", "nombre": "x", "montos": []}
            for _ in range(conceptos)
        ]
        for i in range(montos):
            cs[i % conceptos]["montos"].append(
                {"id": str(uuid4()), "fecha": "2027-01-01", "importe": "1"}
            )
        return {"version": 1, "nombre": "x", "saldo_inicial": "0", "conceptos": cs}

    assert valido(PlanillaContenido, contenido(MAX_CONCEPTOS, MAX_MONTOS))
    assert not valido(PlanillaContenido, contenido(MAX_CONCEPTOS + 1, 0))
    assert not valido(PlanillaContenido, contenido(MAX_CONCEPTOS, MAX_MONTOS + 1))
    repetido = contenido(2, 0)
    repetido["conceptos"][1]["id"] = repetido["conceptos"][0]["id"]
    assert not valido(PlanillaContenido, repetido)
