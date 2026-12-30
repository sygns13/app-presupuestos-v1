import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { Rutas } from '../../app/Rutas'
import { crearClienteConsultas } from '../auth/sesion'
import type { Planilla } from '../planillas/api'

const planilla: Planilla = {
  id: 'p1',
  version: 1,
  nombre: 'Casa',
  mes_inicio: '2026-12',
  num_meses: 2,
  moneda: 'PEN',
  saldo_inicial: '-10.00',
  actualizada_en: '2026-12-30T00:00:00Z',
  conceptos: [
    {
      id: 'c1',
      tipo: 'INGRESO',
      nombre: 'Sueldo',
      montos: [
        { id: 'm1', fecha: '2027-01-05', importe: '100.00', detalle: 'Bono' },
        { id: 'm2', fecha: '2026-12-31', importe: '50.00', detalle: null },
      ],
    },
    { id: 'c2', tipo: 'INGRESO', nombre: 'Otros ingresos', montos: [] },
    {
      id: 'c3',
      tipo: 'EGRESO',
      nombre: 'Luz',
      montos: [{ id: 'm3', fecha: '2026-12-31', importe: '60.50', detalle: null }],
    },
  ],
}

async function abrir() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      Response.json(url === '/api/auth/yo' ? { username: 'ana', nombre: 'Ana Prueba' } : planilla),
    ),
  )
  document.title = 'Finanzas personales'
  const r = render(
    <QueryClientProvider client={crearClienteConsultas()}>
      <MemoryRouter initialEntries={['/planillas/p1/imprimir']}>
        <Rutas />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await screen.findByRole('heading', { name: 'Casa', level: 1 })
  return r
}
const celdas = (fila: string) =>
  within(screen.getByRole('row', { name: new RegExp(`^${fila}`) }))
    .getAllByRole('cell')
    .map((c) => c.textContent)

test('encabezado, totales con signo y título del documento', async () => {
  const { unmount } = await abrir()
  const papel = screen.getByRole('article')
  expect(papel).toHaveTextContent('dic 2026 – ene 2027')
  expect(papel).toHaveTextContent('Soles (S/.) · Saldo inicial −S/. 10.00')
  expect(papel).toHaveTextContent(/Ana Prueba · Impreso el \d\d\/\d\d\/\d{4}/)
  expect(celdas('Sueldo')).toEqual(['50.00', '100.00', '150.00'])
  expect(celdas('Balance')).toEqual(['−10.50', '100.00', '89.50'])
  expect(celdas('Acumulado')).toEqual(['−20.50', '79.50', '79.50'])
  expect(document.title).toBe('Casa - dic 2026 – ene 2027')
  unmount()
  expect(document.title).toBe('Finanzas personales')
})

test('las filas sin importes y el detalle por fecha se incluyen solo si se pide', async () => {
  await abrir()
  expect(screen.queryByText('Otros ingresos')).not.toBeInTheDocument()
  fireEvent.click(screen.getByLabelText('Incluir filas vacías'))
  expect(celdas('Otros ingresos')).toEqual(['0.00', '0.00', '0.00'])

  expect(screen.queryByText('Detalle por fecha')).not.toBeInTheDocument()
  fireEvent.click(screen.getByLabelText('Incluir detalle por fecha'))
  const lista = screen.getByRole('region', { name: 'Detalle por fecha' })
  const filas = within(lista).getAllByRole('row').slice(1)
  expect(filas.map((f) => within(f).getAllByRole('cell').map((c) => c.textContent))).toEqual([
    ['31/12/2026', 'Sueldo', '', 'Ingreso', '50.00'],
    ['31/12/2026', 'Luz', '', 'Egreso', '60.50'],
    ['05/01/2027', 'Sueldo', 'Bono', 'Ingreso', '100.00'],
  ])
})

test('el botón abre la impresión del navegador', async () => {
  const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined)
  await abrir()
  fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }))
  expect(imprimir).toHaveBeenCalledOnce()
})
