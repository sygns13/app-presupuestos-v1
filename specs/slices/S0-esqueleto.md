# S0 — Esqueleto

**Objetivo:** app mínima que arranca con un comando, conecta web → API → BD y tiene los tests funcionando.

**Cubre:** R11

## Alcance

- `git init`, `.gitignore`, `.env.example`, README con arranque.
- Backend: FastAPI, configuración por variables, `GET /api/salud`, Alembic con el esquema `finanzas`.
- Frontend: Vite + React + Tailwind con los tokens de [02-ux-ui](../02-ux-ui.md#diseño-visual); página que muestra el estado de la API.
- Compose: `migrate`, `api`, `web`, unidos al contenedor `microservicio-postgres15` existente. SQL de esquema y roles.
- `scripts/verificar.mjs` y un test real por nivel.

**No incluye:** tablas de negocio, login.

## Tareas

1. Fijar versiones en lockfiles ([01](../01-arquitectura.md#stack)).
2. SQL idempotente de esquema y roles.
3. Backend y migración inicial vacía.
4. Frontend y nginx con proxy `/api`.
5. Compose local con healthchecks.
6. Puerta de calidad.

## Criterios de aceptación

| ID | Criterio | Test |
|---|---|---|
| S0-CA1 | Desde un clon limpio, `node scripts/preparar.mjs` y `docker compose -f compose.yaml -f compose.local.yaml up -d --build --wait` dejan todo sano | Humo |
| S0-CA2 | `http://localhost:5180` abre sin errores y llega a la API. Desde S1 la conexión solo se muestra si falla | E2E |
| S0-CA3 | Con la BD detenida, `/api/salud` responde 503 y la web muestra el error sin romperse | Integración + E2E |
| S0-CA4 | Tras migrar, no hay objetos nuevos en `public` | Integración |
| S0-CA5 | `finanzas_app` no puede crear tablas | Integración |
| S0-CA6 | La puerta de calidad devuelve código ≠ 0 si un test falla | Manual, una vez |
| S0-CA7 | Los contenedores existentes y sus bases siguen igual | Manual: comparar antes y después |

## Demo

Arrancar y abrir la web. La caída de la BD se demuestra solo en el entorno de pruebas: el PostgreSQL de uso diario no se detiene.
