import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { crearUsuario, entrar, expect, test } from './ayudas'

async function crear(page: Page, nombre: string) {
  await page.getByRole('button', { name: 'Nueva planilla' }).click()
  await page.getByLabel('Nombre').fill(nombre)
  await page.getByRole('button', { name: 'Crear planilla' }).click()
  await expect(page.getByRole('heading', { name: nombre, level: 1 })).toBeVisible()
}

async function elegir(page: Page, planilla: string, accion: string) {
  await page.getByRole('button', { name: `Acciones de ${planilla}`, exact: true }).click()
  await page.getByRole('button', { name: accion, exact: true }).click()
}

const accesible = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

test.beforeEach(async ({ page, cuenta }) => {
  await page.goto('/')
  await entrar(page, cuenta)
})

test('S2-CA1 y CA2: del estado vacío a una planilla que cruza el año', async ({ page }) => {
  await expect(page.getByText('Aún no tienes planillas')).toBeVisible()
  await page.getByRole('button', { name: 'Nueva planilla' }).click()
  await page.getByLabel('Nombre').fill('Fin de año')
  await page.getByLabel('Mes de inicio').selectOption('noviembre')
  await page.getByLabel('Año').fill('2026')
  await page.getByLabel('Cantidad de meses').selectOption('4 meses')
  await page.getByLabel('Saldo inicial').fill('-1.200,50')
  await accesible(page)
  await page.getByRole('button', { name: 'Crear planilla' }).click()

  await expect(page).toHaveURL(/\/planillas\/[0-9a-f-]{36}$/)
  await expect(page.getByText('nov 2026 – feb 2027')).toBeVisible()
  await expect(page.getByLabel('Saldo inicial')).toHaveValue('−1,200.50')
  await expect(page.getByLabel('Alimentación, noviembre 2026')).toBeVisible()
  await accesible(page)

  await page.getByRole('link', { name: '← Mis planillas' }).click()
  await expect(page.getByText('nov 2026 – feb 2027')).toBeVisible()
  await accesible(page)
})

test('S2-CA4: renombrar, duplicar y eliminar', async ({ page }) => {
  await crear(page, 'Casa')
  await page.goto('/')

  await elegir(page, 'Casa', 'Renombrar')
  await page.getByLabel('Nombre').fill('Hogar')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.reload()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Hogar'])

  await elegir(page, 'Hogar', 'Duplicar')
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Hogar (copia)', 'Hogar'])

  await elegir(page, 'Hogar', 'Eliminar')
  await expect(page.getByRole('dialog')).toContainText('Se eliminará Hogar con todos')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(2)

  await elegir(page, 'Hogar', 'Eliminar')
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.reload()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Hogar (copia)'])
})

test('S2-CA7: otra persona no ve ni abre la planilla', async ({ page, browser }) => {
  await crear(page, 'Privada')
  const direccion = page.url()

  const otra = await (await browser.newContext()).newPage()
  await otra.goto(direccion)
  await entrar(otra, crearUsuario())
  await expect(otra.getByText('No encontramos esta planilla')).toBeVisible()
  await otra.goto('/')
  await expect(otra.getByText('Aún no tienes planillas')).toBeVisible()
  await otra.context().close()
})

test('en móvil no hay desplazamiento horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await crear(page, `Nombre-larguísimo-sin-espacios-${'x'.repeat(60)}`)
  const cabe = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  expect(await cabe()).toBe(true)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible()
  expect(await cabe()).toBe(true)
  await page.getByRole('button', { name: 'Nueva planilla' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await cabe()).toBe(true)
})
