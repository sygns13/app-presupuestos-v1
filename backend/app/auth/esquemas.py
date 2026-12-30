from typing import Annotated

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, StringConstraints

from app.tipos import limpiar_espacios, sin_control


class Credenciales(BaseModel):
    username: Annotated[
        str,
        BeforeValidator(limpiar_espacios),
        StringConstraints(min_length=1, max_length=50),
        AfterValidator(sin_control),
    ]
    # Sin recortar espacios: forman parte de la contraseña.
    password: Annotated[str, StringConstraints(min_length=1, max_length=200)]


class UsuarioActual(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    username: str
    nombre: str
