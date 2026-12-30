# S6 — Pulido

**Objetivo:** dejar la app lista para uso diario: móvil, gráfico, accesibilidad y seguridad revisadas.

**Cubre:** R10

## Alcance

- Vista móvil de un mes a la vez (< 640 px).
- Gráfico plegable en la hoja: barras de ingresos y egresos por mes y, debajo, línea de acumulado. Los mismos datos ya están en la tabla.
- Revisión de los cuatro estados en todas las pantallas; página 404 y error inesperado con opción de recargar.
- Accesibilidad completa y recorrido solo con teclado.
- Revisión de seguridad: cabeceras, dependencias, permisos.
- Rendimiento de carga.

**No incluye:** funciones nuevas de datos.

## Criterios de aceptación

| ID | Criterio | Test |
|---|---|---|
| S6-CA1 | A 375 px se crea una planilla, se anotan importes en 2 meses y se ve el balance, sin desplazamiento horizontal de página | E2E móvil |
| S6-CA2 | axe sin fallos en todas las pantallas y diálogos | E2E |
| S6-CA3 | Flujo completo login → crear → anotar → imprimir solo con teclado | E2E |
| S6-CA4 | El gráfico coincide con la tabla y se entiende sin color | Unidad front + revisión visual |
| S6-CA5 | El gráfico se descarga solo al desplegarlo | E2E |
| S6-CA6 | JS inicial ≤ 200 KB comprimido, sin contar el gráfico | Puerta de calidad, paso 1 |
| S6-CA7 | Cabeceras de seguridad presentes; la CSP no bloquea nada propio | E2E |
| S6-CA8 | `npm audit` y `uv audit` sin vulnerabilidades altas o críticas en producción | Puerta de calidad, paso 2 |
| S6-CA9 | Un nombre como `<script>` se muestra como texto en todas las pantallas y en la impresión | E2E |

## Demo

Usar la app desde el teléfono en la red local y completar un mes real.

Para esa prueba, `web` se publica temporalmente en la red local y el origen permitido se ajusta a esa dirección con `compose.red.yaml` ([README](../../README.md#probar-desde-el-teléfono)). Sin HTTPS: solo en una red de confianza y mientras dura la prueba.
