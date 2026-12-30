import { execFileSync } from 'node:child_process'
import { entrar, expect, test } from './ayudas'

// Contenedor propio de las pruebas; nunca el PostgreSQL de uso diario.
const BD = 'finanzas-test-db-1'
const docker = (orden: 'stop' | 'start') => execFileSync('docker', [orden, BD])

test.afterAll(() => {
  docker('start')
})

test('S0-CA3: avisa si cae la BD y se recupera sola, sin perder la sesión', async ({
  page,
  cuenta,
}) => {
  await page.goto('/')
  await entrar(page, cuenta)

  docker('stop')
  await page.reload()
  await expect(page.getByText('La base de datos no responde.')).toBeVisible({ timeout: 15_000 })

  docker('start')
  await expect(page.getByRole('heading', { name: 'Mis planillas' })).toBeVisible({
    timeout: 20_000,
  })
})
