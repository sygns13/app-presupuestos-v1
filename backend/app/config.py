from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from pydantic_settings import BaseSettings


def _lista(texto: str) -> list[str]:
    return [v.strip() for v in texto.split(",") if v.strip()]


class Config(BaseSettings):
    database_url: str
    # Orígenes que pueden escribir, separados por comas. Vacío = ninguno.
    origenes_permitidos: str = ""
    cookie_segura: bool = True
    # Conceptos de ingreso con los que nace una planilla, en orden.
    ingresos_sugeridos: str = "Sueldo,Otros ingresos"

    @property
    def origenes(self) -> frozenset[str]:
        return frozenset(_lista(self.origenes_permitidos))

    @property
    def ingresos(self) -> list[str]:
        return _lista(self.ingresos_sugeridos)


@lru_cache
def obtener_config() -> Config:
    return Config()


Ajustes = Annotated[Config, Depends(obtener_config)]
