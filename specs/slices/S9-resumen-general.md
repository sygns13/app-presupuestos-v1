# S9 — Resumen general en Inicio

**Objetivo:** al entrar, ver cuánto se ganó, se gastó y quedó en total, sumando todas las planillas, con detalle por año y por periodo.

**Cubre:** R14

**Depende de:** S8

Decisiones confirmadas por el usuario el 2026-12-31: tono del fucsia, saldo inicial fuera del balance general, sumar y avisar si hay meses en común, y gráfico por año.

## Alcance

- `/` pasa a llamarse **Inicio**: primero Resumen general y debajo Mis planillas, con las tarjetas de siempre.
- Cifras generales: ingresos, egresos y balance.
- Tabla por año, con sus periodos dentro.
- Gráfico por año, plegado al entrar.
- Totales por año en la API.

**No incluye:** imprimir el resumen, filtros, conversión de moneda, excluir planillas del resumen.

## Pantalla

```
Inicio                                              [Nueva planilla]

Resumen general                                      [Ver gráfico]
┌ Ingresos ──────┐ ┌ Egresos ───────┐ ┌ Balance general ─────────┐
│ S/. 55,500.00  │ │ S/. 46,800.00  │ │ S/. 8,700.00             │
└────────────────┘ └────────────────┘ │ Ingresos menos egresos   │
                                      └──────────────────────────┘
Periodo                             Ingresos     Egresos    Balance
▾ 2027                             48,500.00   40,600.00   7,900.00
    Presupuesto 2027  mar – dic    42,000.00   33,500.00   8,500.00
    Fin de año        ene – feb     6,500.00    7,100.00    −600.00
▸ 2026                              7,000.00    6,200.00     800.00
Total general                      55,500.00   46,800.00   8,700.00

Mis planillas
[tarjetas]
```

En este ejemplo, "Fin de año" va de noviembre 2026 a febrero 2027: aparece en los dos años, con lo que corresponde a cada uno.

- El nombre del periodo abre su planilla.
- Años y periodos: el más reciente primero.
- Los años se pliegan. Al entrar está abierto el actual; si no hay planillas de este año, el más reciente. No se recuerda entre visitas.
- < 640 px: nombre en una línea y los tres importes debajo; si no caben, bajan de línea. Cada importe conserva su encabezado para lectores de pantalla.
- Las tarjetas pasan a ser encabezados de nivel 3, bajo "Mis planillas".
- "← Mis planillas" y "Ir a Mis planillas" pasan a "← Inicio" e "Ir a Inicio".

## Gráfico por año

Barras de ingresos y egresos, con los mismos años que la tabla, del más antiguo al más reciente. Uno por moneda.

- Reutiliza el de la hoja: mismas barras (ingreso llena, egreso clara con contorno), misma lectura con ratón, dedo y flechas, misma descarga solo al desplegarlo.
- Al señalar un año se ven ingresos, egresos y balance.
- Si no caben todos los años escritos, se salta algunos; las barras siguen todas.
- Sin importes: explica que falta anotar.

## Cálculo

```
año de un importe   = el de su fecha, no el de la planilla
periodo en un año   = Σ de sus importes con fecha en ese año
año                 = Σ de sus periodos
total general       = Σ de los años
balance             = ingresos − egresos, en todos los niveles
```

| Caso | Regla |
|---|---|
| Saldo inicial | **No se suma.** Suele ser lo que quedó del periodo anterior: se contaría dos veces. Si alguna planilla lo tiene, la nota dice "Ingresos menos egresos, sin saldos iniciales" |
| Varias monedas | Un bloque completo por moneda (soles, dólares, euros), cada uno con su título. Nunca se suman entre sí. Con una sola, sin título |
| Planillas con meses en común, incluidas las copias | Se suman todas. Si hay dos o más de la misma moneda, se avisa: "Hay planillas con meses en común: sus importes se suman." |
| Planilla sin importes | Aparece con 0.00 en cada año que cubre |
| Sin planillas | No hay resumen; solo la invitación a crear la primera |

El balance de un periodo puede no coincidir con el "Te queda" de su tarjeta: la tarjeta incluye el saldo inicial.

## API

`GET /planillas` añade a cada planilla su desglose. No hay ruta nueva ni migración.

```json
{
  "nombre": "Fin de año", "mes_inicio": "2026-11", "num_meses": 4,
  "total_ingresos": "13500.00", "total_egresos": "13300.00",
  "por_anio": [
    { "anio": 2026, "total_ingresos": "7000.00", "total_egresos": "6200.00" },
    { "anio": 2027, "total_ingresos": "6500.00", "total_egresos": "7100.00" }
  ]
}
```

- Solo incluye años con importes, en orden ascendente.
- Todo sale de una sola consulta agrupada por planilla y año; los totales de la planilla se obtienen sumando sus años. Así tarjetas y resumen no pueden discrepar.
- El frontend agrupa por moneda y año en una función pura, `dominio/resumen.ts`, en céntimos.

**Por qué en la lista y no en otra ruta:** Inicio ya la pide y ya se refresca con cada cambio.

**Rendimiento:** en PostgreSQL 16.15, un usuario con 20 planillas y 100 000 importes, dentro de una tabla de 500 000: 40 ms, frente a 25 ms de la consulta actual. No necesita índices nuevos.

## Criterios de aceptación

| ID | Criterio | Test |
|---|---|---|
| S9-CA1 | `por_anio` usa la fecha de cada importe y suma lo mismo que los totales, en todos los casos de `balance.json` | Integración |
| S9-CA2 | Total general = suma de años = suma de periodos, sin perder céntimos | Unidad front |
| S9-CA3 | Una planilla que cruza el año aparece en ambos, con sus meses e importes de cada uno | Unidad front + E2E |
| S9-CA4 | Con dos monedas hay dos bloques y ningún total mezclado | Unidad front |
| S9-CA5 | El saldo inicial no altera el resumen, y la nota aparece solo si alguna planilla lo tiene | Unidad front |
| S9-CA6 | El aviso de meses en común aparece solo si dos planillas de la misma moneda comparten alguno | Unidad front |
| S9-CA7 | Tras anotar, crear, duplicar, cambiar el periodo o eliminar, el resumen está al día sin recargar | E2E |
| S9-CA8 | Los años se abren y cierran con teclado, y se anuncia su estado; abre el indicado | Unidad front + E2E |
| S9-CA9 | Un usuario no ve en su resumen nada de otro | Integración |
| S9-CA10 | Sin planillas no hay resumen; con planillas vacías, 0.00 | Unidad front |
| S9-CA11 | A 375 px, con importes máximos, la página no se desplaza en horizontal | E2E móvil |
| S9-CA12 | La lista con 20 planillas y 100 000 importes responde en < 500 ms | Integración, medición |
| S9-CA13 | axe sin fallos en Inicio con años y gráfico abiertos y cerrados | E2E |
| S9-CA14 | El gráfico coincide con la tabla, se lee con teclado y se descarga solo al desplegarlo | Unidad front + E2E |

`balance.json` añade `por_anio` a lo esperado de cada caso; ya incluye uno que cruza el año.

## Al cerrar

- [00-producto](../00-producto.md): glosario con **Balance general** (ingresos − egresos de todas las planillas de una moneda, sin saldos iniciales).
- [01-arquitectura](../01-arquitectura.md): `por_anio` en `GET /planillas`.
- [02-ux-ui](../02-ux-ui.md): pantalla Inicio y su gráfico.
- Tests anteriores que buscan el título o el enlace "Mis planillas" y las tarjetas en nivel 2.

## Demo

Con planillas de dos años, una de ellas de noviembre a febrero, contrastar el resumen con una calculadora.
