import os
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import pytest
from alembic import command
from alembic.config import Config as AlembicConfig
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, make_url, text
from sqlalchemy.orm import Session

from app.auth import servicio
from app.auth.dependencias import reloj as dependencia_reloj
from app.config import Config, obtener_config
from app.db import crear_engine, obtener_engine
from app.main import crear_app


def _url(variable: str) -> str:
    url = os.environ.get(variable)
    if not url:
        pytest.exit(f"Falta {variable}. Usa: node scripts/verificar.mjs --paso 2", 2)
    if not (make_url(url).database or "").endswith("_test"):
        pytest.exit(f"{variable} no apunta a una BD terminada en _test. Se aborta.", 2)
    return url


@pytest.fixture(scope="session")
def engine_owner() -> Iterator[Engine]:
    engine = create_engine(_url("TEST_OWNER_URL"))
    yield engine
    engine.dispose()


@pytest.fixture(scope="session")
def engine_app() -> Iterator[Engine]:
    engine = crear_engine(_url("TEST_APP_URL"))
    yield engine
    engine.dispose()


ORIGEN = "http://localhost:5181"


@dataclass
class Reloj:
    ahora: datetime

    def avanzar(self, **delta: float) -> None:
        self.ahora += timedelta(**delta)


@pytest.fixture
def reloj() -> Reloj:
    return Reloj(datetime(2027, 1, 1, 12, tzinfo=UTC))


@pytest.fixture
def app(engine_app: Engine, engine_owner: Engine, alembic: AlembicConfig, reloj: Reloj) -> FastAPI:
    """API contra la BD de pruebas, sin datos previos y con reloj simulado."""
    command.upgrade(alembic, "head")
    with engine_owner.begin() as con:
        con.execute(text("TRUNCATE finanzas.usuario CASCADE"))
    app = crear_app()
    app.dependency_overrides[obtener_engine] = lambda: engine_app
    app.dependency_overrides[obtener_config] = lambda: Config(
        database_url="", origenes_permitidos=ORIGEN, cookie_segura=False
    )
    app.dependency_overrides[dependencia_reloj] = lambda: reloj.ahora
    return app


NuevoCliente = Callable[[], TestClient]


@pytest.fixture
def nuevo_cliente(app: FastAPI) -> NuevoCliente:
    """Cada cliente es un navegador distinto: cookies propias."""
    return lambda: TestClient(app, headers={"Origin": ORIGEN})


@dataclass
class Cuenta:
    username: str
    clave: str


@pytest.fixture
def ana(app: FastAPI, engine_app: Engine) -> Cuenta:
    with Session(engine_app) as db:
        return Cuenta("ana", servicio.crear_usuario(db, "ana", "Ana Prueba"))


def entrar(cliente: TestClient, cuenta: Cuenta) -> TestClient:
    r = cliente.post(
        "/api/auth/login", json={"username": cuenta.username, "password": cuenta.clave}
    )
    assert r.status_code == 200, r.text
    return cliente


@pytest.fixture
def alembic(monkeypatch: pytest.MonkeyPatch) -> Iterator[AlembicConfig]:
    """Alembic contra la BD de pruebas; al terminar la deja en la última versión."""
    monkeypatch.setenv("DATABASE_URL", _url("TEST_OWNER_URL"))
    obtener_config.cache_clear()
    cfg = AlembicConfig("alembic.ini")
    yield cfg
    command.upgrade(cfg, "head")
    obtener_config.cache_clear()
