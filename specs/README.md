# Finanzas personales — specs

App web para registrar ingresos y egresos por mes en una hoja única, ver el balance, editar e imprimir. Multiusuario, varias planillas por usuario.

## Documentos base

| Doc | Contenido |
|---|---|
| [00-producto](00-producto.md) | Glosario, alcance, requisitos, supuestos |
| [01-arquitectura](01-arquitectura.md) | Stack, datos, API, seguridad, Docker |
| [02-ux-ui](02-ux-ui.md) | Pantallas, diseño visual, interacción, accesibilidad |
| [03-pruebas](03-pruebas.md) | Niveles de test, comandos, puerta de calidad |

## Slices

Cada slice es vertical (BD → API → UI → tests) y deja la app funcionando en Docker local.

| # | Slice | Resultado visible | Depende de | Estado |
|---|---|---|---|---|
| S0 | [Esqueleto](slices/S0-esqueleto.md) | `docker compose up` abre la app; tests corren | — | **Hecho** (2026-12-30) |
| S1 | [Login](slices/S1-login.md) | Entrar y salir con el usuario generado | S0 | **Hecho** (2026-12-30) |
| S2 | [Planillas](slices/S2-planillas.md) | Crear, listar, renombrar, duplicar, eliminar | S1 | **Hecho** (2026-12-30) |
| S3 | [Hoja: ingresos](slices/S3-hoja-ingresos.md) | Anotar ingresos por concepto y fecha, varios por día, con autoguardado | S2 | **Hecho** (2026-12-30) |
| S4 | [Egresos y balance](slices/S4-egresos-balance.md) | Hoja completa con balance mensual y acumulado | S3 | **Hecho** (2026-12-30) |
| S5 | [Impresión](slices/S5-impresion.md) | Imprimir o guardar PDF en A4 | S4 | **Hecho** (2026-12-30) |
| S6 | [Pulido](slices/S6-pulido.md) | Gráfico, móvil, accesibilidad, casos de error | S5 | **Hecho** (2026-12-30) |
| S7 | [Despliegue VPS](slices/S7-despliegue-vps.md) | App en producción con HTTPS y vuelta atrás | S6 | **Hecho** (2026-12-30) |
| S8 | [Color fucsia](slices/S8-color.md) | Paleta nueva con el fucsia como principal | S7 | **Hecho** (2026-12-31) |
| S9 | [Resumen general](slices/S9-resumen-general.md) | Inicio con totales de todas las planillas, por año y periodo | S8 | **Hecho** (2026-12-31) |

**MVP usable:** S0–S5.

## Flujo por slice

1. Leer el slice y sus docs base. Resolver dudas antes de codificar.
2. Escribir los tests de los criterios de aceptación (CA); verlos fallar.
3. Implementar hasta verde.
4. Pasar la puerta de calidad ([03-pruebas](03-pruebas.md#puerta-de-calidad)).
5. Demo manual en Docker local.
6. Marcar estado aquí. Si cambió una decisión, actualizar el doc base en el mismo avance.

No se empieza un slice con el anterior en rojo.

## Terminado significa

- Todos los CA tienen al menos un test que los nombra (ej. `S3-CA2`) y pasa.
- Puerta de calidad completa en verde, incluidos los tests de slices anteriores.
- Migración probada: subir, bajar y volver a subir.
- Sin secretos en el repo.
