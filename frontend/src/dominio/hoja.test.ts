// @vitest-environment node
import { expect, test } from 'vitest'
import type { components } from '../api/schema'
import { diasDelMes, fechaDeHoy, fechaPorDefecto, formatearFecha, leerFecha } from './fecha'
import * as H from './hoja'
import { nuevoId } from './id'
import { mesesDelPeriodo } from './periodo'

const linea = (id: string, fecha: string, centimos: number, detalle = ''): H.Linea => ({
  id,
  fecha,
  centimos,
  detalle,
})
const hoja = (...lineas: H.Linea[]): H.Hoja => ({
  nombre: 'Casa',
  saldoInicial: 0,
  conceptos: [
    { id: 'sueldo', tipo: 'INGRESO', nombre: 'Sueldo', lineas },
    { id: 'luz', tipo: 'EGRESO', nombre: 'Luz', lineas: [] },
    { id: 'extra', tipo: 'INGRESO', nombre: 'Extra', lineas: [] },
  ],
})
const lineasDe = (h: H.Hoja, mes: string) =>
  H.leerCelda(h.conceptos[0]!, mes).lineas.map((l) => [l.fecha, l.centimos, l.detalle])

test('fechas: por defecto, días del mes y formato', () => {
  expect(fechaPorDefecto('2027-01', '2027-01-20')).toBe('2027-01-20')
  expect(fechaPorDefecto('2027-02', '2027-01-20')).toBe('2027-02-01')
  expect([diasDelMes('2027-02'), diasDelMes('2028-02'), diasDelMes('2027-12')]).toEqual([28, 29, 31])
  expect(formatearFecha('2027-01-05')).toBe('05/01/2027')
  expect(fechaDeHoy(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
})

test.each([
  ['05/01/2027', '2027-01-05'],
  ['5/1/27', '2027-01-05'],
  ['5-1', '2027-01-05'],
  [' 31 ', '2027-01-31'],
])('leer fecha %s', (texto, fecha) => {
  expect(leerFecha(texto, '2027-01')).toEqual({ ok: true, fecha })
})

test.each([
  ['', '2027-01', /así: 05/],
  ['ayer', '2027-01', /así: 05/],
  ['2027-01-05', '2027-01', /así: 05/],
  ['31/02/2027', '2027-02', /no existe/],
  ['29/02/2027', '2027-02', /no existe/],
  ['0', '2027-01', /no existe/],
  ['5/13/2027', '2027-01', /no existe/],
  ['05/02/2027', '2027-01', /debe ser de enero 2027/],
  ['05/01/2028', '2027-01', /debe ser de enero 2027/],
])('S3-CA14: rechaza la fecha "%s" con motivo', (texto, mes, motivo) => {
  expect(leerFecha(texto, mes)).toEqual({ ok: false, motivo: expect.stringMatching(motivo) })
})

test('la celda suma sus líneas y las ordena por fecha sin alterar las del mismo día', () => {
  const h = hoja(
    linea('b', '2027-01-20', 50),
    linea('a', '2027-01-05', 30, 'uno'),
    linea('c', '2027-01-05', 20, 'dos'),
    linea('d', '2027-02-01', 7),
  )
  expect(lineasDe(h, '2027-01')).toEqual([
    ['2027-01-05', 30, 'uno'],
    ['2027-01-05', 20, 'dos'],
    ['2027-01-20', 50, ''],
  ])
  expect(H.leerCelda(h.conceptos[0]!, '2027-01').total).toBe(100)
  expect(H.leerCelda(h.conceptos[0]!, '2027-03')).toEqual({ lineas: [], total: 0 })
  expect(H.totalConcepto(h.conceptos[0]!)).toBe(107)
  expect(H.totalMes(h.conceptos, '2027-02')).toBe(7)
})

test('S3-CA17: cambiar o quitar una línea no altera las otras del mismo día', () => {
  const [a, b] = [linea('a', '2027-01-05', 30, 'uno'), linea('b', '2027-01-05', 20, 'dos')]
  const cambiada = H.fijarLinea(hoja(a, b), 'sueldo', a, 99)
  expect(lineasDe(cambiada, '2027-01')).toEqual([
    ['2027-01-05', 99, 'uno'],
    ['2027-01-05', 20, 'dos'],
  ])
  expect(lineasDe(H.fijarLinea(cambiada, 'sueldo', a, null), '2027-01')).toEqual([
    ['2027-01-05', 20, 'dos'],
  ])
})

test('S3-CA15: copiar el día 31 usa el último de cada mes y no junta líneas', () => {
  const h = hoja(
    linea('a', '2028-01-30', 10, 'x'),
    linea('b', '2028-01-31', 20, 'y'),
    linea('viejo', '2028-02-10', 99),
  )
  const copia = H.copiarASiguientes(h, 'sueldo', '2028-01', mesesDelPeriodo('2028-01', 4))
  expect(lineasDe(copia, '2028-01')).toHaveLength(2)
  expect(lineasDe(copia, '2028-02')).toEqual([
    ['2028-02-29', 10, 'x'],
    ['2028-02-29', 20, 'y'],
  ])
  expect(lineasDe(copia, '2028-03')).toEqual([
    ['2028-03-30', 10, 'x'],
    ['2028-03-31', 20, 'y'],
  ])
  expect(lineasDe(copia, '2028-04').map(([f]) => f)).toEqual(['2028-04-30', '2028-04-30'])
  const ids = copia.conceptos[0]!.lineas.map((l) => l.id)
  expect(new Set(ids).size).toBe(ids.length)
})

test('mover salta los conceptos del otro tipo y se detiene en los extremos', () => {
  const orden = (h: H.Hoja) => h.conceptos.map((c) => c.id)
  const h = hoja()
  expect(orden(H.moverConcepto(h, 'sueldo', 1))).toEqual(['extra', 'luz', 'sueldo'])
  expect(H.moverConcepto(h, 'sueldo', -1)).toBe(h)
  expect(H.moverConcepto(h, 'luz', 1)).toBe(h)
})

test('quitar e insertar devuelve el concepto a su sitio', () => {
  const h = hoja(linea('a', '2027-01-05', 30))
  const [sueldo] = h.conceptos
  expect(H.insertarConcepto(H.quitarConcepto(h, 'sueldo'), sueldo!, 0)).toEqual(h)
})

test('un concepto sin nombre no se envía y avisa si tiene importes', () => {
  const h = H.agregarConcepto(hoja(), 'INGRESO', 'nuevo')
  expect(H.cerrarHoja(h).conceptos.map((c) => c.id)).toEqual(['sueldo', 'luz', 'extra'])
  expect(h.conceptos.some(H.faltaNombre)).toBe(false)
  const conImporte = H.fijarLinea(h, 'nuevo', linea('z', '2027-01-01', 0), 5)
  expect(conImporte.conceptos.some(H.faltaNombre)).toBe(true)
})

test('abrir y cerrar no cambia el contenido, y la firma ignora el orden equivalente', () => {
  const p: components['schemas']['Planilla'] = {
    id: 'p',
    version: 1,
    nombre: 'Casa',
    mes_inicio: '2027-01',
    num_meses: 2,
    moneda: 'PEN',
    saldo_inicial: '-10.05',
    actualizada_en: '',
    conceptos: [
      {
        id: 'i',
        tipo: 'INGRESO',
        nombre: 'Sueldo',
        montos: [
          { id: '1', fecha: '2027-01-05', importe: '0.10', detalle: 'x' },
          { id: '2', fecha: '2027-01-05', importe: '999999999.99', detalle: null },
        ],
      },
      { id: 'e', tipo: 'EGRESO', nombre: 'Luz', montos: [] },
    ],
  }
  const { nombre, saldo_inicial, conceptos } = p
  expect(H.cerrarHoja(H.abrirHoja(p))).toEqual({ nombre, saldo_inicial, conceptos })
  expect(H.firmar({ ...p, conceptos: [...conceptos].reverse() })).toBe(H.firmar(p))
  const alReves = conceptos.map((c) => ({ ...c, montos: [...c.montos].reverse() }))
  expect(H.firmar({ ...p, conceptos: alReves })).not.toBe(H.firmar(p))
})

test('identificadores con forma de UUID v4', () => {
  expect(nuevoId()).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/)
  expect(nuevoId()).not.toBe(nuevoId())
})
