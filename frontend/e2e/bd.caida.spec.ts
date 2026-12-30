import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'

// Contenedor propio de las pruebas; nunca el PostgreSQL de uso diario.
const BD = 'finanzas-test-db-1'
const docker = (orden: 'stop' | 'start') => execFileSync('docker', [orden, BD])

test.afterAll(() => {
  docker('start')
})

test('S0-CA3: avisa si cae la BD y se recupera sola', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('API conectada')).toBeVisible()

  docker('stop')
  await expect(page.getByText('La base de datos no responde.')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('heading', { name: 'Finanzas personales' })).toBeVisible()

  docker('start')
  await expect(page.getByText('API conectada')).toBeVisible({ timeout: 20_000 })
})
