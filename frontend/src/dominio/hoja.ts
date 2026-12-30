import type { components } from '../api/schema'
import { llevarAMes, mesDe, type Fecha } from './fecha'
import { nuevoId } from './id'
import { desdeApi, haciaApi } from './importe'
import type { Mes } from './periodo'

type Esquemas = components['schemas']
type Planilla = Esquemas['Planilla']
export type Contenido = Omit<Esquemas['PlanillaContenido'], 'version'>
export type Tipo = Esquemas['Concepto']['tipo']

/** Una anotación. Puede haber varias en la misma fecha. */
export type Linea = { id: string; fecha: Fecha; centimos: number; detalle: string }
export type Concepto = { id: string; tipo: Tipo; nombre: string; lineas: Linea[] }
/** Lo que se edita. Nunca se modifica: cada cambio devuelve otra hoja. */
export type Hoja = { nombre: string; saldoInicial: number; conceptos: Concepto[] }

export const MAX_CONCEPTOS = 200

const limpiar = (texto: string) => texto.replace(/\s+/g, ' ').trim()
const porFecha = (a: { fecha: Fecha }, b: { fecha: Fecha }) =>
  a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0

// --- Conversión con la API

export function abrirHoja(p: Planilla): Hoja {
  return {
    nombre: p.nombre,
    saldoInicial: desdeApi(p.saldo_inicial),
    conceptos: p.conceptos.map((c) => ({
      id: c.id,
      tipo: c.tipo,
      nombre: c.nombre,
      lineas: c.montos.map((m) => ({
        id: m.id,
        fecha: m.fecha,
        centimos: desdeApi(m.importe),
        detalle: m.detalle ?? '',
      })),
    })),
  }
}

/** Un concepto nuevo sin nombre no se envía: aún no existe en el servidor. */
export function cerrarHoja(h: Hoja): Contenido {
  return {
    nombre: limpiar(h.nombre),
    saldo_inicial: haciaApi(h.saldoInicial),
    conceptos: h.conceptos
      .filter((c) => limpiar(c.nombre))
      .map((c) => ({
        id: c.id,
        tipo: c.tipo,
        nombre: limpiar(c.nombre),
        montos: c.lineas.map((l) => ({
          id: l.id,
          fecha: l.fecha,
          importe: haciaApi(l.centimos),
          detalle: limpiar(l.detalle) || null,
        })),
      })),
  }
}

/** Texto igual para dos contenidos iguales, en el orden en que los devuelve la API. */
export function firmar(c: Contenido) {
  const de = (tipo: Tipo) =>
    c.conceptos
      .filter((x) => x.tipo === tipo)
      .map((x) => [
        x.id,
        x.nombre,
        [...x.montos].sort(porFecha).map((m) => [m.id, m.fecha, m.importe, m.detalle ?? null]),
      ])
  return JSON.stringify([c.nombre, c.saldo_inicial, de('INGRESO'), de('EGRESO')])
}

// --- Consulta

export type Celda = { lineas: Linea[]; total: number }
const VACIA: Celda = { lineas: [], total: 0 }
const memoria = new WeakMap<Concepto, Map<Mes, Celda>>()

function celdas(c: Concepto) {
  let mapa = memoria.get(c)
  if (!mapa) {
    mapa = new Map()
    for (const linea of [...c.lineas].sort(porFecha)) {
      const mes = mesDe(linea.fecha)
      const celda = mapa.get(mes) ?? { lineas: [], total: 0 }
      celda.lineas.push(linea)
      celda.total += linea.centimos
      mapa.set(mes, celda)
    }
    memoria.set(c, mapa)
  }
  return mapa
}

/** Líneas de un concepto en un mes, por fecha, y su suma. */
export const leerCelda = (c: Concepto, mes: Mes): Celda => celdas(c).get(mes) ?? VACIA

export const totalConcepto = (c: Concepto) => c.lineas.reduce((s, l) => s + l.centimos, 0)

export const totalMes = (conceptos: Concepto[], mes: Mes) =>
  conceptos.reduce((s, c) => s + leerCelda(c, mes).total, 0)

/** Tiene importes pero no nombre: no se puede guardar. */
export const faltaNombre = (c: Concepto) => c.lineas.length > 0 && !limpiar(c.nombre)

// --- Cambios

const enConcepto = (h: Hoja, id: string, cambio: (c: Concepto) => Concepto): Hoja => ({
  ...h,
  conceptos: h.conceptos.map((c) => (c.id === id ? cambio(c) : c)),
})

/** Pone el importe de una línea, creándola si hace falta. Sin importe, la quita. */
export function fijarLinea(h: Hoja, conceptoId: string, linea: Linea, centimos: number | null) {
  return enConcepto(h, conceptoId, (c) => {
    if (!centimos) return { ...c, lineas: c.lineas.filter((l) => l.id !== linea.id) }
    const nueva = { ...linea, centimos }
    return c.lineas.some((l) => l.id === linea.id)
      ? { ...c, lineas: c.lineas.map((l) => (l.id === linea.id ? nueva : l)) }
      : { ...c, lineas: [...c.lineas, nueva] }
  })
}

/** Cambia todas las líneas de los meses indicados por las que se dan. */
export function reemplazarMeses(h: Hoja, conceptoId: string, meses: Mes[], lineas: Linea[]) {
  return enConcepto(h, conceptoId, (c) => ({
    ...c,
    lineas: [...c.lineas.filter((l) => !meses.includes(mesDe(l.fecha))), ...lineas],
  }))
}

/** Repite las líneas de un mes en los siguientes. Las que coinciden en día quedan separadas. */
export function copiarASiguientes(h: Hoja, conceptoId: string, mes: Mes, periodo: Mes[]) {
  const origen = h.conceptos.find((c) => c.id === conceptoId)
  if (!origen) return h
  const siguientes = periodo.filter((m) => m > mes)
  const copias = siguientes.flatMap((m) =>
    leerCelda(origen, mes).lineas.map((l) => ({
      ...l,
      id: nuevoId(),
      fecha: llevarAMes(l.fecha, m),
    })),
  )
  return reemplazarMeses(h, conceptoId, siguientes, copias)
}

export const renombrarConcepto = (h: Hoja, id: string, nombre: string) =>
  enConcepto(h, id, (c) => ({ ...c, nombre }))

export function agregarConcepto(h: Hoja, tipo: Tipo, id = nuevoId()): Hoja {
  return { ...h, conceptos: [...h.conceptos, { id, tipo, nombre: '', lineas: [] }] }
}

export const quitarConcepto = (h: Hoja, id: string): Hoja => ({
  ...h,
  conceptos: h.conceptos.filter((c) => c.id !== id),
})

export function insertarConcepto(h: Hoja, concepto: Concepto, posicion: number): Hoja {
  return { ...h, conceptos: h.conceptos.toSpliced(posicion, 0, concepto) }
}

/** Intercambia un concepto con el anterior (-1) o el siguiente (1) de su mismo tipo. */
export function moverConcepto(h: Hoja, id: string, paso: -1 | 1): Hoja {
  const i = h.conceptos.findIndex((c) => c.id === id)
  const tipo = h.conceptos[i]?.tipo
  let j = i + paso
  while (h.conceptos[j] && h.conceptos[j]!.tipo !== tipo) j += paso
  const [a, b] = [h.conceptos[i], h.conceptos[j]]
  if (!a || !b) return h
  return { ...h, conceptos: h.conceptos.with(i, b).with(j, a) }
}
