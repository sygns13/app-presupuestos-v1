from datetime import datetime, timedelta

from sqlalchemy import delete, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.modelos import Sesion, Usuario
from app.seguridad import (
    generar_clave,
    generar_token,
    hashear_clave,
    hashear_token,
    verificar_clave,
)

INACTIVIDAD_MAX = timedelta(days=7)
VIDA_MAX = timedelta(days=30)
# El último uso se guarda como mucho cada 5 min, para no escribir en cada petición.
PRECISION_USO = timedelta(minutes=5)


class UsernameOcupado(Exception):
    pass


def buscar_usuario(db: Session, username: str) -> Usuario | None:
    return db.scalar(select(Usuario).where(func.lower(Usuario.username) == username.lower()))


def crear_usuario(db: Session, username: str, nombre: str, clave: str | None = None) -> str:
    """Devuelve la contraseña, generada si no se da; no se vuelve a poder consultar."""
    clave = clave or generar_clave()
    db.add(Usuario(username=username, nombre=nombre, password_hash=hashear_clave(clave)))
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise UsernameOcupado(username) from exc
    return clave


def cambiar_clave(db: Session, usuario: Usuario, clave: str | None = None) -> str:
    clave = clave or generar_clave()
    usuario.password_hash = hashear_clave(clave)
    db.execute(delete(Sesion).where(Sesion.usuario_id == usuario.id))
    db.commit()
    return clave


def autenticar(db: Session, username: str, clave: str) -> Usuario | None:
    usuario = buscar_usuario(db, username)
    correcta = verificar_clave(usuario.password_hash if usuario else None, clave)
    return usuario if usuario and usuario.activo and correcta else None


def abrir_sesion(db: Session, usuario: Usuario, ahora: datetime) -> str:
    db.execute(
        delete(Sesion).where(
            or_(Sesion.expira_en <= ahora, Sesion.ultimo_uso_en <= ahora - INACTIVIDAD_MAX)
        )
    )
    token = generar_token()
    db.add(
        Sesion(
            token_hash=hashear_token(token),
            usuario_id=usuario.id,
            creada_en=ahora,
            ultimo_uso_en=ahora,
            expira_en=ahora + VIDA_MAX,
        )
    )
    db.commit()
    return token


def usuario_de_sesion(db: Session, token: str, ahora: datetime) -> Usuario | None:
    sesion = db.get(Sesion, hashear_token(token))
    if (
        sesion is None
        or not sesion.usuario.activo
        or ahora >= sesion.expira_en
        or ahora - sesion.ultimo_uso_en >= INACTIVIDAD_MAX
    ):
        return None
    usuario = sesion.usuario
    if ahora - sesion.ultimo_uso_en >= PRECISION_USO:
        sesion.ultimo_uso_en = ahora
        db.commit()
    return usuario


def cerrar_sesion(db: Session, token: str) -> None:
    db.execute(delete(Sesion).where(Sesion.token_hash == hashear_token(token)))
    db.commit()
