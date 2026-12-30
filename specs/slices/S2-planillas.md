# S2 — Planillas

**Objetivo:** gestionar varias planillas propias.

**Cubre:** R3, R4

## Alcance

- Migración: `planilla`, `concepto`, `monto`. Se crean juntas porque la lista y el duplicado las necesitan.
- API: listar, crear, obtener, duplicar, eliminar y PUT. En este slice, la UI usa el PUT solo para renombrar.
- UI: Mis planillas con sus cuatro estados, diálogo Nueva planilla, menú por tarjeta.

**No incluye:** edición de conceptos e importes en la UI.

## Nueva planilla

| Campo | Regla | Valor inicial |
|---|---|---|
| Nombre | 1–100 caracteres, sin espacios extremos | "Presupuesto {año}" |
| Mes de inicio | Mes y año | Mes actual |
| Cantidad de meses | 1–12 | 12 |
| Moneda | `PEN`, `USD` o `EUR` | `PEN` |
| Saldo inicial | Importe, admite negativo | 0 |

Al crear → abre la planilla con conceptos sugeridos y sin importes. Ingresos: los de `INGRESOS_SUGERIDOS` en `.env` (por defecto Sueldo, Otros ingresos). Egresos: Vivienda, Alimentación, Transporte, Servicios, Salud, Otros gastos.

En S2 la ruta `/planillas/:id` muestra solo cabecera y conceptos en lectura.

## Reglas

- Lista ordenada por `actualizada_en` descendente. Los totales se calculan en una consulta, no una por planilla.
- Duplicar copia todo con IDs nuevos; nombre "{nombre} (copia)", recortado a 100 caracteres.
- Eliminar pide confirmación mostrando el nombre. Es definitivo.
- Los nombres repetidos están permitidos.
- El PUT ya cumple todo el contrato de [S3](S3-hoja-ingresos.md#contrato-del-put), con sus tests de backend.

## Criterios de aceptación

| ID | Criterio | Test |
|---|---|---|
| S2-CA1 | Sin planillas se ve el estado vacío con la acción de crear | E2E |
| S2-CA2 | Crear planilla nov 2026 × 4 meses → periodo "nov 2026 – feb 2027" | E2E |
| S2-CA3 | Nombre vacío, 0 o 13 meses, moneda desconocida → 422 con el campo señalado | Integración + unidad front |
| S2-CA4 | Renombrar se refleja en la lista tras recargar | E2E |
| S2-CA5 | Duplicar y luego modificar la copia no altera el original | Integración |
| S2-CA6 | Eliminar borra también conceptos y montos | Integración |
| S2-CA7 | Matriz de aislamiento completa: B no lista, ve, edita, duplica ni elimina planillas de A | Integración |
| S2-CA8 | Listar 50 planillas usa un número fijo de consultas | Integración |
| S2-CA9 | Migración sube, baja y sube sin error | Integración |

## Demo

Crear dos planillas, renombrar, duplicar, eliminar. Entrar con otro usuario y ver su lista vacía.
