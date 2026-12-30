import AxeBuilder from '@axe-core/playwright'
import { entrar, expect, test } from './ayudas'

test('S1-CA1 y CA4: entrar, recargar y salir', async ({ page, cuenta }) => {
  await page.goto('/')
  await entrar(page, cuenta)
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('heading', { name: 'Mis planillas' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Mis planillas' })).toBeVisible()

  await page.getByRole('button', { name: cuenta.nombre }).click()
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page).toHaveURL('/login')

  await page.goto('/')
  await expect(page).toHaveURL('/login')
  await expect(page.getByLabel('Usuario')).toBeVisible()
})

test('S1-CA2: credenciales incorrectas', async ({ page, cuenta }) => {
  await page.goto('/login')
  await page.getByLabel('Usuario').fill(cuenta.username)
  await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert')).toHaveText('Usuario o contraseña incorrectos.')
  await expect(page).toHaveURL('/login')
})

test('S1: sesión cerrada en otro lado avisa y vuelve a la misma ruta', async ({ page, cuenta }) => {
  await page.goto('/')
  await entrar(page, cuenta)
  await page.goto('/una-ruta?x=1')
  await expect(page.getByText('No encontramos esta página')).toBeVisible()

  await page.context().clearCookies()
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByText(/Tu sesión venció/)).toBeVisible()
  await entrar(page, cuenta)
  await expect(page).toHaveURL('/una-ruta?x=1')
})
