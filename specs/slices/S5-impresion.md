# S5 — Impresión

**Objetivo:** imprimir una planilla, o guardarla como PDF, con buen aspecto en A4.

**Cubre:** R9

## Alcance

- Ruta `/planillas/:id/imprimir`: vista previa y botón Imprimir (`window.print()`).
- Acceso desde la hoja y desde el menú de cada tarjeta.
- Estilos `@media print` y `@page`.

**No incluye:** PDF generado en servidor, Excel.

## Formato

- A4: vertical hasta 4 meses; horizontal desde 5. Márgenes de 12 mm.
- Encabezado: nombre, periodo, moneda, saldo inicial, usuario y fecha de impresión.
- Cuerpo: ingresos, egresos, balance y acumulado. Filas de concepto sin ningún importe: omitidas, con casilla "Incluir filas vacías".
- Los nombres de mes se repiten en cada hoja; una fila nunca se corta entre dos.
- Casilla "Incluir detalle por fecha", desactivada al inicio: añade tras la hoja una lista con una fila por línea: fecha, concepto, detalle, tipo e importe, ordenada por fecha.
- Balance y acumulado no se separan entre hojas.
- Legible en blanco y negro: los negativos llevan signo.
- Letra de 10 a 8 pt: la mayor con la que cabe todo. Si a 8 pt no caben los meses (importes de millones en 12 meses), se reparten en varias tablas, una por hoja; el total va en la última. Nunca se encoge más ni se corta.
- Los importes van sin símbolo de moneda; la moneda está en el encabezado.

## Reglas

- Imprime lo guardado, leído de nuevo al abrir la vista. Desde la hoja, espera al guardado pendiente; si falla, avisa y no abre la vista.
- Título del documento "{nombre} - {periodo}", que el navegador usa como nombre del PDF.

## Criterios de aceptación

| ID | Criterio | Test |
|---|---|---|
| S5-CA1 | Los totales del PDF coinciden con la hoja | E2E: PDF de Chromium y lectura de su texto |
| S5-CA2 | 12 meses y 20 conceptos caben a lo ancho en A4 horizontal, sin columnas cortadas | E2E + revisión visual |
| S5-CA3 | 60 conceptos: varias hojas, con los meses repetidos en cada una | E2E |
| S5-CA4 | No se imprimen menús ni botones | E2E |
| S5-CA5 | Imprimir justo después de editar incluye el último cambio | E2E |
| S5-CA6 | Planilla ajena → "No encontrada" | E2E |
| S5-CA7 | Importe máximo en 12 columnas no se superpone ni se corta | Unidad front + E2E + revisión visual |
| S5-CA8 | Con el detalle activado, la suma de la lista coincide con los totales | E2E |

## Demo

Guardar como PDF una planilla de 3 meses y otra de 12, y revisar ambas.
