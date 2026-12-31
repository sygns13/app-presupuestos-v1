import json
import re
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, event, inspect, text
from sqlalchemy.orm import Session

from app.auth import servicio as auth
from app.config import Config as Settings
from app.config import obtener_config
from tests.integration.conftest import ORIGEN, Cuenta, NuevoCliente, Reloj, entrar

NUEVA = {
    "nombre": "Presupuesto 2027",
    "mes_inicio": "2027-01",
    "num_meses": 3,
    "moneda": "PEN",
    "saldo_inicial": "0",
}
Json = dict[str, Any]


@pytest.fixture
def a(nuevo_cliente: NuevoCliente, ana: Cuenta) -> TestClient:
    return entrar(nuevo_cliente(), ana)


@pytest.fixture
def b(nuevo_cliente: NuevoCliente, engine_app: Engine, ana: Cuenta) -> TestClient:
    with Session(engine_app) as db:
        cuenta = Cuenta("beto", auth.crear_usuario(db, "beto", "Beto"))
    return entrar(nuevo_cliente(), cuenta)


def crear(c: TestClient, **cambios: Any) -> Json:
    r = c.post("/api/planillas", json=NUEVA | cambios)
    assert r.status_code == 201, r.text
    planilla: Json = r.json()
    return planilla


def monto(fecha: str, importe: str, detalle: str | None = None) -> Json:
    return {"id": str(uuid4()), "fecha": fecha, "importe": importe, "detalle": detalle}


def concepto(tipo: str, nombre: str, *montos: Json) -> Json:
    return {"id": str(uuid4()), "tipo": tipo, "nombre": nombre, "montos": list(montos)}


def contenido(planilla: Json, **cambios: Any) -> Json:
    campos = ("version", "nombre", "saldo_inicial", "conceptos")
    return {k: planilla[k] for k in campos} | cambios


def guardar(c: TestClient, planilla: Json, **cambios: Any) -> Json:
    r = c.put(f"/api/planillas/{planilla['id']}", json=contenido(planilla, **cambios))
    assert r.status_code == 200, r.text
    guardada: Json = r.json()
    return guardada


def leer(c: TestClient, planilla: Json) -> Json:
    r = c.get(f"/api/planillas/{planilla['id']}")
    assert r.status_code == 200, r.text
    leida: Json = r.json()
    return leida


def con_datos(c: TestClient, **cambios: Any) -> Json:
    return guardar(
        c,
        crear(c, **cambios),
        conceptos=[
            concepto("INGRESO", "Sueldo", monto("2027-01-31", "3000.00")),
            concepto(
                "EGRESO",
                "Comida",
                monto("2027-01-05", "120.10", "Mercado"),
                monto("2027-01-05", "15.20", "Panadería"),
            ),
        ],
    )


def test_s2_crear_trae_conceptos_sugeridos(a: TestClient) -> None:
    p = crear(a, saldo_inicial="-50.5")
    assert (p["version"], p["mes_inicio"], p["saldo_inicial"]) == (1, "2027-01", "-50.50")
    assert [(c["tipo"], c["nombre"], c["montos"]) for c in p["conceptos"]] == [
        ("INGRESO", "Sueldo", []),
        ("INGRESO", "Otros ingresos", []),
        ("EGRESO", "Vivienda", []),
        ("EGRESO", "Alimentación", []),
        ("EGRESO", "Transporte", []),
        ("EGRESO", "Servicios", []),
        ("EGRESO", "Salud", []),
        ("EGRESO", "Otros gastos", []),
    ]
    assert leer(a, p) == p


def test_s2_ingresos_sugeridos_configurables(app: FastAPI, a: TestClient) -> None:
    app.dependency_overrides[obtener_config] = lambda: Settings(
        database_url="", origenes_permitidos=ORIGEN, ingresos_sugeridos="Alquiler norte, Sueldo ,"
    )
    nombres = [c["nombre"] for c in crear(a)["conceptos"]]
    assert nombres[:3] == ["Alquiler norte", "Sueldo", "Vivienda"]


@pytest.mark.parametrize(
    ("campo", "valor"),
    [
        ("nombre", "   "),
        ("nombre", "x" * 101),
        ("nombre", "a\x00b"),
        ("num_meses", 0),
        ("num_meses", 13),
        ("moneda", "XXX"),
        ("mes_inicio", "2027-13"),
        ("saldo_inicial", "abc"),
        ("saldo_inicial", 10.5),
    ],
)
def test_s2_ca3_datos_invalidos_senalan_el_campo(a: TestClient, campo: str, valor: Any) -> None:
    r = a.post("/api/planillas", json=NUEVA | {campo: valor})
    assert r.status_code == 422
    assert list(r.json()["campos"]) == [campo]
    assert a.get("/api/planillas").json() == []


def test_s2_ca4_guardar_cambia_nombre_y_orden_de_la_lista(a: TestClient, reloj: Reloj) -> None:
    p1 = crear(a, nombre="Uno")
    reloj.avanzar(minutes=1)
    crear(a, nombre="Dos")
    assert [p["nombre"] for p in a.get("/api/planillas").json()] == ["Dos", "Uno"]
    reloj.avanzar(minutes=1)
    guardada = guardar(a, p1, nombre="  Uno   nuevo ")
    assert (guardada["nombre"], guardada["version"]) == ("Uno nuevo", 2)
    assert [p["nombre"] for p in a.get("/api/planillas").json()] == ["Uno nuevo", "Dos"]


def test_s2_lista_con_totales(a: TestClient) -> None:
    con_datos(a, saldo_inicial="100")
    [p] = a.get("/api/planillas").json()
    assert (p["saldo_inicial"], p["total_ingresos"], p["total_egresos"]) == (
        "100.00",
        "3000.00",
        "135.30",
    )


def test_s2_ca5_la_copia_es_independiente(a: TestClient, reloj: Reloj) -> None:
    original = con_datos(a, saldo_inicial="7")
    reloj.avanzar(minutes=1)
    r = a.post(f"/api/planillas/{original['id']}/duplicar")
    assert r.status_code == 201
    copia = r.json()
    assert copia["nombre"] == "Presupuesto 2027 (copia)"
    assert copia["saldo_inicial"] == "7.00"

    def sin_ids(p: Json) -> Any:
        return [
            (
                c["tipo"],
                c["nombre"],
                [(m["fecha"], m["importe"], m["detalle"]) for m in c["montos"]],
            )
            for c in p["conceptos"]
        ]

    assert sin_ids(copia) == sin_ids(original)

    def ids(p: Json) -> set[str]:
        return {x["id"] for c in p["conceptos"] for x in (c, *c["montos"])}

    assert not ids(copia) & ids(original)

    guardar(a, copia, nombre="Otra", conceptos=[])
    assert leer(a, original) == original


def test_s2_nombre_de_copia_no_supera_100(a: TestClient) -> None:
    p = crear(a, nombre="n" * 100)
    copia = a.post(f"/api/planillas/{p['id']}/duplicar").json()
    assert len(copia["nombre"]) == 100
    assert copia["nombre"].endswith("n (copia)")


def test_s2_ca6_eliminar_borra_todo_lo_suyo(a: TestClient, engine_owner: Engine) -> None:
    p, otra = con_datos(a), con_datos(a, nombre="Otra")
    assert a.delete(f"/api/planillas/{p['id']}").status_code == 204
    assert a.get(f"/api/planillas/{p['id']}").status_code == 404
    assert a.delete(f"/api/planillas/{p['id']}").status_code == 404
    assert leer(a, otra) == otra
    with engine_owner.connect() as con:
        assert con.scalar(text("SELECT count(*) FROM finanzas.concepto")) == 2
        assert con.scalar(text("SELECT count(*) FROM finanzas.monto")) == 3


# Toda ruta con {id} debe estar aquí (specs/03-pruebas.md, matriz de aislamiento).
AISLAMIENTO: dict[tuple[str, str], Callable[[Json], Json | None]] = {
    ("get", "/api/planillas/{planilla_id}"): lambda _: None,
    ("put", "/api/planillas/{planilla_id}"): lambda p: contenido(p, nombre="Robada"),
    ("delete", "/api/planillas/{planilla_id}"): lambda _: None,
    ("post", "/api/planillas/{planilla_id}/duplicar"): lambda _: None,
    ("put", "/api/planillas/{planilla_id}/periodo"): lambda p: {
        "version": p["version"],
        "mes_inicio": "2027-06",
        "num_meses": 1,
        "eliminar_fuera": True,
    },
}


def test_s2_ca7_matriz_de_aislamiento(app: FastAPI, a: TestClient, b: TestClient) -> None:
    con_id = {
        (metodo, ruta)
        for ruta, metodos in app.openapi()["paths"].items()
        for metodo in metodos
        if "{" in ruta
    }
    assert con_id == set(AISLAMIENTO)

    de_ana = con_datos(a)
    for (metodo, ruta), cuerpo in AISLAMIENTO.items():
        ruta_ana = re.sub(r"{\w+}", de_ana["id"], ruta)
        ajena = b.request(metodo, ruta_ana, json=cuerpo(de_ana))
        inexistente = b.request(metodo, re.sub(r"{\w+}", str(uuid4()), ruta), json=cuerpo(de_ana))
        assert ajena.status_code == 404, (metodo, ruta)
        assert ajena.json() == inexistente.json()
    assert b.get("/api/planillas").json() == []
    assert leer(a, de_ana) == de_ana


def test_s2_ca7_no_se_toman_conceptos_ni_montos_ajenos(a: TestClient, b: TestClient) -> None:
    de_ana, de_beto = con_datos(a), con_datos(b)
    [_, comida] = de_ana["conceptos"]
    for robado in (comida, concepto("EGRESO", "x", comida["montos"][0])):
        r = b.put(f"/api/planillas/{de_beto['id']}", json=contenido(de_beto, conceptos=[robado]))
        assert r.status_code == 422
        assert de_ana["id"] not in r.text
    assert leer(a, de_ana) == de_ana
    assert leer(b, de_beto) == de_beto


def test_s2_ca8_consultas_fijas(a: TestClient, engine_app: Engine) -> None:
    consultas: list[str] = []

    def contar(*args: Any) -> None:
        consultas.append(args[2])

    def medir(ruta: str) -> int:
        consultas.clear()
        assert a.get(ruta).status_code == 200
        return len(consultas)

    event.listen(engine_app, "before_cursor_execute", contar)
    try:
        p = con_datos(a)
        lista, una = medir("/api/planillas"), medir(f"/api/planillas/{p['id']}")
        for i in range(49):
            crear(a, nombre=f"P{i}")
        grande = guardar(
            a,
            p,
            conceptos=[concepto("EGRESO", f"C{i}", monto("2027-01-01", "1")) for i in range(100)],
        )
        assert medir("/api/planillas") == lista
        assert medir(f"/api/planillas/{grande['id']}") == una
        assert len(a.get("/api/planillas").json()) == 50
    finally:
        event.remove(engine_app, "before_cursor_execute", contar)


def test_s2_ca9_migracion_sube_baja_y_sube(alembic: Config, engine_owner: Engine) -> None:
    propias = {"planilla", "concepto", "monto"}
    command.upgrade(alembic, "head")
    command.downgrade(alembic, "0002")
    assert not propias & set(inspect(engine_owner).get_table_names(schema="finanzas"))
    command.upgrade(alembic, "head")
    assert propias <= set(inspect(engine_owner).get_table_names(schema="finanzas"))


# --- Reglas del PUT que usará la hoja (S3)


def test_s3_ca13_varias_lineas_el_mismo_dia_conservan_orden_y_detalle(a: TestClient) -> None:
    p = guardar(
        a,
        crear(a),
        conceptos=[
            concepto("EGRESO", "Bus", monto("2027-03-31", "2")),
            concepto(
                "INGRESO",
                "Ventas",
                monto("2027-01-05", "9.00", "segunda en monto, primera en orden"),
                monto("2027-01-05", "1.00"),
                monto("2027-01-01", "5.00"),
            ),
        ],
    )
    ventas, bus = p["conceptos"]
    assert [ventas["nombre"], bus["nombre"]] == ["Ventas", "Bus"]
    assert [m["importe"] for m in ventas["montos"]] == ["5.00", "9.00", "1.00"]


def test_s3_ca17_editar_o_quitar_una_linea_no_altera_las_demas(a: TestClient) -> None:
    p = con_datos(a)
    [_, comida] = p["conceptos"]
    mercado, pan = comida["montos"]
    mercado["importe"] = "99.00"
    p = guardar(a, p)
    assert p["conceptos"][1]["montos"] == [mercado, pan]
    p["conceptos"][1]["montos"] = [pan]
    assert guardar(a, p)["conceptos"][1]["montos"] == [pan]


def test_s3_ca7_version_desfasada_no_sobrescribe(a: TestClient) -> None:
    p = crear(a)
    guardada = guardar(a, p, nombre="Primera")
    r = a.put(f"/api/planillas/{p['id']}", json=contenido(p, nombre="Segunda"))
    assert (r.status_code, r.json()["codigo"]) == (409, "VERSION_DESFASADA")
    assert leer(a, p) == guardada


def test_s3_ca7_guardados_simultaneos_solo_gana_uno(a: TestClient) -> None:
    p = crear(a)
    with ThreadPoolExecutor(5) as ex:
        estados = list(
            ex.map(
                lambda i: (
                    a.put(
                        f"/api/planillas/{p['id']}", json=contenido(p, nombre=f"N{i}")
                    ).status_code
                ),
                range(5),
            )
        )
    assert sorted(estados) == [200, 409, 409, 409, 409]
    assert leer(a, p)["version"] == 2


@pytest.mark.parametrize(
    ("malo", "campo"),
    [
        (monto("2026-12-31", "1"), "fecha"),
        (monto("2027-04-01", "1"), "fecha"),
        (monto("2027-02-31", "1"), "fecha"),
        (monto("2027-01-01", "0"), "importe"),
        (monto("2027-01-01", "-5"), "importe"),
        (monto("2027-01-01", "1", "x" * 201), "detalle"),
    ],
)
def test_s3_ca11_put_invalido_no_cambia_nada(a: TestClient, malo: Json, campo: str) -> None:
    p = con_datos(a)
    conceptos = [
        concepto("EGRESO", "Bueno", monto("2027-01-01", "1")),
        concepto("EGRESO", "C", malo),
    ]
    r = a.put(f"/api/planillas/{p['id']}", json=contenido(p, nombre="No", conceptos=conceptos))
    assert r.status_code == 422
    assert list(r.json()["campos"]) == [f"conceptos.1.montos.0.{campo}"]
    assert leer(a, p) == p


def test_s3_planilla_al_limite_se_guarda_rapido(a: TestClient) -> None:
    conceptos = [
        concepto("EGRESO", f"C{i}", *(monto("2027-01-01", "999999999.99", "d") for _ in range(25)))
        for i in range(200)
    ]
    p = crear(a)
    inicio = time.perf_counter()
    guardar(a, p, conceptos=conceptos)
    assert time.perf_counter() - inicio < 3
    assert a.get("/api/planillas").json()[0]["total_egresos"] == "4999999999950.00"


# --- S4

CASOS = json.loads((Path(__file__).parents[3] / "casos/balance.json").read_text("utf8"))


@pytest.mark.parametrize("caso", CASOS, ids=[c["nombre"] for c in CASOS])
def test_s4_ca1_totales_de_la_lista(a: TestClient, caso: Json) -> None:
    campos = ("mes_inicio", "num_meses", "saldo_inicial")
    p = crear(a, **{k: caso[k] for k in campos})
    conceptos = [
        concepto(c["tipo"], "x", *(monto(m["fecha"], m["importe"]) for m in c["montos"]))
        for _ in range(caso.get("repetir_conceptos", 1))
        for c in caso["conceptos"]
    ]
    guardar(a, p, conceptos=conceptos)
    [resumen] = a.get("/api/planillas").json()
    esperado = caso["esperado"]
    for campo in ("total_ingresos", "total_egresos"):
        assert resumen[campo] == esperado[campo]
        # S9-CA1: el desglose suma lo mismo.
        assert sum(Decimal(t[campo]) for t in resumen["por_anio"]) == Decimal(esperado[campo])
    assert resumen["por_anio"] == caso["por_anio"]
    te_queda = (
        Decimal(resumen["saldo_inicial"])
        + Decimal(resumen["total_ingresos"])
        - Decimal(resumen["total_egresos"])
    )
    assert te_queda == Decimal(esperado["te_queda"])


def periodo(c: TestClient, p: Json, mes: str, num: int, **extra: Any) -> Any:
    datos = {"version": p["version"], "mes_inicio": mes, "num_meses": num} | extra
    return c.put(f"/api/planillas/{p['id']}/periodo", json=datos)


def test_s4_ca6_ampliar_conserva_los_importes(a: TestClient) -> None:
    p = con_datos(a)
    r = periodo(a, p, "2026-12", 12)
    assert r.status_code == 200
    ampliada = r.json()
    assert (ampliada["mes_inicio"], ampliada["num_meses"]) == ("2026-12", 12)
    assert ampliada["version"] == p["version"] + 1
    assert ampliada["conceptos"] == p["conceptos"]
    assert leer(a, p) == ampliada


def test_s4_ca7_recortar_avisa_y_solo_borra_al_confirmar(a: TestClient) -> None:
    fechas = ("2027-01-31", "2027-02-01", "2027-02-28", "2027-03-01")
    p = guardar(
        a, crear(a), conceptos=[concepto("EGRESO", "x", *(monto(f, "1.00") for f in fechas))]
    )
    otra = con_datos(a, nombre="Otra")
    r = periodo(a, p, "2027-02", 1)
    assert (r.status_code, r.json()["codigo"]) == (422, "MONTOS_FUERA_DE_PERIODO")
    assert r.json()["meses"] == ["2027-01", "2027-03"]
    assert leer(a, p) == p

    r = periodo(a, p, "2027-02", 1, eliminar_fuera=True)
    assert r.status_code == 200
    assert [m["fecha"] for m in r.json()["conceptos"][0]["montos"]] == ["2027-02-01", "2027-02-28"]
    assert leer(a, otra) == otra


def test_s4_periodo_controla_version_y_datos(a: TestClient) -> None:
    p = crear(a)
    assert periodo(a, p | {"version": 9}, "2027-01", 2).status_code == 409
    for mes, num in (("2027-13", 2), ("2027-01", 0), ("2027-01", 13)):
        assert periodo(a, p, mes, num).status_code == 422
    assert leer(a, p) == p


# --- S9


def test_s9_ca1_y_ca9_cada_importe_cuenta_en_el_anio_de_su_fecha(
    a: TestClient, b: TestClient
) -> None:
    def anotar(c: TestClient, factor: int) -> None:
        guardar(
            c,
            crear(c, mes_inicio="2026-11", num_meses=4, saldo_inicial="500"),
            conceptos=[
                concepto(
                    "INGRESO",
                    "Sueldo",
                    monto("2026-12-31", f"{factor}.10"),
                    monto("2027-01-01", f"{factor}.20"),
                ),
                concepto("EGRESO", "Luz", monto("2027-02-28", f"{factor}.05")),
                concepto("EGRESO", "Sin importes"),
            ],
        )

    anotar(a, 1)
    anotar(b, 1000)
    [p] = a.get("/api/planillas").json()
    assert p["por_anio"] == [
        {"anio": 2026, "total_ingresos": "1.10", "total_egresos": "0.00"},
        {"anio": 2027, "total_ingresos": "1.20", "total_egresos": "1.05"},
    ]
    assert (p["total_ingresos"], p["total_egresos"]) == ("2.30", "1.05")


def test_s9_ca10_sin_importes_no_hay_anios(a: TestClient) -> None:
    crear(a)
    [p] = a.get("/api/planillas").json()
    assert (p["total_ingresos"], p["total_egresos"], p["por_anio"]) == ("0.00", "0.00", [])


def test_s9_ca12_lista_grande_responde_rapido(a: TestClient, engine_owner: Engine) -> None:
    for i in range(20):
        crear(a, nombre=f"P{i}", mes_inicio=f"20{10 + i}-07", num_meses=12)
    with engine_owner.begin() as con:
        con.execute(text("DELETE FROM finanzas.concepto"))
        con.execute(
            text(
                "INSERT INTO finanzas.concepto (id, planilla_id, tipo, nombre, orden)"
                " SELECT gen_random_uuid(), p.id,"
                " CASE WHEN g % 2 = 0 THEN 'INGRESO' ELSE 'EGRESO' END, 'C', g"
                " FROM finanzas.planilla p, generate_series(1, 50) g"
            )
        )
        con.execute(
            text(
                "INSERT INTO finanzas.monto (id, concepto_id, fecha, importe, orden)"
                " SELECT gen_random_uuid(), c.id, p.mes_inicio + g * 3, 10, g"
                " FROM finanzas.concepto c JOIN finanzas.planilla p ON p.id = c.planilla_id,"
                " generate_series(1, 100) g"
            )
        )
    inicio = time.perf_counter()
    lista = a.get("/api/planillas").json()
    assert time.perf_counter() - inicio < 0.5
    assert len(lista) == 20
    assert {len(p["por_anio"]) for p in lista} == {2}
    assert {p["total_ingresos"] for p in lista} == {"25000.00"}
