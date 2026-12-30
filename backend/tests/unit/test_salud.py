from fastapi.testclient import TestClient

from app.config import Config, obtener_config
from app.db import crear_engine, obtener_engine
from app.main import crear_app


def test_s0_ca3_sin_bd_responde_503_sin_filtrar_datos() -> None:
    app = crear_app()
    # Puerto 1: conexión rechazada, como una BD detenida.
    engine = crear_engine("postgresql+psycopg://usuario:secreta@127.0.0.1:1/x_test")
    app.dependency_overrides[obtener_engine] = lambda: engine
    app.dependency_overrides[obtener_config] = lambda: Config(database_url="")

    r = TestClient(app).get("/api/salud")

    assert r.status_code == 503
    assert r.json() == {
        "codigo": "BD_NO_DISPONIBLE",
        "mensaje": "La base de datos no responde.",
    }
