import { abrirPlanilla, accesible, celda, entrar, expect, test } from './ayudas'

test.beforeEach(async ({ page, cuenta }) => {
  await page.goto('/')
  await entrar(page, cuenta)
})

test('S6-CA5: el gráfico se descarga al desplegarlo y sigue a la hoja', async ({ page }) => {
  const descargas: string[] = []
  page.on('request', (r) => {
    if (/\/Grafico-[^/]+\.js$/.test(r.url())) descargas.push(r.url())
  })
  await abrirPlanilla(page, {
    conceptos: [
      { tipo: 'INGRESO', nombre: 'Sueldo', montos: [['2027-01-31', '3000'], ['2027-02-28', '3000']] },
      { tipo: 'EGRESO', nombre: 'Vivienda', montos: [['2027-01-05', '1200']] },
    ],
  })
  await expect(celda(page, 'Sueldo, enero 2027')).toBeVisible()
  expect(descargas).toHaveLength(0)

  await page.getByRole('button', { name: 'Ver gráfico' }).click()
  const grafico = page.getByRole('slider', { name: 'Gráfico por mes' })
  await expect(grafico).toBeVisible()
  expect(descargas).toHaveLength(1)
  await celda(page, 'Vivienda, febrero 2027').fill('3500')
  await grafico.focus()
  await page.keyboard.press('ArrowRight')
  await expect(grafico).toHaveAttribute(
    'aria-valuetext',
    'febrero 2027: ingresos S/. 3,000.00, egresos S/. 3,500.00, balance −S/. 500.00, acumulado S/. 1,300.00',
  )
  await accesible(page)
  await page.getByRole('button', { name: 'Ocultar gráfico' }).click()
  await expect(grafico).toHaveCount(0)
})

test('si el gráfico no se puede descargar, avisa y la hoja sigue funcionando', async ({ page }) => {
  await page.route('**/Grafico-*.js', (ruta) => ruta.abort())
  await abrirPlanilla(page)
  await celda(page, 'Sueldo, enero 2027').fill('5')
  await page.getByRole('button', { name: 'Ver gráfico' }).click()
  await expect(page.getByText('No se pudo cargar el gráfico.')).toBeVisible()
  await celda(page, 'Sueldo, febrero 2027').fill('7')
  await expect(page.getByRole('region', { name: 'Resumen' })).toContainText('S/. 12.00')
})
