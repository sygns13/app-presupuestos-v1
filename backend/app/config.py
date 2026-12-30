from functools import lru_cache

from pydantic_settings import BaseSettings


class Config(BaseSettings):
    database_url: str
    # Orígenes que pueden escribir, separados por comas. Vacío = ninguno.
    origenes_permitidos: str = ""
    cookie_segura: bool = True

    @property
    def origenes(self) -> frozenset[str]:
        return frozenset(o.strip() for o in self.origenes_permitidos.split(",") if o.strip())


@lru_cache
def obtener_config() -> Config:
    return Config()
