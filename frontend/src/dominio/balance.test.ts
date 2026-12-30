// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import type { components } from '../api/schema'
import { calcularBalance, textoQueda, type Balance } from './balance'
import { abrirHoja } from './hoja'
import { haciaApi } from './importe'
import { mesesDelPeriodo } from './periodo'

type Caso = {
  nombre: string
  mes_inicio: string
  num_meses: number
  saldo_inicial: string
  repetir_conceptos?: number
  conceptos: { tipo: 'INGRESO' | 'EGRESO'; montos: { fecha: string; importe: string }[] }[]
  esperado: Record<string, string | string[]>
}
// Los mismos casos se prueban en pytest contra los totales de la lista.
const casos = JSON.parse(
  readFileSync(new URL('../../../casos/balance.json', import.meta.url), 'utf8'),
) as Caso[]

/** { totalIngresos: 100 } → { total_ingresos: "1.00" } */
const comoApi = (b: Balance) =>
  Object.fromEntries(
    Object.entries(b).map(([clave, v]) => [
      clave.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`),
      Array.isArray(v) ? v.map(haciaApi) : haciaApi(v),
    ]),
  )

test.each(casos)('S4-CA1: $nombre', (caso) => {
  const conceptos = Array.from({ length: caso.repetir_conceptos ?? 1 }, () => caso.conceptos).flat()
  const planilla: components['schemas']['Planilla'] = {
    ...caso,
    id: 'p',
    version: 1,
    moneda: 'PEN',
    actualizada_en: '',
    conceptos: conceptos.map((c, i) => ({
      id: `c${i}`,
      tipo: c.tipo,
      nombre: 'x',
      montos: c.montos.map((m, j) => ({ id: `m${i}-${j}`, detalle: null, ...m })),
    })),
  }
  const meses = mesesDelPeriodo(caso.mes_inicio, caso.num_meses)
  expect(comoApi(calcularBalance(abrirHoja(planilla), meses))).toEqual(caso.esperado)
})

test('el texto acompaña al signo', () => {
  expect([-1, 0, 1].map(textoQueda)).toEqual(['Te falta', 'Te queda', 'Te queda'])
})
