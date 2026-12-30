# S1 — Login

**Objetivo:** entrar y salir con un usuario generado; nada es accesible sin sesión.

**Cubre:** R1, R2, R3 (base)

## Alcance

- Migración: `usuario`, `sesion`.
- `POST /auth/login`, `POST /auth/logout`, `GET /auth/yo`.
- Dependencia `usuario_actual` obligatoria en todas las rutas salvo `/salud` y `/auth/login`.
- Límite de intentos y verificación de `Origin`.
- Comandos:
  - `python -m app.cli crear-usuario --username X --nombre "Y"`: genera contraseña aleatoria de 20 caracteres y la muestra **una sola vez**.
  - `python -m app.cli cambiar-clave --username X`: genera otra y cierra sus sesiones.
- UI: `/login`, rutas protegidas, menú de usuario con Cerrar sesión.

**No incluye:** registro público, recuperación por correo, cambio de contraseña desde la UI.

## Reglas

- Sesión vencida en cualquier llamada (401) → `/login`, con aviso, y vuelta a la ruta original tras entrar.
- La ruta de retorno solo admite rutas internas.
- El contador de intentos vive en memoria de la API (un solo proceso). Reiniciar la API lo borra; aceptado.
- La IP se toma de `X-Forwarded-For` solo si la conexión viene de una red privada (nginx).
- Cambiar la clave de un usuario: `docker compose -f compose.yaml -f compose.local.yaml exec api python -m app.cli cambiar-clave --username X`.

## Criterios de aceptación

| ID | Criterio | Test |
|---|---|---|
| S1-CA1 | Credenciales correctas → "Mis planillas" con el nombre del usuario | E2E |
| S1-CA2 | Credenciales incorrectas → "Usuario o contraseña incorrectos", igual si el usuario no existe | Integración + E2E |
| S1-CA3 | Sexto intento tras 5 fallos en 15 min → 429, aun con la clave correcta | Integración |
| S1-CA4 | Cerrar sesión la invalida en el servidor: la cookie anterior da 401 | Integración |
| S1-CA5 | Sesión inactiva más de 7 días o con más de 30 días → 401 | Integración con reloj simulado |
| S1-CA6 | Toda ruta no pública responde 401 sin sesión (recorre las rutas registradas) | Integración |
| S1-CA7 | Escritura con `Origin` ajeno o ausente → 403 | Integración |
| S1-CA8 | La BD no contiene la contraseña ni el token en claro | Integración |
| S1-CA9 | `crear-usuario` con username repetido (sin distinguir mayúsculas) falla con mensaje claro y no cambia nada | Integración |
| S1-CA10 | Usuario con `activo = false` no entra y sus sesiones dejan de valer | Integración |

## Demo

Crear el usuario por comando, entrar, recargar (sigue dentro), salir, intentar abrir `/`.
