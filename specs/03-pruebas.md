# 03 — Pruebas

## Niveles

| Nivel | Herramienta | Qué cubre |
|---|---|---|
| Unidad back | pytest | Cálculo, validaciones, contraseñas |
| Integración back | pytest + PostgreSQL real | Rutas, permisos, migraciones, concurrencia. Nunca SQLite |
| Unidad front | Vitest + Testing Library | Cálculo, lectura de importes, componentes |
| E2E | Playwright (Chromium) | Flujos completos contra Docker |
| Accesibilidad | axe en Playwright | Cada pantalla |
| Humo | script | Entorno ya desplegado (local y VPS) |

## Reglas

- Cada test de aceptación lleva el ID del criterio: `test_s2_ca3_...`, `"S3-CA2: ..."`.
- Cada bug corregido deja un test que antes fallaba.
- Los E2E crean sus propios datos y usuario; no dependen del orden.
- Los E2E y tests de integración usan un PostgreSQL desechable (`compose.test.yaml`, BD `finanzas_test`), nunca el PostgreSQL de uso diario. El arranque aborta si el nombre de la BD no termina en `_test`.
- Sin esperas fijas en E2E: esperar por estado visible.
- Todos los E2E fallan si la app lanza un error o la CSP bloquea algo.
- Un test inestable se arregla; no se reintenta hasta que pase ni se omite.

## Puerta de calidad

`node scripts/verificar.mjs` ejecuta todo y falla si algo falla.

| Paso | Comprobaciones, en paralelo |
|---|---|
| 1 | ruff · mypy · pytest unidad · ESLint · tsc · Vitest · contrato OpenAPI · peso del JS inicial |
| 2 | pytest integración (una BD `_test` por proceso) · build de imágenes · `npm audit` y `uv audit` de producción |
| 3 | Playwright + axe contra las imágenes construidas |

- Muestra un resumen por comprobación y la salida completa solo de las que fallan.
- `--paso N` ejecuta un paso; el cierre de un slice exige los tres.
- Playwright limita sus procesos a la mitad de los núcleos.

## Cobertura

Mínimo 90 % de líneas en cálculo, validación y servicios de `auth` y `planillas`. Sin meta en el resto.

## Matriz de aislamiento entre usuarios

Obligatoria para cada ruta con `{id}`. Con el usuario B sobre una planilla de A: respuesta 404 y datos de A intactos. Un test recorre las rutas registradas y falla si aparece una con `{id}` que no esté en la matriz.

## Casos compartidos de balance

`casos/balance.json` incluye como mínimo:

1. Ejemplo de [00-producto](00-producto.md#forma-de-la-hoja).
2. Planilla vacía.
3. Solo egresos: balance negativo.
4. Saldo inicial negativo.
5. Suma con decimales: 0.10 + 0.20 = 0.30.
6. Importes máximos en 200 conceptos × 12 meses.
7. Periodo que cruza el año: nov–feb.
8. Varias líneas en un concepto: el mismo día y en días distintos del mes.
9. Primer y último día de mes, incluido 29/02/2028.
