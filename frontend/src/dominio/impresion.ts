import type { Fecha } from './fecha'
import type { Concepto, Tipo } from './hoja'
import type { Mes } from './periodo'

/** Todas las medidas van en puntos (1/72 de pulgada). */
const MM = 72 / 25.4
export const MARGEN_MM = 12
const ANCHO_VERTICAL = (210 - 2 * MARGEN_MM) * MM
const ANCHO_HORIZONTAL = (297 - 2 * MARGEN_MM) * MM
const MESES_VERTICAL = 4
const CONCEPTO_MIN = 34 * MM
/** Más ancho no ayuda a leer: el resto se reparte entre los importes. */
const CONCEPTO_MAX = 0.35
const RELLENO = 6
/** De mayor a menor; 8 pt es el mínimo legible. */
const LETRAS = [10, 9, 8]

export type Formato = {
  horizontal: boolean
  letra: number
  /** Ancho útil de la página. */
  ancho: number
  columnas: { concepto: number; mes: number; total: number }
  /** Los meses de cada tabla. Es una sola, salvo con importes que no caben a lo ancho. */
  bloques: Mes[][]
}

/** Ancho de un importe respecto al tamaño de letra: cifras y signo 0.63, separadores 0.25. */
const anchoImporte = (texto: string) =>
  Array.from(texto).reduce((s, c) => s + (c === ',' || c === '.' ? 0.25 : 0.63), 0)
const ANCHO_NOMBRE_MES = 4.7 // "May 2027"

/** Elige orientación, letra y reparto de meses para que ningún importe se corte. */
export function darFormato(meses: Mes[], importes: string[], totales: string[]): Formato {
  const horizontal = meses.length > MESES_VERTICAL
  const ancho = Math.floor(horizontal ? ANCHO_HORIZONTAL : ANCHO_VERTICAL)
  const mayor = (textos: string[]) => Math.max(ANCHO_NOMBRE_MES, ...textos.map(anchoImporte))
  const [mayorMes, mayorTotal] = [mayor(importes), mayor(totales)]
  const necesita = (letra: number) => ({
    mes: mayorMes * letra + RELLENO,
    total: mayorTotal * letra + RELLENO,
  })
  const caben = (letra: number) => {
    const { mes, total } = necesita(letra)
    return Math.max(1, Math.floor((ancho - CONCEPTO_MIN - total) / mes))
  }

  const letra = LETRAS.find((l) => caben(l) >= meses.length) ?? LETRAS.at(-1)!
  const partes = Math.ceil(meses.length / caben(letra))
  const porBloque = Math.ceil(meses.length / partes)
  const bloques = Array.from({ length: partes }, (_, i) =>
    meses.slice(i * porBloque, (i + 1) * porBloque),
  )

  const { mes, total } = necesita(letra)
  const libre = ancho - porBloque * mes - total
  const concepto = Math.min(libre, ancho * CONCEPTO_MAX)
  const extra = (libre - concepto) / (porBloque + 1)
  return {
    horizontal,
    letra,
    ancho,
    columnas: { concepto, mes: mes + extra, total: total + extra },
    bloques,
  }
}

export type Anotacion = {
  id: string
  fecha: Fecha
  concepto: string
  detalle: string
  tipo: Tipo
  centimos: number
}

/** Todas las líneas de la hoja por fecha; en la misma fecha, en el orden de la hoja. */
export function anotacionesPorFecha(conceptos: Concepto[]): Anotacion[] {
  const de = (tipo: Tipo) =>
    conceptos
      .filter((c) => c.tipo === tipo)
      .flatMap((c) => c.lineas.map((l) => ({ ...l, concepto: c.nombre, tipo })))
  return [...de('INGRESO'), ...de('EGRESO')].sort((a, b) =>
    a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0,
  )
}
