import hashlib
import io
import re

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.auth.dependencias import COOKIE
from app.cli import main as cli
from tests.integration.conftest import Cuenta, NuevoCliente, Reloj, entrar

PUBLICAS = {("get", "/api/salud"), ("post", "/api/auth/login")}


def rutas(app: FastAPI) -> list[tuple[str, str]]:
    return [
        (metodo, re.sub(r"{\w+}", "00000000-0000-0000-0000-000000000000", ruta))
        for ruta, metodos in app.openapi()["paths"].items()
        for metodo in metodos
    ]


def test_s1_ca1_login_devuelve_usuario_y_cookie_protegida(
    nuevo_cliente: NuevoCliente, ana: Cuenta
) -> None:
    c = nuevo_cliente()
    r = c.post("/api/auth/login", json={"username": " ANA ", "password": ana.clave})
    assert (r.status_code, r.json()) == (200, {"username": "ana", "nombre": "Ana Prueba"})
    cookie = r.headers["set-cookie"]
    for atributo in ("HttpOnly", "SameSite=lax", "Path=/api", "Max-Age=2592000"):
        assert atributo in cookie
    assert c.get("/api/auth/yo").json() == {"username": "ana", "nombre": "Ana Prueba"}


def test_s1_ca2_misma_respuesta_exista_o_no_el_usuario(
    nuevo_cliente: NuevoCliente, ana: Cuenta
) -> None:
    respuestas = [
        nuevo_cliente().post("/api/auth/login", json={"username": u, "password": "incorrecta"})
        for u in ("ana", "nadie")
    ]
    assert [r.status_code for r in respuestas] == [401, 401]
    assert respuestas[0].json() == respuestas[1].json()
    assert respuestas[0].json()["mensaje"] == "Usuario o contraseña incorrectos."


def test_s1_ca3_bloqueo_tras_5_fallos(
    nuevo_cliente: NuevoCliente, ana: Cuenta, reloj: Reloj
) -> None:
    c = nuevo_cliente()
    for _ in range(5):
        r = c.post("/api/auth/login", json={"username": "ana", "password": "incorrecta"})
        assert r.status_code == 401
    correcta = {"username": "Ana", "password": ana.clave}
    assert c.post("/api/auth/login", json=correcta).status_code == 429
    reloj.avanzar(minutes=15)
    assert c.post("/api/auth/login", json=correcta).status_code == 200


def test_s1_ca4_cerrar_sesion_la_invalida_en_el_servidor(
    nuevo_cliente: NuevoCliente, ana: Cuenta
) -> None:
    c, otro = entrar(nuevo_cliente(), ana), entrar(nuevo_cliente(), ana)
    token = c.cookies[COOKIE]
    assert c.post("/api/auth/logout").status_code == 204
    assert COOKIE not in c.cookies

    copia = nuevo_cliente()
    copia.cookies.set(COOKIE, token)
    assert copia.get("/api/auth/yo").status_code == 401
    assert otro.get("/api/auth/yo").status_code == 200


def test_s1_ca5_caduca_por_inactividad(
    nuevo_cliente: NuevoCliente, ana: Cuenta, reloj: Reloj
) -> None:
    c = entrar(nuevo_cliente(), ana)
    reloj.avanzar(days=6, hours=23)
    assert c.get("/api/auth/yo").status_code == 200  # el uso renueva el plazo
    reloj.avanzar(days=6, hours=23)
    assert c.get("/api/auth/yo").status_code == 200
    reloj.avanzar(days=7)
    assert c.get("/api/auth/yo").status_code == 401


def test_s1_ca5_caduca_a_los_30_dias_aunque_se_use(
    nuevo_cliente: NuevoCliente, ana: Cuenta, reloj: Reloj
) -> None:
    c = entrar(nuevo_cliente(), ana)
    # Cookie sin vencimiento: se prueba el control del servidor, no el del navegador.
    token = c.cookies[COOKIE]
    c.cookies.clear()
    c.cookies.set(COOKIE, token)
    for _ in range(29):
        reloj.avanzar(days=1)
        assert c.get("/api/auth/yo").status_code == 200
    reloj.avanzar(days=1)
    assert c.get("/api/auth/yo").status_code == 401


def test_s1_ca6_rutas_privadas_exigen_sesion(app: FastAPI, nuevo_cliente: NuevoCliente) -> None:
    todas = rutas(app)
    assert set(todas) >= PUBLICAS
    privadas = [r for r in todas if r not in PUBLICAS]
    assert privadas
    for metodo, ruta in privadas:
        assert nuevo_cliente().request(metodo, ruta).status_code == 401, (metodo, ruta)


@pytest.mark.parametrize("origen", [None, "http://malo.example", "null"])
def test_s1_ca7_escritura_desde_otro_origen(
    app: FastAPI, nuevo_cliente: NuevoCliente, ana: Cuenta, origen: str | None
) -> None:
    c = entrar(nuevo_cliente(), ana)
    del c.headers["Origin"]
    cabeceras = {"Origin": origen} if origen else {}
    escrituras = [r for r in rutas(app) if r[0] not in {"get", "head", "options"}]
    assert escrituras
    for metodo, ruta in escrituras:
        r = c.request(metodo, ruta, headers=cabeceras)
        assert (r.status_code, r.json()["codigo"]) == (403, "ORIGEN_NO_PERMITIDO"), ruta
    assert c.get("/api/auth/yo").status_code == 200  # la sesión sigue abierta


def test_s1_ca8_la_bd_no_guarda_secretos_en_claro(
    nuevo_cliente: NuevoCliente, ana: Cuenta, engine_owner: Engine
) -> None:
    token = entrar(nuevo_cliente(), ana).cookies[COOKIE]
    with engine_owner.connect() as con:
        volcado = str(con.execute(text("SELECT u::text FROM finanzas.usuario u")).all())
        guardado = con.execute(text("SELECT token_hash FROM finanzas.sesion")).scalar_one()
    assert ana.clave not in volcado
    assert "$argon2id$" in volcado
    assert bytes(guardado) == hashlib.sha256(token.encode()).digest()


def test_s1_ca9_username_repetido_no_cambia_nada(
    nuevo_cliente: NuevoCliente,
    ana: Cuenta,
    engine_app: Engine,
    capsys: pytest.CaptureFixture[str],
) -> None:
    assert cli(["crear-usuario", "--username", "ANA", "--nombre", "Otra"], engine_app) == 1
    salida = capsys.readouterr()
    assert "ya existe" in salida.err
    assert "Contraseña" not in salida.out
    assert entrar(nuevo_cliente(), ana).get("/api/auth/yo").json()["nombre"] == "Ana Prueba"


def test_s1_ca10_usuario_inactivo(
    nuevo_cliente: NuevoCliente, ana: Cuenta, engine_owner: Engine
) -> None:
    c = entrar(nuevo_cliente(), ana)
    with engine_owner.begin() as con:
        con.execute(text("UPDATE finanzas.usuario SET activo = false"))
    assert c.get("/api/auth/yo").status_code == 401
    r = nuevo_cliente().post("/api/auth/login", json={"username": "ana", "password": ana.clave})
    assert (r.status_code, r.json()["codigo"]) == (401, "CREDENCIALES_INCORRECTAS")


def _clave_mostrada(capsys: pytest.CaptureFixture[str]) -> str:
    encontrada = re.search(r"^Contraseña: (\S{20})$", capsys.readouterr().out, re.M)
    assert encontrada
    return encontrada[1]


def test_s1_cli_crear_y_cambiar_clave(
    nuevo_cliente: NuevoCliente,
    app: FastAPI,
    engine_app: Engine,
    capsys: pytest.CaptureFixture[str],
) -> None:
    assert cli(["crear-usuario", "--username", "luis", "--nombre", "Luis"], engine_app) == 0
    vieja = Cuenta("luis", _clave_mostrada(capsys))
    c = entrar(nuevo_cliente(), vieja)

    assert cli(["cambiar-clave", "--username", "LUIS"], engine_app) == 0
    nueva = Cuenta("luis", _clave_mostrada(capsys))
    assert c.get("/api/auth/yo").status_code == 401
    r = nuevo_cliente().post("/api/auth/login", json={"username": "luis", "password": vieja.clave})
    assert r.status_code == 401
    entrar(nuevo_cliente(), nueva)

    assert cli(["cambiar-clave", "--username", "nadie"], engine_app) == 1


def test_s7_ca5_clave_elegida(
    nuevo_cliente: NuevoCliente,
    app: FastAPI,
    engine_app: Engine,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    def escribir(texto: str) -> None:
        monkeypatch.setattr("sys.stdin", io.StringIO(texto))

    crear = ["crear-usuario", "--username", "eva", "--nombre", "Eva", "--elegir"]
    escribir("\n")
    assert cli(crear, engine_app) == 1  # vacía: no crea nada
    escribir("corta con ñ\r\n")
    assert cli(crear, engine_app) == 0
    salida = capsys.readouterr()
    assert "corta" not in salida.out + salida.err
    assert "fácil de adivinar" in salida.err
    c = entrar(nuevo_cliente(), Cuenta("eva", "corta con ñ"))

    escribir("una clave bastante larga\n")
    assert cli(["cambiar-clave", "--username", "eva", "--elegir"], engine_app) == 0
    assert "Aviso" not in capsys.readouterr().err
    assert c.get("/api/auth/yo").status_code == 401
    entrar(nuevo_cliente(), Cuenta("eva", "una clave bastante larga"))


def test_s1_datos_invalidos_no_devuelven_la_clave(nuevo_cliente: NuevoCliente) -> None:
    r = nuevo_cliente().post("/api/auth/login", json={"username": "", "password": "x" * 201})
    assert r.status_code == 422
    assert r.json()["campos"] == {
        "username": "Es demasiado corto.",
        "password": "Es demasiado largo.",
    }
    assert "xxx" not in r.text


def test_error_de_ruta_inexistente_usa_el_formato_comun(nuevo_cliente: NuevoCliente) -> None:
    r = nuevo_cliente().get("/api/no-existe")
    assert (r.status_code, r.json()["codigo"]) == (404, "NO_ENCONTRADO")


def test_test_client_no_comparte_cookies(nuevo_cliente: NuevoCliente, ana: Cuenta) -> None:
    entrar(nuevo_cliente(), ana)
    cliente: TestClient = nuevo_cliente()
    assert cliente.get("/api/auth/yo").status_code == 401
