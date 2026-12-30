from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints


class Credenciales(BaseModel):
    username: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
    # Sin recortar espacios: forman parte de la contraseña.
    password: Annotated[str, StringConstraints(min_length=1, max_length=200)]


class UsuarioActual(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    username: str
    nombre: str
