import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, inspect, text
from sqlalchemy.exc import ProgrammingError

from app.db import ESQUEMA
from tests.integration.conftest import NuevoCliente


def test_s0_ca2_salud_ok_con_el_rol_de_la_api(nuevo_cliente: NuevoCliente) -> None:
    r = nuevo_cliente().get("/api/salud")
    assert (r.status_code, r.json()) == (200, {"estado": "ok"})


def test_s0_ca4_migrar_no_crea_nada_en_public(alembic: Config, engine_owner: Engine) -> None:
    command.upgrade(alembic, "head")
    command.downgrade(alembic, "base")
    command.upgrade(alembic, "head")

    ins = inspect(engine_owner)
    assert ins.get_table_names(schema="public") == []
    assert "alembic_version" in ins.get_table_names(schema=ESQUEMA)


@pytest.mark.parametrize("esquema", ["finanzas", "public"])
def test_s0_ca5_rol_app_no_crea_tablas(engine_app: Engine, esquema: str) -> None:
    with (
        engine_app.connect() as con,
        pytest.raises(ProgrammingError, match="permission denied for schema"),
    ):
        con.execute(text(f"CREATE TABLE {esquema}.intruso (id int)"))


def test_modelos_y_migraciones_coinciden(alembic: Config) -> None:
    command.upgrade(alembic, "head")
    command.check(alembic)


def test_s0_rol_app_obtiene_permisos_en_tablas_nuevas(
    engine_owner: Engine, engine_app: Engine
) -> None:
    try:
        with engine_owner.begin() as con:
            con.execute(text("CREATE TABLE finanzas.tmp_permisos (id int)"))
        with engine_app.begin() as con:
            con.execute(text("INSERT INTO finanzas.tmp_permisos VALUES (1)"))
            con.execute(text("UPDATE finanzas.tmp_permisos SET id = 2"))
            assert con.scalar(text("SELECT id FROM finanzas.tmp_permisos")) == 2
            con.execute(text("DELETE FROM finanzas.tmp_permisos"))
    finally:
        with engine_owner.begin() as con:
            con.execute(text("DROP TABLE IF EXISTS finanzas.tmp_permisos"))
