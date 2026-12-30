// @vitest-environment node
import { expect, test } from 'vitest'
import { formatearMarca, marcasEje } from './grafico'

const textos = (min: number, max: number) => {
  const marcas = marcasEje(min * 100, max * 100)
  return marcas.map((m) => formatearMarca(m, marcas))
}

test('las marcas son redondas, incluyen el 0 y cubren los datos', () => {
  expect(textos(0, 3500)).toEqual(['0', '1,000', '2,000', '3,000', '4,000'])
  expect(textos(-300, 1550)).toEqual(['−500', '0', '500', '1,000', '1,500', '2,000'])
  expect(textos(0, 0.3)).toEqual(['0', '0.1', '0.2', '0.3'])
  expect(textos(0, 0)).toEqual(['0'])
})

test('los importes grandes van en miles o millones, con una sola unidad por eje', () => {
  expect(textos(0, 38_000)).toEqual(['0', '10 mil', '20 mil', '30 mil', '40 mil'])
  expect(textos(-2_500_000, 0)).toEqual(['−3 M', '−2 M', '−1 M', '0'])
})

test('siempre hay entre 2 y 7 marcas y contienen el rango', () => {
  for (const [min, max] of [[-1, 0], [0, 1], [-7, 13], [-99_999_999_999, 1], [0, 19_999_999_999_800]] as const) {
    const marcas = marcasEje(min, max)
    expect(marcas.length).toBeGreaterThanOrEqual(2)
    expect(marcas.length).toBeLessThanOrEqual(7)
    expect(marcas[0]).toBeLessThanOrEqual(min)
    expect(marcas.at(-1)).toBeGreaterThanOrEqual(max)
    expect(marcas).toContain(0)
  }
})
