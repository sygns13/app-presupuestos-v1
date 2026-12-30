// @vitest-environment node
import { expect, test } from 'vitest'
import type { Concepto } from './hoja'
import { anotacionesPorFecha, darFormato, type Formato } from './impresion'
import { mesesDelPeriodo } from './periodo'

const meses = (n: number) => mesesDelPeriodo('2027-01', n)
const MAXIMO = '999,999,999.99'
const SUMA_MAXIMA = '−2,399,999,999,976.00'
const anchoTotal = ({ columnas: c, bloques }: Formato) =>
  c.concepto + c.mes * bloques[0]!.length + c.total

test('vertical hasta 4 meses, horizontal desde 5', () => {
  const horizontal = (n: number) => darFormato(meses(n), ['1.00'], ['1.00']).horizontal
  expect([1, 4, 5, 12].map(horizontal)).toEqual([false, false, true, true])
})

test('con importes normales, una sola tabla y la letra más grande que quepa', () => {
  const tres = darFormato(meses(3), ['3,500.00'], ['9,500.00'])
  expect([tres.letra, tres.bloques.length]).toEqual([10, 1])
  const doce = darFormato(meses(12), ['99,999.99'], ['999,999.99'])
  expect(doce.bloques).toEqual([meses(12)])
  expect(doce.letra).toBeGreaterThanOrEqual(8)
})

test('S5-CA7: si no cabe a 8 pt, reparte los meses en varias tablas iguales', () => {
  const f = darFormato(meses(12), [MAXIMO, SUMA_MAXIMA], [SUMA_MAXIMA])
  expect(f.letra).toBe(8)
  expect(f.bloques.map((b) => b.length)).toEqual([6, 6])
  expect(f.bloques.flat()).toEqual(meses(12))
})

test('nunca se pasa del ancho útil ni deja sin sitio al concepto', () => {
  for (let n = 1; n <= 12; n++)
    for (const importe of ['0.00', '1,234.56', '1,234,567.89', MAXIMO, SUMA_MAXIMA]) {
      const f = darFormato(meses(n), [importe], [SUMA_MAXIMA])
      expect(anchoTotal(f), `${n} meses, ${importe}`).toBeLessThanOrEqual(f.ancho + 0.01)
      expect(f.columnas.concepto).toBeGreaterThan(95)
      expect(f.letra).toBeGreaterThanOrEqual(8)
    }
})

test('las anotaciones van por fecha y, en la misma, en el orden de la hoja', () => {
  const concepto = (tipo: Concepto['tipo'], nombre: string, ...fechas: string[]): Concepto => ({
    id: nombre,
    tipo,
    nombre,
    lineas: fechas.map((fecha, i) => ({ id: `${nombre}${i}`, fecha, centimos: 1, detalle: '' })),
  })
  const lista = anotacionesPorFecha([
    concepto('EGRESO', 'Luz', '2027-01-05', '2027-01-01'),
    concepto('INGRESO', 'Sueldo', '2027-02-01', '2027-01-05'),
  ])
  expect(lista.map((a) => a.id)).toEqual(['Luz1', 'Sueldo1', 'Luz0', 'Sueldo0'])
})
