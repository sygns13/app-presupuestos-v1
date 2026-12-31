"""Administración de usuarios. Uso: python -m app.cli crear-usuario --username X --nombre "Y" """

import argparse
import getpass
import re
import sys
from collections.abc import Sequence

from sqlalchemy import Engine
from sqlalchemy.orm import Session

from app.auth import servicio
from app.db import obtener_engine

CLAVE_MAX = 200  # el mismo límite que el acceso
CLAVE_RECOMENDADA = 12


def _username(valor: str) -> str:
    if not re.fullmatch(r"[A-Za-z0-9._-]{3,50}", valor):
        raise argparse.ArgumentTypeError("3 a 50 caracteres: letras, números, punto, guion o _")
    return valor


def _nombre(valor: str) -> str:
    valor = valor.strip()
    if not 1 <= len(valor) <= 100:
        raise argparse.ArgumentTypeError("de 1 a 100 caracteres")
    return valor


def _leer_clave() -> str | None:
    """Por teclado sin mostrarla, o por la entrada estándar: nunca como argumento."""
    if sys.stdin.isatty():
        clave = getpass.getpass("Contraseña: ")
    else:
        clave = sys.stdin.readline().rstrip("\r\n")
    if not 1 <= len(clave) <= CLAVE_MAX:
        print(f"La contraseña debe tener de 1 a {CLAVE_MAX} caracteres.", file=sys.stderr)
        return None
    if len(clave) < CLAVE_RECOMENDADA:
        print(
            f"Aviso: menos de {CLAVE_RECOMENDADA} caracteres, fácil de adivinar.", file=sys.stderr
        )
    return clave


def _mostrar(username: str, clave: str, elegida: bool) -> None:
    if elegida:
        print(f"Usuario: {username}\nContraseña: la elegida")
        return
    print(f"Usuario: {username}\nContraseña: {clave}\nGuárdala: no se volverá a mostrar.")


def main(argv: Sequence[str] | None = None, engine: Engine | None = None) -> int:
    parser = argparse.ArgumentParser(prog="app.cli")
    ordenes = parser.add_subparsers(dest="orden", required=True)
    crear = ordenes.add_parser("crear-usuario", help="crea un usuario con contraseña aleatoria")
    crear.add_argument("--username", type=_username, required=True)
    crear.add_argument("--nombre", type=_nombre, required=True)
    cambiar = ordenes.add_parser("cambiar-clave", help="genera otra contraseña y cierra sesiones")
    cambiar.add_argument("--username", type=_username, required=True)
    for orden in (crear, cambiar):
        orden.add_argument(
            "--elegir", action="store_true", help="pide la contraseña en vez de generarla"
        )
    args = parser.parse_args(argv)
    elegida = None
    if args.elegir:
        elegida = _leer_clave()
        if elegida is None:
            return 1

    with Session(engine or obtener_engine()) as db:
        if args.orden == "crear-usuario":
            try:
                clave = servicio.crear_usuario(db, args.username, args.nombre, elegida)
            except servicio.UsernameOcupado:
                print(
                    f'El usuario "{args.username}" ya existe. No se cambió nada.', file=sys.stderr
                )
                return 1
            _mostrar(args.username, clave, args.elegir)
            return 0

        usuario = servicio.buscar_usuario(db, args.username)
        if usuario is None:
            print(f'El usuario "{args.username}" no existe.', file=sys.stderr)
            return 1
        username = usuario.username
        _mostrar(username, servicio.cambiar_clave(db, usuario, elegida), args.elegir)
        return 0


if __name__ == "__main__":
    sys.exit(main())
