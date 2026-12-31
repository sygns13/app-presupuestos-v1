// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import type { components } from '../api/schema'
import { haciaApi } from './importe'
import { resumir } from './resumen'

type Planilla = components['schemas']['PlanillaResumen']
type PorAnio = Planilla['por_anio']

const planilla = (cambios: Partial<Planilla> = {}): Planilla => ({
  id: 'p',
  nombre: 'Casa',
  mes_inicio: '2027-01',
  num_meses: 12,
  moneda: 'PEN',
  saldo_inicial: '0.00',
  total_ingresos: '0.00',
  total_egresos: '0.00',
  por_anio: [],
  actualizada_en: '',
  ...cambios,
})
const anio = (n: number, ingresos: string, egresos: string): PorAnio[number] => ({
  anio: n,
  total_ingresos: ingresos,
  total_egresos: egresos,
})
const finDeAnio = planilla({
  id: 'f',
  nombre: 'Fin de año',
  mes_inicio: '2026-11',
  num_meses: 4,
  por_anio: [anio(2026, '7000.00', '6200.00'), anio(2027, '6500.00', '7100.00')],
})
const presupuesto = planilla({
  id: 'q',
  nombre: 'Presupuesto',
  mes_inicio: '2027-03',
  num_meses: 10,
  por_anio: [anio(2027, '42000.10', '33500.20')],
})

type Caso = Pick<Planilla, 'mes_inicio' | 'num_meses' | 'saldo_inicial' | 'por_anio'> & {
  nombre: string
  esperado: { total_ingresos: string; total_egresos: string }
}
// En pytest, los mismos casos comprueban que la API devuelve ese `por_anio`.
const casos = JSON.parse(
  readFileSync(new URL('../../../casos/balance.json', import.meta.url), 'utf8'),
) as Caso[]

test.each(casos)('S9-CA2: el total general coincide con la hoja: $nombre', (caso) => {
  const [r] = resumir([planilla(caso)])
  expect(haciaApi(r!.ingresos)).toBe(caso.esperado.total_ingresos)
  expect(haciaApi(r!.egresos)).toBe(caso.esperado.total_egresos)
})

test('S9-CA2: total general = suma de años = suma de periodos', () => {
  const [r] = resumir([finDeAnio, presupuesto])
  expect(r).toMatchObject({ ingresos: 5550010, egresos: 4680020 })
  expect(r!.anios.map((a) => [a.anio, a.ingresos, a.egresos])).toEqual([
    [2027, 4850010, 4060020],
    [2026, 700000, 620000],
  ])
  for (const a of r!.anios) {
    expect(a.periodos.reduce((s, p) => s + p.ingresos, 0)).toBe(a.ingresos)
    expect(a.periodos.reduce((s, p) => s + p.egresos, 0)).toBe(a.egresos)
  }
})

test('S9-CA3: quien cruza el año está en los dos, con sus meses e importes de cada uno', () => {
  const [r] = resumir([finDeAnio, presupuesto])
  expect(r!.anios.map((a) => a.periodos.map((p) => [p.nombre, p.meses, p.ingresos]))).toEqual([
    [['Presupuesto', 'mar – dic 2027', 4200010], ['Fin de año', 'ene – feb 2027', 650000]],
    [['Fin de año', 'nov – dic 2026', 700000]],
  ])
})

test('S9-CA4: cada moneda va aparte', () => {
  const dolares = planilla({ moneda: 'USD', por_anio: [anio(2027, '5.00', '1.00')] })
  const r = resumir([dolares, finDeAnio])
  expect(r.map((m) => [m.moneda, m.ingresos])).toEqual([['PEN', 1350000], ['USD', 500]])
  // Comparten meses, pero no se suman: no hay nada que avisar.
  expect(r.map((m) => m.mesesEnComun)).toEqual([false, false])
})

test('S9-CA5: el saldo inicial no se suma, pero se sabe que existe', () => {
  const [sin] = resumir([finDeAnio])
  const [con] = resumir([{ ...finDeAnio, saldo_inicial: '-900.00' }])
  expect(sin!.conSaldoInicial).toBe(false)
  expect(con).toEqual({ ...sin, conSaldoInicial: true })
})

test('S9-CA6: avisa solo si dos planillas comparten algún mes', () => {
  expect(resumir([finDeAnio, presupuesto])[0]!.mesesEnComun).toBe(false)
  expect(resumir([finDeAnio, planilla({ mes_inicio: '2027-02', num_meses: 1 })])[0]!.mesesEnComun).toBe(true)
})

test('S9-CA10: sin planillas no hay resumen; vacías, cuentan cero en cada año que cubren', () => {
  expect(resumir([])).toEqual([])
  const [r] = resumir([{ ...finDeAnio, por_anio: [] }])
  expect(r!.anios.map((a) => [a.anio, a.ingresos, a.egresos, a.periodos.length])).toEqual([
    [2027, 0, 0, 1],
    [2026, 0, 0, 1],
  ])
})
