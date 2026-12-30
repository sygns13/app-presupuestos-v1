from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

from app.auth import limitador as mod
from app.auth.limitador import Limitador
from app.seguridad import generar_clave, hashear_clave, verificar_clave

T0 = datetime(2027, 1, 1, tzinfo=UTC)
ANA = ("ana", "10.0.0.1")


def test_clave_generada_tiene_20_caracteres_y_no_se_repite() -> None:
    claves = {generar_clave() for _ in range(50)}
    assert len(claves) == 50
    assert {len(c) for c in claves} == {20}


def test_verificar_clave() -> None:
    h = hashear_clave("correcta-y-larga")
    assert h.startswith("$argon2id$")
    assert verificar_clave(h, "correcta-y-larga")
    assert not verificar_clave(h, "otra")
    assert not verificar_clave(None, "correcta-y-larga")
    assert not verificar_clave("no-es-un-hash", "x")


def test_s1_ca3_ventana_del_limitador() -> None:
    lim = Limitador()
    assert all(lim.reservar(ANA, T0 + timedelta(minutes=i)) for i in range(5))
    assert not lim.reservar(ANA, T0 + timedelta(minutes=14, seconds=59))
    # Vence el primer fallo: queda un solo intento libre.
    assert lim.reservar(ANA, T0 + timedelta(minutes=15))
    assert not lim.reservar(ANA, T0 + timedelta(minutes=15))


def test_limitador_separa_usuario_e_ip_y_olvida_al_acertar() -> None:
    lim = Limitador()
    for _ in range(5):
        lim.reservar(ANA, T0)
    assert lim.reservar(("ana", "10.0.0.2"), T0)
    assert lim.reservar(("luis", "10.0.0.1"), T0)
    lim.olvidar(ANA)
    assert lim.reservar(ANA, T0)


def test_limitador_no_se_supera_con_intentos_simultaneos() -> None:
    lim = Limitador()
    with ThreadPoolExecutor(20) as ex:
        permitidos = sum(ex.map(lambda _: lim.reservar(ANA, T0), range(200)))
    assert permitidos == 5


def test_limitador_acota_la_memoria() -> None:
    lim = Limitador()
    for i in range(mod.MAX_CLAVES + 50):
        lim.reservar((f"u{i}", "ip"), T0)
    assert len(lim._intentos) <= mod.MAX_CLAVES
