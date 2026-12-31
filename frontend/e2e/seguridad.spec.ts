import { crearPlanilla, entrar, expect, test } from './ayudas'

test('S6-CA7: cabeceras de seguridad en la web, los recursos y la API', async ({ request }) => {
  const html = await (await request.get('/')).text()
  const recurso = /\/assets\/index-[^"]+\.js/.exec(html)![0]
  for (const ruta of ['/', '/planillas/x', recurso, '/assets/no-existe.js', '/api/salud', '/api/planillas']) {
    const h = (await request.get(ruta)).headers()
    expect(h['x-content-type-options'], ruta).toBe('nosniff')
    expect(h['referrer-policy'], ruta).toBe('same-origin')
    expect(h['content-security-policy'], ruta).toContain("default-src 'self'")
    expect(h['content-security-policy'], ruta).toContain("frame-ancestors 'none'")
    expect(h['server'], ruta).toBe('nginx')
  }
  expect((await request.get(recurso)).headers()['cache-control']).toContain('immutable')
  expect((await request.get('/')).headers()['cache-control']).toBe('no-cache')
  // Los datos personales no quedan en ninguna caché.
  expect((await request.get('/api/planillas')).headers()['cache-control']).toBe('no-store')
})

test('la documentación de la API no se publica', async ({ request }) => {
  for (const ruta of ['/api/docs', '/api/docs/oauth2-redirect', '/api/openapi.json'])
    expect((await request.get(ruta)).status(), ruta).toBe(404)
})

test('S6-CA9: el HTML escrito por una persona se muestra como texto en toda la app', async ({
  page,
  cuenta,
}) => {
  const malo = (n: number) => `<img src=x onerror="window.roto=${n}"><script>window.roto=${n}</script>`
  await page.goto('/')
  await entrar(page, cuenta)
  const id = await crearPlanilla(page, {
    nombre: malo(1),
    conceptos: [{ tipo: 'INGRESO', nombre: malo(2), montos: [['2027-01-05', '1'], ['2027-01-06', '2']] }],
  })
  await page.goto('/')
  // En el resumen y en su tarjeta.
  await expect(page.getByRole('link', { name: malo(1) })).toHaveCount(2)
  await page.getByRole('button', { name: `Acciones de ${malo(1)}` }).click()
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText(malo(1))

  await page.goto(`/planillas/${id}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(malo(1))
  await expect(page.getByLabel('Nombre del concepto')).toHaveValue(malo(2))
  await page.getByRole('button', { name: '2 líneas' }).click()
  await expect(page.getByRole('dialog', { name: malo(2) })).toBeVisible()
  await page.getByLabel('Detalle, línea 1').fill(malo(3))
  await page.getByRole('button', { name: 'Listo' }).click()

  await page.getByRole('button', { name: 'Imprimir' }).click()
  await page.getByLabel('Incluir detalle por fecha').check()
  for (const n of [1, 2, 3]) await expect(page.getByRole('article')).toContainText(malo(n))
  await page.goBack()
  await page.getByRole('button', { name: `Acciones de ${malo(2)}` }).click()
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(page.getByText(`Se eliminó ${malo(2)}`)).toBeVisible()
  expect(await page.evaluate(() => 'roto' in window)).toBe(false)
  await expect(page.locator('img[src=x]')).toHaveCount(0)
})

test('S7-CA9: el límite de intentos distingue la IP real que informa el proxy', async ({ request, cuenta }) => {
  const intentar = async (ip: string) => {
    const r = await request.post('/api/auth/login', {
      headers: { Origin: new URL(test.info().project.use.baseURL!).origin, 'X-Forwarded-For': ip },
      data: { username: cuenta.username, password: 'incorrecta' },
    })
    return r.status()
  }
  for (let i = 0; i < 5; i++) expect(await intentar('203.0.113.7')).toBe(401)
  expect(await intentar('203.0.113.7')).toBe(429)
  expect(await intentar('203.0.113.8')).toBe(401)
})
