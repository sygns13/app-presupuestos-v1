import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Planilla } from '../planillas/api'
import { AlmacenHoja } from './almacen'
import { Hoja } from './Hoja'

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2027, 1, 14, 12) }) // 14/02/2027
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false
  }
})
afterEach(() => {
  vi.useRealTimers()
})

const planilla: Planilla = {
  id: 'p',
  version: 1,
  nombre: 'Casa',
  mes_inicio: '2027-01',
  num_meses: 3,
  moneda: 'PEN',
  saldo_inicial: '0.00',
  actualizada_en: '',
  conceptos: [
    {
      id: 'sueldo',
      tipo: 'INGRESO',
      nombre: 'Sueldo',
      montos: [{ id: 's1', fecha: '2027-01-31', importe: '3000.00', detalle: 'Planilla' }],
    },
    {
      id: 'ventas',
      tipo: 'INGRESO',
      nombre: 'Ventas',
      montos: [
        { id: 'v1', fecha: '2027-01-05', importe: '10.00', detalle: 'Uno' },
        { id: 'v2', fecha: '2027-01-05', importe: '20.50', detalle: null },
      ],
    },
    { id: 'luz', tipo: 'EGRESO', nombre: 'Luz', montos: [] },
  ],
}

function abrir() {
  const guardar = vi.fn(async (c: object) => ({ ...planilla, ...c, version: 2 }) as Planilla)
  const almacen = new AlmacenHoja(planilla, { guardar, leer: async () => planilla })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Hoja almacen={almacen} planilla={planilla} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  const lineas = (id: string) =>
    almacen
      .leer()
      .hoja.conceptos.find((c) => c.id === id)!
      .lineas.map((l) => [l.fecha, l.centimos, l.detalle])
  return { almacen, guardar, lineas }
}

const celda = (nombre: string) => screen.getByRole<HTMLInputElement>('textbox', { name: nombre })
const escribir = (campo: HTMLElement, value: string) => fireEvent.change(campo, { target: { value } })
const totales = () =>
  within(screen.getByRole('row', { name: /Total ingresos/ }))
    .getAllByRole('cell')
    .slice(0, 4)
    .map((c) => c.textContent)

test('S3-CA4: los totales cambian al escribir, antes de guardar', () => {
  const { guardar } = abrir()
  expect(totales()).toEqual(['3,030.50', '0.00', '0.00', '3,030.50'])
  const febrero = celda('Sueldo, febrero 2027')
  fireEvent.focus(febrero)
  escribir(febrero, '1.200,50')
  expect(totales()).toEqual(['3,030.50', '1,200.50', '0.00', '4,231.00'])
  expect(guardar).not.toHaveBeenCalled()
  fireEvent.blur(febrero)
  expect(febrero).toHaveValue('1,200.50')
})

test('una celda vacía usa la fecha de hoy si cae en el mes; si no, el día 1', () => {
  const { lineas } = abrir()
  escribir(celda('Sueldo, febrero 2027'), '5')
  escribir(celda('Sueldo, marzo 2027'), '6')
  expect(lineas('sueldo').slice(1)).toEqual([
    ['2027-02-14', 500, ''],
    ['2027-03-01', 600, ''],
  ])
})

test('vaciar y volver a escribir conserva fecha y detalle de la línea', () => {
  const { lineas } = abrir()
  const enero = celda('Sueldo, enero 2027')
  fireEvent.focus(enero)
  escribir(enero, '')
  expect(lineas('sueldo')).toEqual([])
  escribir(enero, '3500')
  expect(lineas('sueldo')).toEqual([['2027-01-31', 350000, 'Planilla']])
})

test('S3-CA3: Esc devuelve el valor anterior', () => {
  const { lineas } = abrir()
  const enero = celda('Sueldo, enero 2027')
  fireEvent.focus(enero)
  escribir(enero, '9')
  fireEvent.keyDown(enero, { key: 'Escape' })
  expect(enero).toHaveValue('3,000.00')
  expect(lineas('sueldo')).toEqual([['2027-01-31', 300000, 'Planilla']])
})

test('S3-CA2: un texto inválido se marca con motivo y conserva el valor guardado', () => {
  const { almacen, lineas } = abrir()
  const enero = celda('Sueldo, enero 2027')
  fireEvent.focus(enero)
  escribir(enero, '12')
  escribir(enero, '12x')
  expect(enero).toBeValid()
  fireEvent.blur(enero)
  expect(enero).toBeInvalid()
  expect(screen.getByRole('alert')).toHaveTextContent(/Sueldo, enero 2027: Escribe solo números/)
  expect(screen.getByRole('status')).toHaveTextContent('Corrige lo marcado')
  expect(lineas('sueldo')).toEqual([['2027-01-31', 300000, 'Planilla']])
  expect(almacen.pendiente).toBe(true)

  escribir(enero, '12')
  expect(enero).toBeValid()
  expect(screen.getByRole('alert')).toBeEmptyDOMElement()
})

test('S3-CA13: con varias líneas la celda no se escribe: abre el detalle', () => {
  const { lineas } = abrir()
  const enero = celda('Ventas, enero 2027')
  expect(enero).toHaveValue('30.50')
  expect(enero).toHaveAttribute('readonly')
  fireEvent.keyDown(enero, { key: '5' })
  const detalle = screen.getByRole('dialog', { name: 'Ventas · enero 2027' })
  expect(within(detalle).getAllByRole('listitem')).toHaveLength(2)

  escribir(within(detalle).getByLabelText('Importe, línea 1'), '11')
  fireEvent.click(within(detalle).getByRole('button', { name: 'Quitar línea 2' }))
  expect(detalle).toHaveTextContent('Total S/. 11.00')
  expect(lineas('ventas')).toEqual([['2027-01-05', 1100, 'Uno']])
})

test('S3-CA14: el detalle rechaza fechas de otro mes o inexistentes y no pierde la línea', () => {
  const { lineas } = abrir()
  fireEvent.keyDown(celda('Sueldo, enero 2027'), { key: 'ArrowDown', altKey: true })
  const fecha = screen.getByLabelText('Fecha, línea 1')
  escribir(fecha, '05/02/2027')
  fireEvent.click(screen.getByRole('button', { name: 'Listo' }))
  expect(screen.getByText('La fecha debe ser de enero 2027.')).toBeInTheDocument()
  expect(fecha).toHaveFocus()
  escribir(fecha, '32/01/2027')
  expect(screen.getByText('Esa fecha no existe.')).toBeInTheDocument()
  expect(lineas('sueldo')).toEqual([['2027-01-31', 300000, 'Planilla']])

  escribir(fecha, '7')
  fireEvent.click(screen.getByRole('button', { name: 'Listo' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(lineas('sueldo')).toEqual([['2027-01-07', 300000, 'Planilla']])
})

test('detalle: agregar línea repite la fecha y Enter en el importe abre otra', () => {
  const { lineas } = abrir()
  fireEvent.keyDown(celda('Sueldo, enero 2027'), { key: 'ArrowDown', altKey: true })
  fireEvent.keyDown(screen.getByLabelText('Importe, línea 1'), { key: 'Enter' })
  expect(screen.getByLabelText('Fecha, línea 2')).toHaveValue('31/01/2027')
  expect(screen.getByLabelText('Detalle, línea 2')).toHaveFocus()
  escribir(screen.getByLabelText('Detalle, línea 2'), 'Bono')
  escribir(screen.getByLabelText('Importe, línea 2'), '100')
  expect(lineas('sueldo')).toEqual([
    ['2027-01-31', 300000, 'Planilla'],
    ['2027-01-31', 10000, 'Bono'],
  ])
})

test('un concepto nuevo con importe y sin nombre avisa hasta que se nombra', () => {
  abrir()
  fireEvent.click(screen.getByRole('button', { name: '+ Agregar ingreso' }))
  const nombre = document.activeElement as HTMLInputElement
  expect(nombre).toHaveAccessibleName('Nombre del concepto')
  expect(nombre).toHaveValue('')
  escribir(celda('Concepto sin nombre, enero 2027'), '5')
  expect(screen.getByRole('alert')).toHaveTextContent('Escribe el nombre del concepto')
  escribir(nombre, 'Regalo')
  expect(screen.getByRole('alert')).toBeEmptyDOMElement()
})

test('un concepto con nombre no puede quedarse sin él', () => {
  const { almacen } = abrir()
  const [nombre] = screen.getAllByLabelText('Nombre del concepto')
  escribir(nombre!, '')
  fireEvent.blur(nombre!)
  expect(nombre).toHaveValue('Sueldo')
  expect(almacen.leer().hoja.conceptos[0]!.nombre).toBe('Sueldo')
})

test('S3-CA6: eliminar se puede deshacer durante 8 segundos', () => {
  const { almacen } = abrir()
  const nombres = () => almacen.leer().hoja.conceptos.map((c) => c.nombre)
  const eliminar = () => fireEvent.click(screen.getAllByText('Eliminar')[0]!)

  eliminar()
  expect(nombres()).toEqual(['Ventas', 'Luz'])
  fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(nombres()).toEqual(['Sueldo', 'Ventas', 'Luz'])
  expect(almacen.leer().hoja.conceptos[0]!.lineas).toHaveLength(1)

  eliminar()
  act(() => vi.advanceTimersByTime(7999))
  expect(screen.getByRole('button', { name: 'Deshacer' })).toBeInTheDocument()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.queryByRole('button', { name: 'Deshacer' })).not.toBeInTheDocument()
})

// --- S4

const fila = (nombre: string) =>
  within(screen.getByRole('row', { name: new RegExp(`^${nombre}`) }))
    .getAllByRole('cell')
    .slice(0, 4)
const textos = (nombre: string) => fila(nombre).map((c) => c.textContent)
const resumen = () => screen.getByRole('region', { name: 'Resumen' })

test('S4-CA4: el balance negativo lleva signo y color, y la tarjeta dice "Te falta"', () => {
  abrir()
  expect(resumen()).toHaveTextContent('Te quedaS/. 3,030.50Ingresos menos egresos')
  escribir(celda('Luz, enero 2027'), '3000')
  escribir(celda('Luz, febrero 2027'), '100.75')
  expect(textos('Total egresos')).toEqual(['3,000.00', '100.75', '0.00', '3,100.75'])
  expect(textos('Balance')).toEqual(['30.50', '−100.75', '0.00', '−70.25'])
  expect(textos('Acumulado')).toEqual(['30.50', '−70.25', '−70.25', '−70.25'])
  const [positivo, negativo, cero] = fila('Balance')
  expect(positivo).toHaveClass('text-ingreso')
  expect(negativo).toHaveClass('text-egreso')
  expect(cero).not.toHaveClass('text-ingreso')
  expect(resumen()).toHaveTextContent('EgresosS/. 3,100.75')
  expect(resumen()).toHaveTextContent('Te faltaS/. 70.25')
})

test('el saldo inicial entra en Acumulado y en lo que queda, no en Balance', () => {
  abrir()
  escribir(screen.getByLabelText('Saldo inicial'), '-31')
  expect(textos('Balance')).toEqual(['3,030.50', '0.00', '0.00', '3,030.50'])
  expect(textos('Acumulado')).toEqual(['2,999.50', '2,999.50', '2,999.50', '2,999.50'])
  expect(resumen()).toHaveTextContent('Te quedaS/. 2,999.50Incluye saldo inicial de −S/. 31.00')
})

test('Enter no sale de su sección; las flechas sí', () => {
  const { almacen } = abrir()
  const ventas = celda('Ventas, febrero 2027')
  ventas.focus()
  fireEvent.keyDown(ventas, { key: 'ArrowDown' })
  expect(celda('Luz, febrero 2027')).toHaveFocus()
  fireEvent.keyDown(celda('Luz, febrero 2027'), { key: 'ArrowUp' })
  expect(ventas).toHaveFocus()
  fireEvent.keyDown(ventas, { key: 'Enter' })
  expect(document.activeElement).toHaveAccessibleName('Nombre del concepto')
  expect(almacen.leer().hoja.conceptos.at(-1)!.tipo).toBe('INGRESO')
})
