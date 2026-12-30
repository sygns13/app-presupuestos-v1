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

export const test = base.extend<{ cuenta: Cuenta }>({
  // eslint-disable-next-line no-empty-pattern
  cuenta: async ({}, usar) => usar(crearUsuario()),
})
export { expect }
