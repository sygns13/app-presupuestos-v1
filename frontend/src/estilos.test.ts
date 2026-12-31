// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const leer = (ruta: string) => readFileSync(join(import.meta.dirname, '..', ruta), 'utf8')
const color = Object.fromEntries(
  Array.from(leer('src/estilos.css').matchAll(/--color-([a-z-]+): (#[0-9a-f]{6});/g), (m) => [m[1]!, m[2]!]),
)

function luminancia(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
function contraste(a: string, b: string) {
  const [x, y] = [luminancia(color[a]!), luminancia(color[b]!)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
const bajo = (textos: string[], fondos: string[], minimo: number) =>
  textos.flatMap((t) => fondos.filter((f) => !(contraste(t, f) >= minimo)).map((f) => `${t} / ${f}`))

test('S8-CA1: todos los textos y contornos de campos tienen contraste suficiente', () => {
  const textos = ['texto', 'texto-suave', 'primario', 'primario-fuerte', 'secundario', 'ingreso', 'egreso']
  const fondos = ['superficie', 'fondo', 'primario-suave', 'secundario-suave']
  expect(bajo(textos, fondos, 4.5)).toEqual([])
  expect(bajo(['superficie'], ['primario', 'primario-fuerte', 'egreso', 'texto'], 4.5)).toEqual([])
  expect(bajo(['borde-campo'], ['superficie', 'fondo'], 3)).toEqual([])
})

test('S8-CA2: los colores solo se definen en estilos.css', () => {
  const archivos = readdirSync(import.meta.dirname, { recursive: true, encoding: 'utf8' })
  const sueltos = archivos
    .filter((a) => /\.(tsx?|css)$/.test(a) && !/\.test\.|schema\.d\.ts$|^estilos\.css$/.test(a))
    .filter((a) => /#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch|oklab)a?\(/i.test(leer(join('src', a))))
  expect(archivos.length).toBeGreaterThan(50)
  expect(sueltos).toEqual([])
  const deIcono = leer('public/icono.svg').toLowerCase().match(/#[0-9a-f]{6}/g)
  expect(deIcono).toEqual([color.primario, color.superficie])
  expect(/theme-color" content="(#[0-9a-f]{6})"/i.exec(leer('index.html'))![1]!.toLowerCase()).toBe(color.fondo)
})
