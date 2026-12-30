import { crearMes, mesLargo, partesMes, type Mes } from './periodo'

/** Una fecha es siempre texto "AAAA-MM-DD": sin `Date`, no cambia de día por zona horaria. */
export type Fecha = string

const dos = (n: number) => String(n).padStart(2, '0')

export const mesDe = (fecha: Fecha): Mes => fecha.slice(0, 7)
const diaDe = (fecha: Fecha) => Number(fecha.slice(8))

export function diasDelMes(mes: Mes) {
  const { anio, numero } = partesMes(mes)
  return new Date(Date.UTC(anio, numero, 0)).getUTCDate()
}

/** El mismo día en otro mes, o el último si no existe (31 → 30, 29 o 28). */
export const llevarAMes = (fecha: Fecha, mes: Mes): Fecha =>
  `${mes}-${dos(Math.min(diaDe(fecha), diasDelMes(mes)))}`

/** Fecha del calendario del usuario. */
export function fechaDeHoy(ahora = new Date()): Fecha {
  return `${crearMes(ahora.getFullYear(), ahora.getMonth() + 1)}-${dos(ahora.getDate())}`
}

/** Hoy si cae en el mes; si no, el día 1. */
export const fechaPorDefecto = (mes: Mes, hoy = fechaDeHoy()): Fecha =>
  mesDe(hoy) === mes ? hoy : `${mes}-01`

/** "2027-01-05" → "05/01/2027" */
export const formatearFecha = (fecha: Fecha) => fecha.split('-').reverse().join('/')

export type LecturaFecha = { ok: true; fecha: Fecha } | { ok: false; motivo: string }

/** Lee "05/01/2027", "5-1-27", "5/1" o solo el día "5", dentro del mes indicado. */
export function leerFecha(texto: string, mes: Mes): LecturaFecha {
  const m = /^(\d{1,2})(?:[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?)?$/.exec(texto.trim())
  if (!m) return { ok: false, motivo: 'Escribe la fecha así: 05/01/2027.' }

  const actual = partesMes(mes)
  const dia = Number(m[1])
  const numero = m[2] ? Number(m[2]) : actual.numero
  const anio = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : actual.anio
  const suMes = crearMes(anio, numero)
  if (numero < 1 || numero > 12 || dia < 1 || dia > diasDelMes(suMes))
    return { ok: false, motivo: 'Esa fecha no existe.' }
  if (suMes !== mes) return { ok: false, motivo: `La fecha debe ser de ${mesLargo(mes)}.` }
  return { ok: true, fecha: `${mes}-${dos(dia)}` }
}
