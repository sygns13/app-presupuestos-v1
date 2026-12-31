import type { Balance } from './balance'
import { mesCorto, mesLargo, type Mes } from './periodo'
import type { Anio } from './resumen'

/** Un mes o un año del gráfico. En céntimos. */
export type Columna = {
  titulo: string
  corto: string
  /** Si `corto` no cabe. Sin ella, se escriben solo algunas. */
  inicial?: string
  ingresos: number
  egresos: number
  acumulado?: number
}

export const columnasPorMes = (b: Balance, meses: Mes[]): Columna[] =>
  meses.map((m, i) => ({
    titulo: mesLargo(m),
    corto: mesCorto(m),
    inicial: mesCorto(m).charAt(0),
    ingresos: b.ingresos[i]!,
    egresos: b.egresos[i]!,
    acumulado: b.acumulado[i]!,
  }))

/** Del más antiguo al más reciente. */
export const columnasPorAnio = (anios: Anio[]): Columna[] =>
  anios
    .map(({ anio, ingresos, egresos }) => ({
      titulo: String(anio),
      corto: String(anio),
      ingresos,
      egresos,
    }))
    .reverse()

/** Marcas redondas para un eje que cubre [min, max] e incluye el 0. En céntimos. */
export function marcasEje(min: number, max: number, tramos = 4): number[] {
  const [desde, hasta] = [Math.min(0, min), Math.max(0, max)]
  if (desde === hasta) return [0]
  const ideal = Math.max(1, (hasta - desde) / tramos)
  const base = 10 ** Math.floor(Math.log10(ideal))
  const paso = [1, 2, 5, 10].map((n) => n * base).find((p) => p >= ideal)!
  const primera = Math.floor(desde / paso)
  const ultima = Math.ceil(hasta / paso)
  return Array.from({ length: ultima - primera + 1 }, (_, i) => (primera + i) * paso)
}

const numero = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

/** Texto corto de una marca; todas las de un eje usan la misma unidad, según la mayor. */
export function formatearMarca(centimos: number, marcas: number[]) {
  const mayor = Math.max(...marcas.map(Math.abs)) / 100
  const [divisor, unidad] = mayor >= 1e6 ? [1e6, ' M'] : mayor >= 1e4 ? [1e3, ' mil'] : [1, '']
  if (centimos === 0) return '0'
  const signo = centimos < 0 ? '−' : ''
  return signo + numero.format(Math.abs(centimos) / 100 / divisor) + unidad
}
