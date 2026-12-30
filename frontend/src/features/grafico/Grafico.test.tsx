import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { calcularBalance } from '../../dominio/balance'
import type { Concepto } from '../../dominio/hoja'
import Grafico from './Grafico'
import { SeccionGrafico } from './SeccionGrafico'

const meses = ['2027-01', '2027-02', '2027-03']
const concepto = (tipo: Concepto['tipo'], ...centimos: number[]): Concepto => ({
  id: tipo,
  tipo,
  nombre: tipo,
  lineas: centimos.map((c, i) => ({ id: `${tipo}${i}`, fecha: `${meses[i]}-05`, centimos: c, detalle: '' })),
})
const balance = calcularBalance(
  { saldoInicial: 0, conceptos: [concepto('INGRESO', 300000, 350000, 100000), concepto('EGRESO', 200000, 195050, 330000)] },
  meses,
)

test('S6-CA4: cada mes dice lo mismo que la tabla, con ratón y con teclado', () => {
  render(<Grafico balance={balance} meses={meses} moneda="PEN" />)
  const grafico = screen.getByRole('slider', { name: 'Gráfico por mes' })
  const texto = () => grafico.getAttribute('aria-valuetext')
  fireEvent.focus(grafico)
  expect(texto()).toBe(
    'enero 2027: ingresos S/. 3,000.00, egresos S/. 2,000.00, balance S/. 1,000.00, acumulado S/. 1,000.00',
  )
  fireEvent.keyDown(grafico, { key: 'ArrowRight' })
  expect(texto()).toContain('febrero 2027: ingresos S/. 3,500.00, egresos S/. 1,950.50')
  fireEvent.keyDown(grafico, { key: 'End' })
  expect(texto()).toContain('balance −S/. 2,300.00, acumulado S/. 249.50')
  fireEvent.blur(grafico)
  fireEvent.pointerMove(grafico, { clientX: 64 + 1 })
  expect(texto()).toContain('enero 2027')
  expect(grafico).toHaveTextContent('Balance')
})

test('S6-CA4: la altura de las barras es proporcional y el egreso lleva contorno', () => {
  const { container } = render(<Grafico balance={balance} meses={meses} moneda="PEN" />)
  const barras = Array.from(container.querySelectorAll('path'))
  const altura = (b: Element) => {
    const [, base, , tope] = /^M[\d.]+,([\d.]+)V([\d.]+)Q[\d.]+,([\d.]+)/.exec(b.getAttribute('d')!)!
    return Number(base) - Number(tope)
  }
  expect(barras).toHaveLength(6)
  const [ingresoEnero, egresoEnero] = barras
  // El contorno va hacia dentro: 0.75 px menos.
  expect(altura(egresoEnero!) + 0.75).toBeCloseTo((altura(ingresoEnero!) * 2) / 3, 1)
  expect(egresoEnero).toHaveClass('stroke-egreso')
  expect(ingresoEnero).not.toHaveClass('stroke-egreso')
})

test('sin importes, el gráfico explica qué hacer', () => {
  const vacio = calcularBalance({ saldoInicial: 0, conceptos: [] }, meses)
  render(<SeccionGrafico id="g" balance={vacio} meses={meses} moneda="PEN" />)
  expect(screen.getByText('Anota algún importe para ver el gráfico.')).toBeInTheDocument()
})
