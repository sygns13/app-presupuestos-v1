import os
from collections.abc import Iterator

import pytest
from alembic import command
from alembic.config import Config as AlembicConfig
from sqlalchemy import Engine, create_engine, make_url

from app.config import obtener_config
from app.db import crear_engine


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


@pytest.fixture
def alembic(monkeypatch: pytest.MonkeyPatch) -> Iterator[AlembicConfig]:
    """Alembic contra la BD de pruebas; al terminar la deja en la última versión."""
    monkeypatch.setenv("DATABASE_URL", _url("TEST_OWNER_URL"))
    obtener_config.cache_clear()
    cfg = AlembicConfig("alembic.ini")
    yield cfg
    command.upgrade(cfg, "head")
    obtener_config.cache_clear()
