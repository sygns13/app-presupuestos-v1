# S8 — Color fucsia

**Objetivo:** que la app tenga el fucsia como color principal, con el resto de la paleta derivada de él.

**Cubre:** R13

## Alcance

- Paleta nueva en `estilos.css`, único lugar donde se definen colores.
- Botones, enlaces, foco, icono, `theme-color` y línea de Acumulado del gráfico.
- Tarjeta de balance destacada en la hoja.

**No incluye:** tema oscuro, elegir color por usuario, cambios de tipografía o de distribución.

## Paleta

El principal es fucsia (tono 345° en OKLCH). El secundario es su vecino hacia el violeta, más oscuro. Los neutros llevan una pizca del mismo tono, en lugar del crema actual.

| Token | Antes | Ahora | Uso |
|---|---|---|---|
| primario | `#1F5F5B` | `#C60090` | Botón principal, enlaces, foco, icono |
| primario-fuerte | — | `#97006D` | Principal y enlaces al pasar el ratón o pulsar |
| primario-suave | — | `#FEE7F3` | Fondo de la tarjeta de balance |
| secundario | — | `#58307F` | Botón secundario (texto y contorno), línea de Acumulado, años del resumen (S9) |
| secundario-suave | — | `#F2EBFB` | Botón secundario al pasar el ratón, filas de año (S9) |
| fondo | `#FAF8F4` | `#FCF7F9` | Página |
| superficie | `#FFFFFF` | igual | Tarjetas, tabla |
| texto | `#1F2A2E` | `#2A202B` | Principal |
| texto-suave | `#5B676B` | `#685C68` | Secundario |
| borde | `#E3DFD6` | `#E4DBE0` | Líneas |
| borde-campo | `#8A9296` | `#938893` | Contorno de campos, solo sobre `superficie` o `fondo` |
| ingreso | `#1E7A4C` | igual | Ingresos, balance positivo |
| egreso | `#B4472E` | igual | Egresos, balance negativo, eliminar, errores |
| egreso-claro | `#F2CFC2` | igual | Barras de egresos |

**Ingreso y egreso no cambian:** verde y terracota significan algo. El fucsia nunca indica ganancia, pérdida ni error.

### Medido el 2026-12-30

| Comprobación | Resultado | Mínimo |
|---|---|---|
| Textos de color sobre los cuatro fondos (peor caso: ingreso sobre `primario-suave`) | 4.55:1 | 4.5:1 |
| Blanco sobre `primario` | 5.52:1 | 4.5:1 |
| `borde-campo` sobre `fondo` | 3.20:1 | 3:1 |
| Diferencia fucsia–egreso: visión normal / protanopia / deuteranopia (ΔE OKLab ×100) | 17.8 / 17.6 / 13.4 | 15 / 8 / 8 |

Si cambia el tono, se repiten estas medidas. Un fucsia más rosado (`#CC0079`) se acerca al terracota de egresos: 14.7, bajo el mínimo de 15.

## Cambios por elemento

| Elemento | Cambio |
|---|---|
| Botón principal | Al pasar el ratón usa `primario-fuerte`, no transparencia |
| Botón secundario, también los de la cabecera de la hoja | Texto y contorno `secundario` |
| Botón de eliminar | Igual: terracota, y su texto dice qué elimina |
| Enlaces | `primario`; al pasar el ratón, `primario-fuerte` y subrayado |
| Tarjeta Te queda / Te falta en la hoja | Fondo `primario-suave` y contorno `primario`; el importe conserva verde o terracota |
| Gráfico | Acumulado en `secundario`; barras igual |
| `icono.svg` y `theme-color` | `primario` y `fondo` nuevos |
| Impresión | Sin fondos ni fucsia |

## Criterios de aceptación

| ID | Criterio | Test |
|---|---|---|
| S8-CA1 | Cada par de texto y fondo en uso llega a 4.5:1, y los contornos de campos a 3:1, leyendo los valores de `estilos.css` | Unidad front |
| S8-CA2 | No hay colores escritos fuera de `estilos.css`, salvo el icono y `theme-color`, que coinciden con sus tokens | Unidad front |
| S8-CA3 | axe sin fallos en todas las pantallas y diálogos | E2E |
| S8-CA4 | Botón principal, secundario y eliminar se distinguen sin color, por relleno, contorno o texto | Revisión visual en gris |
| S8-CA5 | El PDF conserva páginas y contenido, sin fondos de color | E2E |

## Al cerrar

Actualizar la tabla de Diseño visual de [02-ux-ui](../02-ux-ui.md#diseño-visual).

## Demo

Recorrer acceso, inicio, hoja con gráfico, diálogos e impresión en PC y teléfono.
