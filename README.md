# Finanzas personales

App web para anotar ingresos y egresos por fecha, ver el balance por mes e imprimirlo. Specs y avance: [specs/](specs/README.md).

## Requisitos

Docker, Node 24, [uv](https://docs.astral.sh/uv/) y un contenedor PostgreSQL ≥ 15 en marcha.

## Arranque local

```
node scripts/preparar.mjs
docker compose -f compose.yaml -f compose.local.yaml up -d --build --wait
```

Abrir http://localhost:5180. La documentación de la API está en http://localhost:8010/api/docs, solo en esta máquina.

`preparar.mjs` crea `.env` y el esquema `finanzas` dentro del PostgreSQL indicado en `.env`. Se puede repetir.

Crear un usuario (la contraseña se muestra una sola vez):

```
docker compose -f compose.yaml -f compose.local.yaml exec api python -m app.cli crear-usuario --username ana --nombre "Ana"
```

`cambiar-clave --username ana` genera otra y cierra sus sesiones.

## Probar desde el teléfono

Con el teléfono en la misma red wifi y la IP de esta máquina (`ipconfig`):

```
$env:IP_RED = "192.168.1.10"      # PowerShell
docker compose -f compose.yaml -f compose.local.yaml -f compose.red.yaml up -d --wait
```

Abrir `http://IP:5180` en el teléfono. Va sin HTTPS: úsalo solo en una red de confianza y, al terminar, repite el comando de arranque normal para cerrarlo.

## Detener

`docker compose -f compose.yaml -f compose.local.yaml down`. Los datos quedan en PostgreSQL.

## Desarrollo

```
cd backend  && uv sync
cd frontend && npm ci && npx playwright install chromium && npm run dev
```

## Pruebas

```
node scripts/verificar.mjs            # todo; exigido para cerrar un slice
node scripts/verificar.mjs --paso 1   # rápido, sin Docker
node scripts/contrato.mjs             # regenerar tipos tras cambiar la API
```

Las pruebas usan su propio PostgreSQL desechable, nunca el de uso diario.

## Producción

Publicar, volver atrás y administrar: [docs/operacion.md](docs/operacion.md).
