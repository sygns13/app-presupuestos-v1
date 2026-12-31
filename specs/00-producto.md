# 00 — Producto

## Objetivo

Que una persona anote en una sola hoja lo que gana y gasta durante varios meses, y sepa cuánto le queda.

## Glosario

Usar estos términos en UI, código y BD.

| Término | Definición |
|---|---|
| **Planilla** | Hoja de un usuario que cubre de 1 a 12 meses consecutivos. Tiene ingresos, egresos y balance |
| **Concepto** | Fila de la planilla: nombre + tipo. Ej. "Sueldo", "Alquiler" |
| **Tipo** | `INGRESO` o `EGRESO`. "Gasto" y "egreso" son lo mismo |
| **Monto** | Línea anotada en un concepto: fecha (dd/MM/yyyy), importe y detalle opcional. Puede haber varias el mismo día |
| **Celda** | Cruce de concepto y mes en la hoja: suma de los montos de ese mes. Vacía = 0 |
| **Saldo inicial** | Dinero disponible antes del primer mes. Por defecto 0; puede ser negativo |
| **Balance del mes** | Total ingresos − total egresos del mes |
| **Acumulado** | Saldo inicial + suma de balances hasta ese mes |
| **Balance general** | Total ingresos − total egresos de todas las planillas de una moneda. No incluye saldos iniciales |

## Forma de la hoja

| Concepto | Ene | Feb | Mar | Total |
|---|---:|---:|---:|---:|
| **INGRESOS** | | | | |
| Sueldo | 3000.00 | 3000.00 | 3000.00 | 9000.00 |
| Extra | | 500.00 | | 500.00 |
| **Total ingresos** | 3000.00 | 3500.00 | 3000.00 | 9500.00 |
| **EGRESOS** | | | | |
| Alquiler | 1200.00 | 1200.00 | 1200.00 | 3600.00 |
| Comida | 800.00 | 750.00 | 2100.00 | 3650.00 |
| **Total egresos** | 2000.00 | 1950.00 | 3300.00 | 7250.00 |
| **Balance del mes** | 1000.00 | 1550.00 | −300.00 | 2250.00 |
| **Acumulado** (saldo inicial 0) | 1000.00 | 2550.00 | 2250.00 | 2250.00 |

## Requisitos

| ID | Requisito | Slice |
|---|---|---|
| R1 | Login con usuario y contraseña; cerrar sesión | S1 |
| R2 | Se genera un usuario inicial listo para usar | S1 |
| R3 | Cada usuario ve y modifica solo sus planillas | S1, S2 |
| R4 | Múltiples planillas por usuario | S2 |
| R5 | Anotar ingresos por concepto y fecha, en varios meses y en una hoja única | S3 |
| R6 | Anotar egresos igual que ingresos | S4 |
| R7 | Balance por mes, acumulado y total | S4 |
| R8 | Editar una planilla ya guardada | S3, S4 |
| R9 | Imprimir una planilla | S5 |
| R10 | Diseño atractivo, profesional y fácil de usar | Todos, cierre en S6 |
| R11 | Corre en Docker local | S0 |
| R12 | Corre en el VPS con HTTPS, en su propio PostgreSQL | S7 |
| R13 | Fucsia como color principal y paleta derivada de él | S8 |
| R14 | Resumen general en Inicio: ingresos, egresos y balance de todas las planillas, por año y periodo | S9 |

## Decisiones

A1–A3 confirmadas por el usuario el 2026-12-30; A4–A7 son supuestos.

| ID | Supuesto |
|---|---|
| A1 | Un concepto puede tener **uno o más importes el mismo día**, cada uno en su línea. La suma se hace en el consolidado: la hoja, por concepto y mes |
| A2 | Sin comparación presupuestado vs. real |
| A3 | Una moneda por planilla; por defecto `PEN`, mostrada como `S/.` |
| A4 | Sin registro público: los usuarios se crean por comando |
| A5 | Interfaz solo en español |
| A6 | PDF mediante "Guardar como PDF" del navegador |
| A7 | Cada línea admite un detalle opcional ("Mercado", "Farmacia") para distinguir las del mismo día |

## Fuera de alcance

Conexión bancaria, conversión de moneda, planillas compartidas, app móvil nativa, uso sin conexión, recuperación de contraseña por correo, exportación a Excel.
