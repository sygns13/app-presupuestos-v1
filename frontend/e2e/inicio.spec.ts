import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('S0-CA2: la web abre, llega a la API y no da errores', async ({ page }) => {
  const errores: string[] = []
  page.on('console', (m) => {
    // Sin sesión, el navegador anota el 401 de /auth/yo: es lo esperado.
    if (m.type() === 'error' && !m.location().url.endsWith('/api/auth/yo')) errores.push(m.text())
  })
  page.on('pageerror', (e) => errores.push(e.message))

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Finanzas personales' })).toBeVisible()
  expect(await (await page.request.get('/api/salud')).json()).toEqual({ estado: 'ok' })
  expect(errores).toEqual([])
})

test('la pantalla de acceso cumple accesibilidad', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByText('Escribe tu usuario.')).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})
