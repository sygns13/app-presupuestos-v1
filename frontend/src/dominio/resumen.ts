import type { components } from '../api/schema'
import { desdeApi, MONEDAS, type Moneda } from './importe'
import { describirPeriodo, mesesDelPeriodo, partesMes, type Mes } from './periodo'

type Planilla = components['schemas']['PlanillaResumen']

/** En céntimos. */
export type Cifras = { ingresos: number; egresos: number }
/** Lo que una planilla tiene en un año. */
export type PeriodoAnio = Cifras & {
  id: string
  nombre: string
  anio: number
  desde: Mes
  /** "nov – dic 2026": solo los meses de ese año. */
  meses: string
}
export type Anio = Cifras & { anio: number; periodos: PeriodoAnio[] }
export type ResumenMoneda = Cifras & {
  moneda: Moneda
  /** El más reciente primero. */
  anios: Anio[]
  conSaldoInicial: boolean
  /** Dos planillas cubren un mismo mes: podría ser una copia, y se suman las dos. */
  mesesEnComun: boolean
}

/** Totales de todas las planillas. Cada moneda va aparte: no se suman entre sí. */
export function resumir(planillas: Planilla[]): ResumenMoneda[] {
  return (Object.keys(MONEDAS) as Moneda[]).flatMap((moneda) => {
    const suyas = planillas.filter((p) => p.moneda === moneda)
    if (!suyas.length) return []
    const periodos = suyas.flatMap(porAnio)
    const anios = [...new Set(periodos.map((p) => p.anio))]
      .sort((a, b) => b - a)
      .map((anio) => {
        const delAnio = periodos.filter((p) => p.anio === anio).sort(recienteAntes)
        return { anio, periodos: delAnio, ...sumar(delAnio) }
      })
    const meses = suyas.flatMap((p) => mesesDelPeriodo(p.mes_inicio, p.num_meses))
    return {
      moneda,
      anios,
      ...sumar(anios),
      conSaldoInicial: suyas.some((p) => desdeApi(p.saldo_inicial) !== 0),
      mesesEnComun: new Set(meses).size < meses.length,
    }
  })
}

function porAnio(p: Planilla): PeriodoAnio[] {
  const meses = mesesDelPeriodo(p.mes_inicio, p.num_meses)
  return [...new Set(meses.map((m) => partesMes(m).anio))].map((anio) => {
    const suyos = meses.filter((m) => partesMes(m).anio === anio)
    const total = p.por_anio.find((t) => t.anio === anio)
    return {
      id: p.id,
      nombre: p.nombre,
      anio,
      desde: suyos[0]!,
      meses: describirPeriodo(suyos[0]!, suyos.length),
      ingresos: total ? desdeApi(total.total_ingresos) : 0,
      egresos: total ? desdeApi(total.total_egresos) : 0,
    }
  })
}

const recienteAntes = (a: PeriodoAnio, b: PeriodoAnio) =>
  b.desde.localeCompare(a.desde) || a.nombre.localeCompare(b.nombre, 'es')

const sumar = (partes: Cifras[]): Cifras => ({
  ingresos: partes.reduce((s, p) => s + p.ingresos, 0),
  egresos: partes.reduce((s, p) => s + p.egresos, 0),
})
