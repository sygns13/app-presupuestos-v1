from collections.abc import Iterator
from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Engine, MetaData, create_engine
from sqlalchemy.orm import DeclarativeBase, Session

from app.config import obtener_config

ESQUEMA = "finanzas"


class Base(DeclarativeBase):
    metadata = MetaData(
        schema=ESQUEMA,
        naming_convention={
            "ix": "ix_%(table_name)s_%(column_0_N_name)s",
            "uq": "uq_%(table_name)s_%(column_0_N_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "fk": "fk_%(table_name)s_%(column_0_name)s",
            "pk": "pk_%(table_name)s",
        },
    )


def crear_engine(url: str) -> Engine:
    # 5 + 5 = 10 conexiones como máximo; el rol finanzas_app admite 15.
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=5,
        pool_timeout=5,
        connect_args={"connect_timeout": 2},
    )


@lru_cache
def obtener_engine() -> Engine:
    return crear_engine(obtener_config().database_url)


def obtener_db(engine: Annotated[Engine, Depends(obtener_engine)]) -> Iterator[Session]:
    with Session(engine) as db:
        yield db


Db = Annotated[Session, Depends(obtener_db)]
