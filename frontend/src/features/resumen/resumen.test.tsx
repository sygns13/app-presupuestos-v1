import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { PlanillaResumen } from '../planillas/api'
import { ResumenGeneral } from './ResumenGeneral'

const planilla = (cambios: Partial<PlanillaResumen> = {}): PlanillaResumen => ({
  id: 'f',
  nombre: 'Fin de año',
  mes_inicio: '2026-11',
  num_meses: 4,
  moneda: 'PEN',
  saldo_inicial: '0.00',
  total_ingresos: '13500.00',
  total_egresos: '13300.00',
  por_anio: [
    { anio: 2026, total_ingresos: '7000.00', total_egresos: '6200.00' },
    { anio: 2027, total_ingresos: '6500.00', total_egresos: '7100.00' },
  ],
  actualizada_en: '',
  ...cambios,
})
const abrir = (...planillas: PlanillaResumen[]) =>
  render(<ResumenGeneral planillas={planillas} />, { wrapper: MemoryRouter })
const filas = () =>
  screen.getAllByRole('row').map((f) => Array.from(f.children, (c) => c.textContent))
const anio = (n: number) => screen.getByRole('button', { name: String(n) })

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 5, 15) }))
afterEach(() => void vi.useRealTimers())

test('S9-CA8: abre el año actual, y cada año se pliega y despliega', () => {
  abrir(planilla())
  expect(anio(2026)).toHaveAttribute('aria-expanded', 'true')
  expect(anio(2027)).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(anio(2027))
  expect(filas()).toEqual([
    ['Periodo', 'Ingresos', 'Egresos', 'Balance'],
    ['▶2027', '6,500.00', '7,100.00', '−600.00'],
    ['Fin de año ene – feb 2027', '6,500.00', '7,100.00', '−600.00'],
    ['▶2026', '7,000.00', '6,200.00', '800.00'],
    ['Fin de año nov – dic 2026', '7,000.00', '6,200.00', '800.00'],
    ['Total general', '13,500.00', '13,300.00', '200.00'],
  ])
  fireEvent.click(anio(2026))
  expect(filas()).toHaveLength(5)
  expect(screen.getByRole('link', { name: 'Fin de año' })).toHaveAttribute('href', '/planillas/f')
})

test('S9-CA8: sin planillas de este año, abre el más reciente', () => {
  vi.setSystemTime(new Date(2040, 0, 1))
  abrir(planilla())
  expect(anio(2027)).toHaveAttribute('aria-expanded', 'true')
  expect(anio(2026)).toHaveAttribute('aria-expanded', 'false')
})

test('S9-CA5 y CA6: las notas aparecen solo cuando hacen falta', () => {
  const { unmount } = abrir(planilla())
  expect(screen.getByText('Ingresos menos egresos')).toBeInTheDocument()
  expect(screen.queryByText(/meses en común/)).not.toBeInTheDocument()
  unmount()
  abrir(planilla({ saldo_inicial: '50.00' }), planilla({ id: 'c', nombre: 'Fin de año (copia)' }))
  expect(screen.getByText('Ingresos menos egresos, sin saldos iniciales')).toBeInTheDocument()
  expect(screen.getByText(/meses en común: sus importes se suman/)).toBeInTheDocument()
  expect(screen.getByText('Balance general').parentElement).toHaveTextContent('S/. 400.00')
})

test('S9-CA4: con dos monedas, un bloque con título para cada una', () => {
  abrir(planilla(), planilla({ id: 'd', moneda: 'USD' }))
  const titulos = screen.getAllByRole('heading').map((t) => t.textContent)
  expect(titulos).toEqual(['Resumen general', 'Soles (S/.)', 'Dólares (US$)'])
  const [soles, dolares] = screen.getAllByRole('table')
  expect(soles).toHaveAccessibleName('Ingresos, egresos y balance por año y periodo, en Soles (S/.)')
  expect(within(dolares!).getByRole('row', { name: /^Total general/ })).toHaveTextContent('13,500.00')
  expect(screen.getByRole('button', { name: 'Ver gráfico de Dólares (US$)' })).toBeInTheDocument()
})

test('S9-CA10: con planillas vacías, todo en 0.00 y el gráfico explica qué falta', () => {
  abrir(planilla({ por_anio: [], total_ingresos: '0.00', total_egresos: '0.00' }))
  expect(filas().at(-1)).toEqual(['Total general', '0.00', '0.00', '0.00'])
  fireEvent.click(screen.getByRole('button', { name: 'Ver gráfico' }))
  expect(screen.getByText('Anota algún importe para ver el gráfico.')).toBeInTheDocument()
})
