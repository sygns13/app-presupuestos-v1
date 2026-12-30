import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('S0-CA2: la web muestra que la API está conectada', async ({ page }) => {
  const errores: string[] = []
  page.on('console', (m) => m.type() === 'error' && errores.push(m.text()))
  page.on('pageerror', (e) => errores.push(e.message))

  await page.goto('/')
  await expect(page.getByText('API conectada')).toBeVisible()
  expect(errores).toEqual([])
})

test('S0: la pantalla inicial cumple accesibilidad', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('API conectada')).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})
