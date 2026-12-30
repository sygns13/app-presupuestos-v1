# S4 — Egresos y balance

**Objetivo:** completar la hoja con egresos y mostrar el balance del presupuesto.

**Cubre:** R6, R7, R8

## Alcance

- Sección EGRESOS con el mismo componente de S3.
- Cálculo de balance en backend y frontend, con `casos/balance.json`.
- Filas Balance del mes y Acumulado, fijas al pie.
- Tarjetas de resumen: Ingresos, Egresos, Te queda / Te falta.
- Totales reales en las tarjetas de Mis planillas.
- Cambiar el periodo de una planilla existente.

## Cálculo

```
ingresos[m]   = Σ de todas las líneas de ingreso con fecha en el mes m  (egresos[m] igual)
balance[m]    = ingresos[m] − egresos[m]
acumulado[0]  = saldo_inicial + balance[0]
acumulado[m]  = acumulado[m−1] + balance[m]
total balance = Σ balance[m]
te queda      = acumulado[último mes]
```

El saldo inicial entra en Acumulado y en "Te queda", no en Balance. Con saldo inicial ≠ 0 se muestra debajo de la tarjeta: "Incluye saldo inicial de S/. X".

## Cambiar el periodo

- Nueva ruta `PUT /planillas/{id}/periodo` con `version`, `mes_inicio`, `num_meses`. Respuestas 200, 404, 409, 422.
- Los importes conservan su fecha.
- Si quedan importes fuera del nuevo periodo → 422 `MONTOS_FUERA_DE_PERIODO` con los meses afectados. La UI los muestra y pide confirmar; entonces reenvía con `eliminar_fuera: true`.
- Espera a que no haya guardados pendientes.
- Se añade a la matriz de aislamiento.

## Criterios de aceptación

| ID | Criterio | Test |
|---|---|---|
| S4-CA1 | Todos los casos de `balance.json` dan lo mismo en Python y TypeScript | Unidad back + front |
| S4-CA2 | El ejemplo de 00-producto cargado en la UI muestra exactamente esos totales | E2E |
| S4-CA3 | Editar un egreso actualiza balance, acumulado y resumen sin recargar | E2E |
| S4-CA4 | Balance negativo se ve con signo y color, y la tarjeta dice "Te falta" | Unidad front |
| S4-CA5 | La lista muestra los mismos totales que la hoja | E2E |
| S4-CA6 | Ampliar el periodo conserva los importes | Integración |
| S4-CA7 | Recortar con importes fuera avisa; cancelar no cambia nada y confirmar elimina solo esos | Integración + E2E |
| S4-CA8 | Hoja de 200 conceptos y 5000 montos: escribir en una celda actualiza la pantalla en < 100 ms | E2E, medición |

## Demo

Cargar un presupuesto real de 3 meses y contrastar el balance con una calculadora.
