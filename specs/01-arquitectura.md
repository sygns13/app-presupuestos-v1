# 01 — Arquitectura

## Vista general

```
Navegador ──> web (nginx: React estático + proxy /api) ──> api (FastAPI) ──> PostgreSQL, esquema "finanzas"
```

Mismo origen para web y API: sin CORS y con cookies simples. Solo `web` publica puerto; en desarrollo también `api` y `db`.

## Stack

Versiones consultadas en npm/PyPI el 2026-12-30. S0 las fija en los lockfiles tras comprobar que conviven.

| Capa | Elección |
|---|---|
| Frontend | React 19.3, TypeScript 5.9, Vite 8.4, React Router 8.5 |
| Estado servidor | TanStack Query 5.109 |
| Formularios | React Hook Form 7.94 + Zod 4.6 |
| Estilos | Tailwind CSS 4.3 |
| Gráfico | SVG propio, en un archivo aparte |
| Backend | Python 3.13, FastAPI 0.170, Pydantic 2, Uvicorn 0.58 |
| Datos | SQLAlchemy 2.1 (síncrono), psycopg 3.3, Alembic 1.20 |
| Contraseñas | argon2-cffi 25.1 (Argon2id) |
| BD | PostgreSQL ≥ 15. Local: 15.7, la del contenedor `microservicio-postgres15` existente |
| Tests | pytest, Vitest, Testing Library, Playwright, axe |

**Gráfico propio y no Recharts:** son dos paneles sencillos; evita una dependencia grande y permite leerlo con teclado.

TypeScript 5.9 y no 7: `openapi-typescript` 7.13 pide `^5` y `typescript-eslint` 8.79 pide `<6.1`.

## Estructura

```
backend/
  app/{main,config,db,seguridad,cli}.py
  app/{auth,planillas}/{rutas,servicio,modelos,esquemas}.py
  migrations/
  tests/{unit,integration}/
frontend/
  src/{app,api,componentes,features/{auth,planillas,resumen,hoja,grafico,impresion}}/
  e2e/
casos/balance.json        # casos de cálculo compartidos back/front
infra/{postgres,nginx}/
scripts/preparar.mjs      # crea .env, esquema y roles
scripts/verificar.mjs     # puerta de calidad (Windows y Linux)
compose.yaml              # base: web, api, migrate
compose.local.yaml        # puertos + red del PostgreSQL existente
compose.test.yaml         # + PostgreSQL desechable para tests
compose.prod.yaml         # VPS: BD propia y Traefik (S7)
.env.example
```

## Modelo de datos

Todo en el esquema `finanzas`, declarado en `MetaData(schema=...)`. La tabla de versiones de Alembic también vive ahí. Nada se crea en `public`.

**usuario**

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK |
| username | varchar(50) | Único sin distinguir mayúsculas (índice sobre `lower(username)`) |
| nombre | varchar(100) | |
| password_hash | text | Argon2id |
| activo | boolean | default true |
| creado_en | timestamptz | |

**sesion**

| Columna | Tipo | Regla |
|---|---|---|
| token_hash | bytea | PK. SHA-256 del token; el token nunca se guarda |
| usuario_id | uuid | FK, ON DELETE CASCADE |
| creada_en, ultimo_uso_en, expira_en | timestamptz | Inactividad máx. 7 días; vida máx. 30 días |

**planilla**

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK |
| usuario_id | uuid | FK, ON DELETE CASCADE, indexada |
| nombre | varchar(100) | No vacío |
| mes_inicio | date | Día 1 (CHECK) |
| num_meses | smallint | 1–12 (CHECK) |
| moneda | varchar(3) | `PEN`, `USD` o `EUR` (lo valida la API) |
| saldo_inicial | numeric(14,2) | default 0 |
| version | integer | default 1; +1 en cada guardado |
| creada_en, actualizada_en | timestamptz | |

**concepto**

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK; lo genera el cliente |
| planilla_id | uuid | FK, ON DELETE CASCADE, indexada |
| tipo | varchar(7) | `INGRESO` / `EGRESO` (CHECK) |
| nombre | varchar(100) | No vacío |
| orden | smallint | Posición dentro del tipo |

**monto** (una fila por línea anotada)

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK; lo genera el cliente |
| concepto_id | uuid | FK, ON DELETE CASCADE, indexada |
| fecha | date | Dentro del periodo (lo valida la API). Se puede repetir |
| importe | numeric(14,2) | > 0 (CHECK) |
| detalle | varchar(200) | Opcional |
| orden | smallint | Posición entre las líneas de la misma fecha |

Totales y balances **no se guardan**: se calculan.

## Dinero

- BD `numeric`, Python `Decimal`, JSON como texto (`"1200.50"`).
- Frontend calcula en céntimos enteros. Nunca `float`.
- Máximo por monto: 999 999 999.99.
- `casos/balance.json` se ejecuta en Vitest (hoja completa y resumen general) y en pytest (totales de la lista, en SQL): deben coincidir.

## API

Prefijo `/api`. Errores: `{"codigo": "...", "mensaje": "...", "campos": {...}}`, con `campos` opcional.

| Método y ruta | Uso | Respuestas |
|---|---|---|
| GET `/salud` | Estado de API y BD | 200, 503 |
| POST `/auth/login` | Abrir sesión | 200, 401, 429 |
| POST `/auth/logout` | Cerrar sesión | 204 |
| GET `/auth/yo` | Usuario actual | 200, 401 |
| GET `/planillas` | Lista con totales, también por año (`por_anio`) | 200 |
| POST `/planillas` | Crear | 201, 422 |
| GET `/planillas/{id}` | Planilla completa | 200, 404 |
| PUT `/planillas/{id}` | Reemplazar contenido completo | 200, 404, 409, 422 |
| PUT `/planillas/{id}/periodo` | Cambiar meses (S4) | 200, 404, 409, 422 |
| POST `/planillas/{id}/duplicar` | Copiar | 201, 404 |
| DELETE `/planillas/{id}` | Eliminar | 204, 404 |

**Por qué un PUT completo:** la hoja es pequeña (límite 200 conceptos y 5000 montos), se guarda en una transacción y no quedan estados a medias.

**Concurrencia:** el PUT envía `version`. Si no coincide → 409 y no se escribe nada.

**Contrato:** los tipos TS se generan desde el OpenAPI; la puerta de calidad falla si están desfasados.

## Seguridad

- Cookie de sesión: token aleatorio de 256 bits, `HttpOnly`, `SameSite=Lax`, `Secure` en producción, `Path=/api`.
- Toda escritura exige `Origin` igual al origen configurado (CSRF).
- Toda consulta de planilla filtra por `usuario_id` de la sesión. Planilla ajena → 404, no 403.
- Login: 5 fallos por usuario+IP en 15 min → 429. Mismo mensaje y tiempo similar exista o no el usuario.
- Contraseña: mínimo 12 caracteres.
- nginx (`infra/nginx/seguridad.conf`), en web, recursos y API: CSP con `frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`. HSTS lo pone quien termina HTTPS.
- La API responde `Cache-Control: no-store`. Su documentación no se publica: solo en el puerto local de `api`.
- Contenedores sin root, sin privilegios y con disco de solo lectura (`/tmp` en memoria). Secretos solo en `.env` (ignorado por git).
- Logs sin contraseñas, tokens ni importes.

## Roles de BD

| Rol | Permisos | Lo usa |
|---|---|---|
| `finanzas_owner` | Dueño del esquema `finanzas` | Servicio `migrate` |
| `finanzas_app` | SELECT/INSERT/UPDATE/DELETE en `finanzas` | `api` |

Ninguno accede a otros esquemas de la BD. El mismo SQL (`infra/postgres/`) crea esquema y roles en local y en VPS.

## Docker local

Proyecto Compose `finanzas`: `web`, `api` y `migrate`. La BD es el contenedor `microservicio-postgres15` que ya existe en la máquina.

| Dato | Valor |
|---|---|
| Contenedor / red | `microservicio-postgres15` / `aforo255` (red externa para Compose). En el host: puerto 5434 |
| Base de datos | `postgres` |
| Esquema | `finanzas`, nuevo |

Ese contenedor guarda otras bases y esquemas: no se tocan. Arranca solo con Docker (`restart: unless-stopped`). Las pruebas usan otro PostgreSQL desechable.

| Servicio | Puerto en host |
|---|---|
| web | 127.0.0.1:5180 |
| api | 127.0.0.1:8010 |
| db de pruebas | 127.0.0.1:5441 |
| web de pruebas | 127.0.0.1:5181 |

Libres al 2026-12-30. 80, 443, 5432 y 5433 ya están ocupados en esta máquina.

Arranque: `migrate` termina bien → `api` sana → `web`.
