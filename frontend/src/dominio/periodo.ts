export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const

/** Un mes es siempre texto "AAAA-MM": sin `Date`, no hay saltos por zona horaria. */
export type Mes = string

export const crearMes = (anio: number, mes: number): Mes =>
  `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}`

export function partesMes(mes: Mes) {
  const [anio = 0, numero = 1] = mes.split('-').map(Number)
  return { anio, numero }
}

export function mesesDelPeriodo(inicio: Mes, cantidad: number): Mes[] {
  const { anio, numero } = partesMes(inicio)
  return Array.from({ length: cantidad }, (_, i) => {
    const total = anio * 12 + numero - 1 + i
    return crearMes(Math.floor(total / 12), (total % 12) + 1)
  })
}

export const mesCorto = (mes: Mes) => MESES[partesMes(mes).numero - 1]!.slice(0, 3)

/** "enero 2027" */
export const mesLargo = (mes: Mes) =>
  `${MESES[partesMes(mes).numero - 1]} ${partesMes(mes).anio}`

/** "nov 2026 – feb 2027" · "ene – dic 2027" · "ene 2027" */
export function describirPeriodo(inicio: Mes, cantidad: number) {
  const fin = mesesDelPeriodo(inicio, cantidad).at(-1) ?? inicio
  const [a, b] = [partesMes(inicio).anio, partesMes(fin).anio]
  if (cantidad === 1) return `${mesCorto(inicio)} ${a}`
  return `${mesCorto(inicio)}${a === b ? '' : ` ${a}`} – ${mesCorto(fin)} ${b}`
}

export function mesActual(hoy = new Date()): Mes {
  return crearMes(hoy.getFullYear(), hoy.getMonth() + 1)
}
