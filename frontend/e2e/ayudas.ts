import AxeBuilder from '@axe-core/playwright'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { expect, test as base, type Page } from '@playwright/test'

export type Cuenta = { username: string; nombre: string; clave: string }

/** Crea un usuario con el comando real, en la API de pruebas. */
export function crearUsuario(): Cuenta {
  const username = `e2e-${randomUUID().slice(0, 8)}`
  const nombre = `Prueba ${username}`
  const salida = execFileSync(
    'docker',
    ['exec', 'finanzas-test-api-1', 'python', '-m', 'app.cli', 'crear-usuario', '--username', username, '--nombre', nombre],
    { encoding: 'utf8' },
  )
  const clave = /^Contraseña: (\S+)/m.exec(salida)?.[1]
  if (!clave) throw new Error('El comando no mostró la contraseña')
  return { username, nombre, clave }
}

export async function entrar(page: Page, cuenta: Cuenta) {
  await page.getByLabel('Usuario').fill(cuenta.username)
  await page.getByLabel('Contraseña', { exact: true }).fill(cuenta.clave)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('button', { name: cuenta.nombre })).toBeVisible()
}

type Monto = [fecha: string, importe: string]
export type DatosPlanilla = {
  nombre?: string
  mes?: string
  moneda?: 'PEN' | 'USD' | 'EUR'
  meses?: number
  saldo?: string
  /** Si se dan, reemplazan a los conceptos sugeridos. */
  conceptos?: { tipo: 'INGRESO' | 'EGRESO'; nombre: string; montos: Monto[] }[]
}

/** Crea una planilla por la API. */
export async function crearPlanilla(page: Page, datos: DatosPlanilla = {}) {
  const nombre = datos.nombre ?? 'Casa'
  const headers = { Origin: new URL(page.url()).origin }
  const r = await page.request.post('/api/planillas', {
    headers,
    data: {
      nombre,
      mes_inicio: datos.mes ?? '2027-01',
      num_meses: datos.meses ?? 3,
      moneda: datos.moneda ?? 'PEN',
      saldo_inicial: datos.saldo ?? '0',
    },
  })
  expect(r.status()).toBe(201)
  const { id } = (await r.json()) as { id: string }
  if (datos.conceptos) {
    const conceptos = datos.conceptos.map(({ montos, ...c }) => ({
      ...c,
      id: randomUUID(),
      montos: montos.map(([fecha, importe]) => ({ id: randomUUID(), fecha, importe })),
    }))
    const data = { version: 1, nombre, saldo_inicial: datos.saldo ?? '0', conceptos }
    expect((await page.request.put(`/api/planillas/${id}`, { headers, data })).status()).toBe(200)
  }
  return id
}

/** Crea una planilla por la API y la abre. */
export async function abrirPlanilla(page: Page, datos: DatosPlanilla = {}) {
  const id = await crearPlanilla(page, datos)
  await page.goto(`/planillas/${id}`)
  const nombre = datos.nombre ?? 'Casa'
  await expect(page.getByRole('heading', { name: nombre, level: 1 })).toBeVisible()
  return id
}

export const celda = (page: Page, nombre: string) =>
  page.getByRole('textbox', { name: nombre, exact: true })
export const guardado = (page: Page) =>
  expect(page.getByRole('status').filter({ hasText: /^✓ Guardado$/ })).toBeVisible()
/** Celdas de una fila de totales: una por mes, el total y la vacía de acciones. */
export const cifras = (page: Page, fila: string) =>
  page.getByRole('row', { name: new RegExp(`^${fila}`) }).getByRole('cell')

/**
 * Sin fallos de accesibilidad, incluido el tamaño mínimo de lo que se pulsa.
 * Un menú abierto tapa a propósito lo que tiene debajo: ahí el tamaño se mide solo en el menú.
 */
export async function accesible(page: Page) {
  const menu = '[popover]:popover-open'
  const conMenu = (await page.locator(menu).count()) > 0
  const reglas = { rules: { 'target-size': { enabled: !conMenu } } }
  const { violations } = await new AxeBuilder({ page }).options(reglas).analyze()
  if (conMenu) {
    const enMenu = new AxeBuilder({ page }).include(menu).withRules('target-size')
    violations.push(...(await enMenu.analyze()).violations)
  }
  expect(violations.map((v) => [v.id, v.nodes.map((n) => n.html.slice(0, 160))])).toEqual([])
}

export const cabeAlAncho = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

export const test = base.extend<{ cuenta: Cuenta; sinFallos: void }>({
  // En todas las pruebas: ni errores de la app ni nada bloqueado por la CSP.
  sinFallos: [
    async ({ context }, usar) => {
      const fallos: string[] = []
      context.on('weberror', (e) => fallos.push(e.error().message))
      context.on('console', (m) => {
        if (m.text().includes('Content Security Policy')) fallos.push(m.text())
      })
      await usar()
      expect(fallos).toEqual([])
    },
    { auto: true },
  ],
  // eslint-disable-next-line no-empty-pattern
  cuenta: async ({}, usar) => usar(crearUsuario()),
})
export { expect }
