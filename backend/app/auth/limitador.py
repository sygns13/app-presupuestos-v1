from datetime import datetime, timedelta
from threading import Lock

MAX_FALLOS = 5
VENTANA = timedelta(minutes=15)
MAX_CLAVES = 10_000


class Limitador:
    """Fallos de login por usuario + IP, en memoria del proceso."""

    def __init__(self) -> None:
        self._intentos: dict[tuple[str, str], list[datetime]] = {}
        self._lock = Lock()

    def reservar(self, clave: tuple[str, str], ahora: datetime) -> bool:
        """Anota el intento antes de verificarlo, para que varios a la vez no superen el límite."""
        with self._lock:
            recientes = [t for t in self._intentos.get(clave, []) if ahora - t < VENTANA]
            if len(recientes) >= MAX_FALLOS:
                self._intentos[clave] = recientes
                return False
            if clave not in self._intentos and len(self._intentos) >= MAX_CLAVES:
                self._liberar(ahora)
            self._intentos[clave] = [*recientes, ahora]
            return True

    def olvidar(self, clave: tuple[str, str]) -> None:
        with self._lock:
            self._intentos.pop(clave, None)

    def _liberar(self, ahora: datetime) -> None:
        self._intentos = {k: v for k, v in self._intentos.items() if ahora - v[-1] < VENTANA}
        while len(self._intentos) >= MAX_CLAVES:
            self._intentos.pop(next(iter(self._intentos)))
