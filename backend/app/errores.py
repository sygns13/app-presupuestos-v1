from fastapi import Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel


class ErrorRespuesta(BaseModel):
    codigo: str
    mensaje: str
    campos: dict[str, str] | None = None


class ErrorApi(Exception):
    def __init__(self, estado: int, codigo: str, mensaje: str) -> None:
        super().__init__(mensaje)
        self.estado = estado
        self.cuerpo = ErrorRespuesta(codigo=codigo, mensaje=mensaje)


def manejar_error_api(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, ErrorApi)  # noqa: S101
    return JSONResponse(exc.cuerpo.model_dump(exclude_none=True), status_code=exc.estado)
