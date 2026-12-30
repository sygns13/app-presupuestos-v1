# S3 — Hoja: ingresos

**Objetivo:** anotar ingresos por concepto y fecha en la hoja, con autoguardado.

**Cubre:** R5, R8

Es el slice con más riesgo de UX: resuelve la edición de celdas y el guardado una vez, y S4 lo reutiliza.

## Alcance

- Componente de tabla editable, parametrizado por `tipo`.
- Detalle por líneas de cada celda ([02-ux-ui](../02-ux-ui.md#celda-y-detalle-por-fecha)).
- Agregar, renombrar, reordenar (subir/bajar) y eliminar conceptos.
- Lectura y formato de importes; teclado y menú de fila según [02-ux-ui](../02-ux-ui.md#interacción-en-la-hoja).
- Totales por fila y por mes, calculados al escribir.
- Autoguardado y estados de guardado.
- Editar nombre y saldo inicial desde la hoja.

**No incluye:** egresos editables, balance, cambio de periodo.

## Contrato del PUT

```json
{
  "version": 3,
  "nombre": "Presupuesto 2027",
  "saldo_inicial": "0.00",
  "conceptos": [
    {
      "id": "6f0c…",
      "tipo": "INGRESO",
      "nombre": "Sueldo",
      "montos": [
        { "id": "a41e…", "fecha": "2027-01-15", "importe": "1500.00", "detalle": "Quincena" },
        { "id": "c07b…", "fecha": "2027-01-15", "importe": "200.00", "detalle": null }
      ]
    }
  ]
}
```

- El orden del arreglo define `orden` dentro de cada tipo.
- Lo que no viene se elimina. El cliente envía siempre **todos** los conceptos, egresos incluidos.
- `montos` es una lista: la misma fecha puede repetirse. Fechas en ISO; la UI las muestra dd/MM/yyyy. El orden de la lista define `orden`.
- `id` de monto repetido en el envío o perteneciente a otra planilla → 422. Importe 0 o negativo → 422; la UI quita la línea si se vacía su importe.
- Fecha inexistente o fuera del periodo → 422. Más de 200 conceptos o 5000 montos → 422.
- Un `id` de concepto que pertenece a otra planilla → 422, sin revelar a cuál.
- `mes_inicio`, `num_meses` y `moneda` no se cambian por aquí.
- Respuesta: planilla guardada con su nueva `version`.

## Reglas de guardado en el cliente

- Un solo PUT en vuelo. Los cambios hechos mientras tanto se envían después, con la versión recibida.
- La respuesta no pisa lo que el usuario escribió después de enviarla.
- Error de red o 5xx: reintentos a 1, 2, 4… hasta 30 s. 4xx no se reintenta.
- Si un PUT se guardó pero la respuesta se perdió, el reintento dará 409. El cliente lee la planilla: si el contenido coincide con lo enviado, sigue sin avisar; si no, muestra el conflicto.
- Al salir de la hoja se guarda lo pendiente sin esperar los 800 ms. Si falla, sigue reintentando mientras la app esté abierta, y al volver se ve lo no guardado.
- Al volver a la pestaña, si no hay cambios propios, se toma la última versión del servidor.
- Fila nueva sin nombre: no se envía mientras no tenga importes. Con importes y sin nombre, se marca como inválida.

## Criterios de aceptación

| ID | Criterio | Test |
|---|---|---|
| S3-CA1 | Escribir importes en 3 meses, esperar "Guardado", recargar → siguen ahí | E2E |
| S3-CA2 | Todos los formatos de importe de 02-ux-ui se interpretan bien; `abc` y `-5` se rechazan con motivo | Unidad front |
| S3-CA3 | Tab, Enter, flechas y Esc funcionan según la tabla | E2E |
| S3-CA4 | Totales por fila y mes se actualizan al escribir, antes de guardar | Unidad front |
| S3-CA5 | Copiar a los meses siguientes rellena hasta el último mes | E2E |
| S3-CA6 | Eliminar y Deshacer restaura nombre, importes y posición | E2E |
| S3-CA7 | Dos pestañas: la segunda en guardar recibe el conflicto y no sobrescribe | Integración + E2E |
| S3-CA8 | Escribir mientras hay un guardado en curso no pierde cambios | Unidad front |
| S3-CA9 | Sin red: avisa y, al volver, guarda solo | E2E |
| S3-CA10 | Respuesta perdida tras guardar no muestra un conflicto falso | Unidad front |
| S3-CA11 | PUT inválido no cambia nada en la BD | Integración |
| S3-CA12 | Editar ingresos conserva los egresos existentes | Integración |
| S3-CA13 | Dos líneas el mismo día y una otro día: el detalle muestra las 3 por separado y la celda, la suma; igual tras recargar | E2E |
| S3-CA14 | Fecha de otro mes o inexistente (31/02) se rechaza con motivo | Unidad front + integración |
| S3-CA15 | Copiar el día 31 usa el último día de cada mes; dos líneas que coinciden quedan separadas | Unidad front |
| S3-CA17 | Editar o quitar una línea no altera las otras del mismo día | Unidad front + integración |
| S3-CA16 | Las fechas no cambian de día con el navegador en otra zona horaria | E2E |

## Demo

Anotar ingresos de 6 meses solo con teclado, recargar, cortar la red y recuperarla.
