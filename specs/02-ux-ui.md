# 02 — UX/UI

## Principios

1. **La hoja manda.** Se escribe directo en la celda, como en una hoja de cálculo; el detalle por líneas se abre solo cuando hace falta.
2. **El balance siempre a la vista**, actualizado al escribir.
3. **Guardado automático y visible.** El usuario siempre sabe si está guardado.
4. **Errores reversibles.** Deshacer antes que pedir confirmación, salvo eliminar una planilla.
5. **Lenguaje cotidiano.** "Te queda S/. 1,550.00", no "superávit".

## Pantallas

| Ruta | Pantalla | Contenido |
|---|---|---|
| `/login` | Acceso | Usuario, contraseña con mostrar/ocultar, botón Entrar |
| `/` | Inicio | Resumen general y Mis planillas. Tarjetas: nombre, periodo, saldo inicial si lo hay, ingresos, egresos, te queda / te falta. Botón Nueva planilla. Menú: renombrar, duplicar, imprimir, eliminar |
| `/planillas/:id` | Hoja | Cabecera, resumen, tabla |
| `/planillas/:id/imprimir` | Vista de impresión | Hoja limpia y botón Imprimir |

### Hoja

```
← Inicio   Presupuesto 2027 ✎               ✓ Guardado    [Imprimir]
┌ Ingresos ──────┐ ┌ Egresos ───────┐ ┌ Te queda ──────┐
│ S/. 9,500.00   │ │ S/. 7,250.00   │ │ S/. 2,250.00   │
└────────────────┘ └────────────────┘ └────────────────┘
Concepto          Ene        Feb        Mar        Total
INGRESOS
  Sueldo       3,000.00   3,000.00   3,000.00   9,000.00  ⋮
  + Agregar ingreso
Total ingresos 3,000.00   3,500.00   3,000.00   9,500.00
EGRESOS
  Alquiler     1,200.00   1,200.00   1,200.00   3,600.00  ⋮
  + Agregar egreso
Total egresos  2,000.00   1,950.00   3,300.00   7,250.00
Balance        1,000.00   1,550.00    −300.00   2,250.00
Acumulado      1,000.00   2,550.00   2,250.00   2,250.00
```

Cabecera de meses, columna Concepto y filas de balance quedan fijas al desplazar.

### Inicio

Arriba, el resumen general: ingresos, egresos y balance de todas las planillas, y una tabla por año con sus periodos. Debajo, las tarjetas. Un bloque por moneda; con una sola, sin título. Reglas y ejemplo en [S9](slices/S9-resumen-general.md).

- Los años se pliegan; al entrar está abierto el actual o, si no lo hay, el más reciente.
- Si dos planillas comparten meses, se avisa que sus importes se suman.
- < 640 px: el nombre en una línea y los tres importes debajo, o uno por línea si son muy largos.

## Celda y detalle por fecha

La celda es el consolidado: suma todas las líneas del concepto en el mes. Cada línea tiene fecha, importe y detalle opcional.

| Celda | Al escribir en ella |
|---|---|
| Vacía | Crea una línea con fecha de hoy si hoy cae en ese mes; si no, día 1 |
| Con una línea | Cambia ese importe |
| Con varias líneas | No se escribe directo: abre el detalle |

Un clic en la celda siempre edita, salvo con varias líneas, que abre el detalle. Al enfocarla se ve su fecha ("05/01/2027"); "3 líneas" se ve siempre.

**Detalle** (Alt+↓, o clic en la fecha): una fila por línea, ordenadas por fecha y luego por orden de ingreso, con total del mes. Solo admite fechas de ese mes; la misma fecha puede repetirse.

```
Alimentación · enero 2027
Fecha        Detalle          Importe
05/01/2027   Mercado           120.00  ✕
05/01/2027   Panadería          15.50  ✕
12/01/2027   Mercado            98.00  ✕
+ Agregar línea          Total 233.50
```

Agregar línea repite la última fecha usada; Enter en el importe guarda y abre la siguiente.

## Interacción en la hoja

| Acción | Resultado |
|---|---|
| Tab / Shift+Tab | Celda siguiente / anterior |
| Enter / flechas arriba-abajo | Celda inferior / superior |
| Esc | Descarta el cambio de la celda |
| Alt+↓ | Abre el detalle de la celda |
| Enter en el último concepto | Crea una fila nueva y enfoca su nombre |
| Menú ⋮ → Copiar a los meses siguientes | Repite las líneas de la celda activa, reemplazando los meses siguientes; aviso con Deshacer. Si el día no existe (31), usa el último del mes; las líneas siguen separadas |
| Menú ⋮ → Eliminar | Quita la fila; aviso con Deshacer 8 s |

**Entrada de importes:** acepta `1200`, `1200.5`, `1200,50`, `1,200.50`, `1.200,50`. Con un solo separador seguido de exactamente 3 cifras (`1,200`, `1.200`) se lee como miles. Al salir se muestra con formato `1,200.50`. Texto inválido o negativo: la celda se marca, muestra el motivo y no se guarda.

## Estado de guardado

| Estado | Texto |
|---|---|
| Cambios pendientes | Guardando… |
| Correcto | Guardado |
| Sin red o error 5xx | Sin guardar. Reintentando… |
| Celda inválida o concepto sin nombre | Corrige lo marcado para guardarlo. Lo demás sí se guarda; el motivo se lee sobre la tabla |
| Rechazo del servidor (4xx) | Sin guardar. {motivo} |
| Conflicto 409 | Esta planilla cambió en otra pestaña. [Cargar la última versión] |

Autoguardado 800 ms después del último cambio. Al cerrar con cambios pendientes, el navegador avisa.

## Diseño visual

Aspecto: sereno, cálido, tipo cuaderno de cuentas moderno. Los números son protagonistas.

| Token | Claro | Uso |
|---|---|---|
| primario | `#C60090` | Botón principal, enlaces, foco, icono |
| primario-fuerte | `#97006D` | Principal y enlaces al pasar el ratón o pulsar |
| primario-suave | `#FEE7F3` | Fondo de la tarjeta de balance |
| secundario | `#58307F` | Botón secundario, línea de Acumulado, años del resumen |
| secundario-suave | `#F2EBFB` | Botón secundario al pasar el ratón, filas de año |
| fondo | `#FCF7F9` | Página |
| superficie | `#FFFFFF` | Tarjetas, tabla |
| texto | `#2A202B` | Principal |
| texto-suave | `#685C68` | Texto de apoyo |
| borde | `#E4DBE0` | Líneas |
| borde-campo | `#938893` | Contorno de campos (contraste ≥ 3:1), solo sobre `superficie` o `fondo` |
| ingreso | `#1E7A4C` | Ingresos, balance positivo |
| egreso | `#B4472E` | Egresos, balance negativo |
| egreso-claro | `#F2CFC2` | Relleno de las barras de egresos, con contorno `egreso` |

- El fucsia nunca indica ganancia, pérdida ni error: eso es del verde y el terracota. Paleta y medidas en [S8](slices/S8-color.md).
- Tipografía: Figtree alojada localmente; números con `tabular-nums`, alineados a la derecha.
- Espaciado en múltiplos de 4 px; radio 10 px; sombras mínimas.
- Animaciones ≤ 150 ms; se respetan `prefers-reduced-motion`.
- Solo tema claro.

## Estados obligatorios por pantalla

Cargando (esqueleto), vacío (explica y ofrece la acción), error (qué pasó y qué hacer), con datos.

Un fallo inesperado muestra un aviso con Recargar; si falla solo el gráfico, la hoja sigue funcionando.

Vacío de Inicio: "Aún no tienes planillas. Crea la primera para empezar a anotar."

## Adaptación

- ≥ 1024 px: tabla completa.
- 640–1023 px: tabla con desplazamiento horizontal y concepto fijo.
- < 640 px: un mes a la vez con selector de mes; mismo dato y mismo guardado. Empieza en el mes actual si está en el periodo. Campos a 16 px, para que el teléfono no acerque la página al escribir.

## Gráfico

Plegado al entrar. En la hoja, dos paneles con los mismos meses: barras de ingresos y egresos, y debajo la línea de acumulado. Van separados porque el acumulado puede ser mucho mayor y aplastaría las barras.

- Sin depender del color: ingreso, barra llena; egreso, barra clara con contorno. El verde y el terracota solos se confunden en gris y con daltonismo.
- En Inicio, solo las barras, por año y del más antiguo al más reciente.
- Los importes del mes o del año se ven al señalarlo, al tocarlo o con las flechas del teclado. En pantallas angostas van fijos encima, no flotando.
- Sin importes: explica que falta anotar.

## Accesibilidad

WCAG 2.2 AA: todo operable con teclado, foco visible, objetivos ≥ 24 px, contraste ≥ 4.5:1, etiqueta por celda ("Sueldo, enero 2027"). El signo acompaña siempre al color. Cambios de estado de guardado anunciados con `aria-live="polite"`.

Al cambiar de pantalla, el foco pasa al contenido y el título de la pestaña dice dónde se está.
