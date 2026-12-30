import {
  abrirPlanilla,
  accesible,
  cabeAlAncho,
  celda,
  cifras,
  entrar,
  expect,
  guardado,
  test,
} from './ayudas'

test.use({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true })

test.beforeEach(async ({ page, cuenta }) => {
  await page.goto('/')
  await entrar(page, cuenta)
})

test('S6-CA1: en el teléfono se crea, se anota en 2 meses y se ve el balance', async ({ page }) => {
  await page.getByRole('button', { name: 'Nueva planilla' }).tap()
  await page.getByLabel('Mes de inicio').selectOption('enero')
  await page.getByLabel('Año').fill('2027')
  await page.getByLabel('Cantidad de meses').selectOption('3 meses')
  await page.getByRole('button', { name: 'Crear planilla' }).tap()

  await expect(page.getByLabel('Mes que se muestra')).toHaveValue('2027-01')
  await celda(page, 'Sueldo, enero 2027').fill('3000')
  await celda(page, 'Vivienda, enero 2027').fill('1200.50')
  await expect(cifras(page, 'Balance').first()).toHaveText('1,799.50')
  await expect(celda(page, 'Sueldo, febrero 2027')).toBeHidden()

  await page.getByRole('button', { name: 'Mes siguiente' }).tap()
  await celda(page, 'Vivienda, febrero 2027').fill('2000')
  await expect(celda(page, 'Sueldo, enero 2027')).toBeHidden()
  await expect(cifras(page, 'Balance').first()).toHaveText('−2,000.00')
  await expect(cifras(page, 'Acumulado').first()).toHaveText('−200.50')
  await expect(page.getByRole('region', { name: 'Resumen' })).toContainText('Te faltaS/. 200.50')
  await guardado(page)

  expect(await cabeAlAncho(page)).toBe(true)
  // La tabla tampoco se desplaza de lado.
  const tabla = page.getByRole('table')
  expect(await tabla.evaluate((t) => t.parentElement!.scrollWidth <= t.parentElement!.clientWidth)).toBe(true)
  await page.reload()
  await page.getByLabel('Mes que se muestra').selectOption('febrero 2027')
  await expect(celda(page, 'Vivienda, febrero 2027')).toHaveValue('2,000.00')
})

test('cambiar de mes no pierde un importe por corregir, y el aviso sigue', async ({ page }) => {
  await abrirPlanilla(page)
  await celda(page, 'Sueldo, enero 2027').fill('12x')
  await page.getByRole('button', { name: 'Mes siguiente' }).tap()
  await expect(page.getByRole('alert')).toContainText('Sueldo, enero 2027')
  await page.getByRole('button', { name: 'Mes anterior' }).tap()
  await expect(celda(page, 'Sueldo, enero 2027')).toHaveValue('12x')
})

test('en el teléfono, detalle, copiar y agregar usan el mes que se ve', async ({ page }) => {
  await abrirPlanilla(page)
  await page.getByLabel('Mes que se muestra').selectOption('febrero 2027')
  await celda(page, 'Sueldo, febrero 2027').fill('10')
  await page.getByRole('button', { name: '01/02/2027' }).tap()
  const detalle = page.getByRole('dialog', { name: 'Sueldo · febrero 2027' })
  await detalle.getByRole('button', { name: '+ Agregar línea' }).tap()
  await detalle.getByLabel('Detalle, línea 2').fill('Bono')
  await detalle.getByLabel('Importe, línea 2').fill('5')
  await accesible(page)
  expect(await cabeAlAncho(page)).toBe(true)
  expect((await detalle.getByLabel('Detalle, línea 2').boundingBox())!.width).toBeGreaterThan(120)
  await detalle.getByRole('button', { name: 'Listo' }).tap()

  await page.getByRole('button', { name: 'Acciones de Sueldo' }).tap()
  await page.getByRole('button', { name: 'Copiar febrero 2027 a los meses siguientes' }).tap()
  await page.getByRole('button', { name: 'Mes siguiente' }).tap()
  await expect(celda(page, 'Sueldo, marzo 2027')).toHaveValue('15.00')
  // En el último mes, el botón sigue ahí pero no avanza.
  const siguiente = page.getByRole('button', { name: 'Mes siguiente' })
  await expect(siguiente).toBeDisabled()
  await siguiente.tap({ force: true })
  await expect(page.getByLabel('Mes que se muestra')).toHaveValue('2027-03')
  await page.getByRole('button', { name: '+ Agregar egreso' }).tap()
  await page.keyboard.type('Regalo')
  await expect(celda(page, 'Regalo, marzo 2027')).toBeVisible()
})

test('en el gráfico, el mes tocado se queda a la vista', async ({ page }) => {
  await abrirPlanilla(page, {
    conceptos: [{ tipo: 'INGRESO', nombre: 'Sueldo', montos: [['2027-01-31', '10'], ['2027-03-31', '30']] }],
  })
  await page.getByRole('button', { name: 'Ver gráfico' }).tap()
  const grafico = page.getByRole('slider', { name: 'Gráfico por mes' })
  await expect(grafico).toContainText('Toca un mes')
  const caja = (await grafico.boundingBox())!
  await grafico.tap({ position: { x: caja.width - 30, y: caja.height - 60 } })
  await expect(grafico).toContainText('marzo 2027')
  await expect(grafico).toContainText('AcumuladoS/. 40.00')
  expect(await cabeAlAncho(page)).toBe(true)
})

test('el gráfico de 12 meses cabe en el teléfono sin textos encimados', async ({ page }) => {
  await abrirPlanilla(page, {
    meses: 12,
    conceptos: [{ tipo: 'EGRESO', nombre: 'Casa', montos: [['2027-01-31', '99999999.99'], ['2027-12-31', '1']] }],
  })
  await page.getByRole('button', { name: 'Ver gráfico' }).tap()
  const grafico = page.getByRole('slider', { name: 'Gráfico por mes' })
  await expect(grafico).toContainText('Al final −S/. 100,000,000.99')
  const encimados = await grafico.evaluate((g) => {
    const cajas = Array.from(g.querySelectorAll('text, p'), (t) => {
      const rango = document.createRange()
      rango.selectNodeContents(t)
      return { texto: t.textContent, ...rango.getBoundingClientRect().toJSON() }
    }) as (DOMRect & { texto: string })[]
    const marco = g.getBoundingClientRect()
    const fuera = cajas.filter((c) => c.left < marco.left - 1 || c.right > marco.right + 1)
    const pares = cajas.flatMap((a, i) =>
      cajas
        .slice(i + 1)
        .filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom - 3 && b.top < a.bottom - 3)
        .map((b) => `${a.texto} / ${b.texto}`),
    )
    return [...fuera.map((c) => c.texto), ...pares]
  })
  expect(encimados).toEqual([])
  expect(await cabeAlAncho(page)).toBe(true)
})
