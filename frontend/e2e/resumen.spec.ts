import type { Page } from '@playwright/test'
import {
  accesible,
  cabeAlAncho,
  celda,
  crearPlanilla,
  entrar,
  expect,
  guardado,
  test,
  type DatosPlanilla,
} from './ayudas'

// Años lejanos: el que se abre al entrar no depende de la fecha en que corre la prueba.
const FIN_DE_ANIO: DatosPlanilla = {
  nombre: 'Fin de año',
  mes: '2040-11',
  meses: 4,
  saldo: '900',
  conceptos: [
    { tipo: 'INGRESO', nombre: 'Sueldo', montos: [['2040-12-31', '7000'], ['2041-01-01', '6500']] },
    { tipo: 'EGRESO', nombre: 'Luz', montos: [['2040-11-05', '6200'], ['2041-02-28', '7100']] },
  ],
}
const PRESUPUESTO: DatosPlanilla = {
  nombre: 'Presupuesto',
  mes: '2041-03',
  meses: 10,
  conceptos: [
    { tipo: 'INGRESO', nombre: 'Sueldo', montos: [['2041-03-31', '42000']] },
    { tipo: 'EGRESO', nombre: 'Casa', montos: [['2041-04-05', '33500']] },
  ],
}

const resumen = (page: Page) => page.getByRole('region', { name: 'Resumen general' })
const filas = (page: Page) =>
  resumen(page)
    .getByRole('row')
    .evaluateAll((fs) => fs.map((f) => Array.from(f.children, (c) => c.textContent!.replace('▶', ''))))
const total = (page: Page) => resumen(page).getByRole('row', { name: /^Total general/ })

test.beforeEach(async ({ page, cuenta }) => {
  await page.goto('/')
  await entrar(page, cuenta)
})

test('S9-CA3 y CA8: cada importe cuenta en su año, y los años se pliegan con el teclado', async ({ page }) => {
  await expect(page.getByText('Aún no tienes planillas')).toBeVisible()
  await expect(resumen(page)).toHaveCount(0)
  await crearPlanilla(page, FIN_DE_ANIO)
  await crearPlanilla(page, PRESUPUESTO)
  await page.reload()

  await expect(total(page)).toBeVisible()
  await expect(page).toHaveTitle('Inicio · Finanzas personales')
  const anio = resumen(page).getByRole('button', { name: '2040' })
  await expect(anio).toHaveAttribute('aria-expanded', 'false')
  await accesible(page)
  await anio.focus()
  await page.keyboard.press('Enter')
  await expect(anio).toHaveAttribute('aria-expanded', 'true')
  expect(await filas(page)).toEqual([
    ['Periodo', 'Ingresos', 'Egresos', 'Balance'],
    ['2041', '48,500.00', '40,600.00', '7,900.00'],
    ['Presupuesto mar – dic 2041', '42,000.00', '33,500.00', '8,500.00'],
    ['Fin de año ene – feb 2041', '6,500.00', '7,100.00', '−600.00'],
    ['2040', '7,000.00', '6,200.00', '800.00'],
    ['Fin de año nov – dic 2040', '7,000.00', '6,200.00', '800.00'],
    ['Total general', '55,500.00', '46,800.00', '8,700.00'],
  ])
  await expect(resumen(page)).toContainText('Balance generalS/. 8,700.00Ingresos menos egresos, sin saldos')
  await accesible(page)
  await resumen(page).getByRole('link', { name: 'Presupuesto' }).click()
  await expect(page.getByRole('heading', { name: 'Presupuesto', level: 1 })).toBeVisible()
})

test('S9-CA7: el resumen sigue a cada cambio, sin recargar', async ({ page }) => {
  await crearPlanilla(page, PRESUPUESTO)
  await page.reload()
  await expect(total(page)).toContainText('42,000.0033,500.008,500.00')

  // Anotar y volver enseguida.
  await resumen(page).getByRole('link', { name: 'Presupuesto' }).click()
  await celda(page, 'Casa, mayo 2041').fill('500')
  await page.getByRole('link', { name: '← Inicio' }).click()
  await expect(total(page)).toContainText('42,000.0034,000.008,000.00')

  const accion = async (nombre: string) => {
    await page.getByRole('button', { name: 'Acciones de Presupuesto', exact: true }).click()
    await page.getByRole('button', { name: nombre, exact: true }).click()
  }
  await accion('Duplicar')
  await expect(total(page)).toContainText('84,000.0068,000.0016,000.00')
  await expect(resumen(page)).toContainText('Hay planillas con meses en común')
  await accion('Eliminar')
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click()
  await expect(total(page)).toContainText('42,000.0034,000.008,000.00')
  await expect(resumen(page)).not.toContainText('meses en común')

  // Recortar el periodo quita los importes de fuera.
  await resumen(page).getByRole('link', { name: 'Presupuesto (copia)' }).click()
  await page.getByRole('button', { name: 'Cambiar periodo' }).click()
  const dialogo = page.getByRole('dialog')
  await dialogo.getByLabel('Cantidad de meses').selectOption('2 meses')
  await dialogo.getByRole('button', { name: 'Cambiar periodo' }).click()
  await dialogo.getByRole('button', { name: /^Eliminar/ }).click()
  await expect(dialogo).toBeHidden()
  await guardado(page)
  await page.getByRole('link', { name: '← Inicio' }).click()
  await expect(total(page)).toContainText('42,000.0033,500.008,500.00')

  await page.getByRole('button', { name: 'Nueva planilla' }).click()
  await page.getByLabel('Año').fill('2039')
  await page.getByRole('button', { name: 'Crear planilla' }).click()
  await page.getByRole('link', { name: '← Inicio' }).click()
  await expect(resumen(page).getByRole('button', { name: '2039' })).toBeVisible()
})

test('S9-CA14: el gráfico por año se descarga al desplegarlo y dice lo mismo que la tabla', async ({ page }) => {
  const descargas: string[] = []
  page.on('request', (r) => {
    if (/\/Grafico-[^/]+\.js$/.test(r.url())) descargas.push(r.url())
  })
  await crearPlanilla(page, FIN_DE_ANIO)
  await crearPlanilla(page, PRESUPUESTO)
  await page.reload()
  await expect(total(page)).toBeVisible()
  expect(descargas).toHaveLength(0)
  await page.getByRole('button', { name: 'Ver gráfico' }).click()
  const grafico = page.getByRole('slider', { name: 'Gráfico por año' })
  await grafico.focus()
  expect(descargas).toHaveLength(1)
  await expect(grafico).toHaveAttribute(
    'aria-valuetext',
    '2040: ingresos S/. 7,000.00, egresos S/. 6,200.00, balance S/. 800.00',
  )
  await page.keyboard.press('ArrowRight')
  await expect(grafico).toContainText('2041Ingresos')
  await expect(grafico).toHaveAttribute('aria-valuetext', /balance S\/\. 7,900\.00$/)
  await accesible(page)
  await page.getByRole('button', { name: 'Ocultar gráfico' }).click()
  await expect(grafico).toHaveCount(0)
})

for (const [caso, importe, ancho] of [
  ['corrientes', '9999999.98', 375],
  ['máximos', '999999999.99', 375],
  ['máximos en la pantalla más angosta', '999999999.99', 320],
  ['máximos en tableta', '999999999.99', 640],
] as const)
  test(`S9-CA11: con importes ${caso}, nada se corta ni se encima a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 740 })
    await crearPlanilla(page, {
      nombre: `Nombre-largo-${'x'.repeat(60)}`,
      mes: '2040-11',
      meses: 4,
      conceptos: [
        { tipo: 'INGRESO', nombre: 'A', montos: [['2041-01-01', '1']] },
        { tipo: 'EGRESO', nombre: 'B', montos: [['2041-01-01', importe]] },
      ],
    })
    await crearPlanilla(page, { nombre: 'Dólares', moneda: 'USD' })
    await page.reload()
    await expect(total(page).first()).toBeVisible()
    for (const moneda of ['Soles', 'Dólares'])
      await page.getByRole('button', { name: `Ver gráfico de ${moneda}` }).click()
    await expect(page.getByRole('slider')).toBeVisible()
    expect(await cabeAlAncho(page)).toBe(true)
    const mal = await resumen(page).evaluate(async (r) => {
      await document.fonts.ready
      const cajas = Array.from(r.querySelectorAll('dt, dd, td, th > *, svg text')).flatMap((e) => {
        const rango = document.createRange()
        rango.selectNodeContents(e)
        const marco = e.closest('dl > div, table, [role=slider]')!.getBoundingClientRect()
        // Línea por línea: un nombre largo ocupa varias.
        return Array.from(rango.getClientRects())
          .filter((c) => c.width > 1)
          .map((c) => ({ e, texto: e.textContent!, c, fuera: c.left < marco.left || c.right > marco.right }))
      })
      const pares = cajas.flatMap((a, i) =>
        cajas
          .slice(i + 1)
          .filter(({ e, c: b }) => e !== a.e && a.c.left < b.right && b.left < a.c.right && a.c.top < b.bottom - 3 && b.top < a.c.bottom - 3)
          .map((b) => `${a.texto} / ${b.texto}`),
      )
      return [...cajas.filter((c) => c.fuera).map((c) => c.texto), ...pares]
    })
    expect(mal).toEqual([])
    await accesible(page)
  })
