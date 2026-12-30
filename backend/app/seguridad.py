import hashlib
import secrets
from threading import BoundedSemaphore
from typing import Annotated

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Depends, Request

from app.config import Config, obtener_config
from app.errores import ErrorApi

_hasher = PasswordHasher()  # Argon2id
# Cada verificación usa 64 MiB: se limita cuántas corren a la vez.
_cupo = BoundedSemaphore(4)

# Sin caracteres que se confunden al copiar a mano (0/O, 1/l/I).
_ALFABETO = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def generar_clave(largo: int = 20) -> str:
    return "".join(secrets.choice(_ALFABETO) for _ in range(largo))


def hashear_clave(clave: str) -> str:
    with _cupo:
        return _hasher.hash(clave)


# Para gastar el mismo tiempo cuando el usuario no existe.
_HASH_SENUELO = hashear_clave(secrets.token_urlsafe(16))


def verificar_clave(password_hash: str | None, clave: str) -> bool:
    with _cupo:
        try:
            _hasher.verify(password_hash or _HASH_SENUELO, clave)
        except (VerificationError, InvalidHashError):
            return False
    return password_hash is not None


def generar_token() -> str:
    return secrets.token_urlsafe(32)


def hashear_token(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


def verificar_origen(request: Request, config: Annotated[Config, Depends(obtener_config)]) -> None:
    """CSRF: toda escritura debe venir de la propia web."""
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return
    if request.headers.get("origin") not in config.origenes:
        raise ErrorApi(403, "ORIGEN_NO_PERMITIDO", "Origen no permitido.")
