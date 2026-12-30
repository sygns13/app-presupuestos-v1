// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { desdeApi, formatearDinero, formatearImporte, haciaApi, leerImporte } from './importe'
import { describirPeriodo, mesActual, mesesDelPeriodo } from './periodo'

describe('S3-CA2: leer importes', () => {
  test.each([
    ['1200', 120000],
    ['1200.5', 120050],
    ['1200,50', 120050],
    ['1,200.50', 120050],
    ['1.200,50', 120050],
    ['1,200', 120000],
    ['1.200', 120000],
    ['1,234,567', 123456700],
    ['1.234.567,8', 123456780],
    [' 1 200.50 ', 120050],
    ['0', 0],
    ['0.05', 5],
    ['.5', 50],
    ['999,999,999.99', 99999999999],
  ])('%s', (texto, centimos) => {
    expect(leerImporte(texto)).toEqual({ ok: true, centimos })
  })

  test('vacío no es un error', () => {
    expect(leerImporte('  ')).toEqual({ ok: true, centimos: null })
  })

  test.each([
    ['abc', /solo números/],
    ['12a', /solo números/],
    ['5-', /solo números/],
    ['1.', /solo números/],
    ['-5', /negativo/],
    ['1.2345', /2 decimales/],
    ['0.500', /2 decimales/],
    ['1,20,300', /No se entiende/],
    ['1,200.50.3', /No se entiende/],
    ['12,00.50', /No se entiende/],
    ['1000000000', /máximo/],
  ])('rechaza %s con motivo', (texto, motivo) => {
    expect(leerImporte(texto)).toEqual({ ok: false, motivo: expect.stringMatching(motivo) })
  })

  test('negativos solo si se permiten', () => {
    expect(leerImporte('-50.5', { negativo: true })).toEqual({ ok: true, centimos: -5050 })
    expect(leerImporte('−1,200', { negativo: true })).toEqual({ ok: true, centimos: -120000 })
    expect(leerImporte('-0', { negativo: true })).toEqual({ ok: true, centimos: 0 })
  })
})

test('formato', () => {
  expect(formatearImporte(120050)).toBe('1,200.50')
  expect(formatearImporte(-5)).toBe('−0.05')
  expect(formatearDinero(-120050, 'PEN')).toBe('−S/. 1,200.50')
  expect(formatearDinero(0, 'USD')).toBe('US$ 0.00')
})

test.each([0, 5, 50, 120050, -5, -120050, 99999999999, 499999999995000])(
  'ida y vuelta con la API: %d céntimos',
  (c) => expect(desdeApi(haciaApi(c))).toBe(c),
)

test('periodos', () => {
  expect(mesesDelPeriodo('2026-11', 4)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
  expect(describirPeriodo('2026-11', 4)).toBe('nov 2026 – feb 2027')
  expect(describirPeriodo('2027-01', 12)).toBe('ene – dic 2027')
  expect(describirPeriodo('2027-09', 1)).toBe('sep 2027')
  expect(mesActual(new Date(2026, 11, 31, 23, 59))).toBe('2026-12')
})
