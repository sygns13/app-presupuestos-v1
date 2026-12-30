import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import {
  abrirPlanilla,
  celda,
  cifras,
  crearUsuario,
  entrar,
  expect,
  guardado,
  test,
} from './ayudas'

const ingresos = (page: Page) => page.getByRole('rowgroup', { name: 'Ingresos' })
const conceptos = (page: Page) => ingresos(page).getByLabel('Nombre del concepto')
const totales = (page: Page) => cifras(page, 'Total ingresos')
const nombres = (page: Page) =>
  conceptos(page).evaluateAll((campos) => campos.map((c) => (c as HTMLInputElement).value))

const centroAbajo = async (campo: Locator): Promise<[number, number]> => {
  const r = (await campo.boundingBox())!
  return [r.x + r.width / 2, r.y + r.height - 4]
}

test.beforeEach(async ({ page, cuenta }) => {
  await page.goto('/')
  await entrar(page, cuenta)
})

test('S3-CA1: anotar en tres meses, guardar y recargar', async ({ page }) => {
  await abrirPlanilla(page)
  await celda(page, 'Sueldo, enero 2027').fill('3000')
  await celda(page, 'Sueldo, febrero 2027').fill('3,000.50')
  await celda(page, 'Otros ingresos, marzo 2027').fill('0,75')
  await expect(page.getByText('Guardando…')).toBeVisible()
  await guardado(page)
  await expect(totales(page).nth(3)).toHaveText('6,001.25')

  await page.reload()
  await expect(celda(page, 'Sueldo, enero 2027')).toHaveValue('3,000.00')
  await expect(celda(page, 'Sueldo, febrero 2027')).toHaveValue('3,000.50')
  await expect(celda(page, 'Otros ingresos, marzo 2027')).toHaveValue('0.75')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('S3-CA3: solo con teclado', async ({ page }) => {
  await abrirPlanilla(page)
  const enero = celda(page, 'Sueldo, enero 2027')
  await enero.focus()
  await page.keyboard.type('100')
  await page.keyboard.press('Tab')
  await expect(celda(page, 'Sueldo, febrero 2027')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(enero).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(celda(page, 'Otros ingresos, enero 2027')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(enero).toBeFocused()

  await page.keyboard.type('999') // reemplaza lo seleccionado
  await expect(enero).toHaveValue('999')
  await page.keyboard.press('Escape')
  await expect(enero).toHaveValue('100.00')

  // Enter en la última fila crea otra y lleva a su nombre; en blanco, no crea más.
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(conceptos(page)).toHaveCount(3)
  await expect(conceptos(page).last()).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(conceptos(page)).toHaveCount(3)
  await page.keyboard.type('Regalo')
  await page.keyboard.press('Tab')
  await page.keyboard.type('50')
  await guardado(page)
  await page.reload()
  await expect(celda(page, 'Regalo, enero 2027')).toHaveValue('50.00')
})

test('clic en una celda selecciona su valor para reemplazarlo', async ({ page }) => {
  await abrirPlanilla(page)
  const enero = celda(page, 'Sueldo, enero 2027')
  await enero.fill('100')
  await celda(page, 'Sueldo, febrero 2027').click()
  await enero.click()
  await page.keyboard.type('7')
  await expect(enero).toHaveValue('7')
})

test('el aviso de celda inválida no hace perder el clic siguiente', async ({ page }) => {
  await abrirPlanilla(page)
  await celda(page, 'Sueldo, enero 2027').fill('12x')
  await page.getByRole('button', { name: 'Acciones de Otros ingresos' }).click()
  await expect(page.getByRole('alert')).toContainText('Sueldo, enero 2027: Escribe solo números')
  await expect(page.getByRole('button', { name: 'Subir' })).toBeVisible()
  await page.keyboard.press('Escape')
  await celda(page, 'Sueldo, enero 2027').press('Escape')
  await expect(page.getByRole('alert')).toBeEmpty()
  await guardado(page)
})

test('clic y doble clic en cualquier parte de la celda editan; la fecha abre el detalle', async ({ page }) => {
  await abrirPlanilla(page)
  const enero = celda(page, 'Sueldo, enero 2027')
  await page.mouse.click(...(await centroAbajo(enero)))
  await page.keyboard.type('5')
  await expect(enero).toHaveValue('5')
  await celda(page, 'Sueldo, marzo 2027').click()
  await page.mouse.dblclick(...(await centroAbajo(enero)))
  await expect(enero).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: '01/01/2027' }).click()
  await expect(page.getByRole('dialog', { name: 'Sueldo · enero 2027' })).toBeVisible()
})

test('S3-CA5: copiar a los meses siguientes, y deshacer', async ({ page }) => {
  await abrirPlanilla(page, { meses: 4 })
  await celda(page, 'Sueldo, marzo 2027').fill('1')
  await celda(page, 'Sueldo, febrero 2027').fill('250')
  await page.getByRole('button', { name: 'Acciones de Sueldo' }).click()
  await page.getByRole('button', { name: 'Copiar febrero 2027 a los meses siguientes' }).click()
  await expect(totales(page)).toHaveText(['0.00', '250.00', '250.00', '250.00', '750.00', ''])
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(totales(page)).toHaveText(['0.00', '250.00', '1.00', '0.00', '251.00', ''])
  await guardado(page)
  await page.reload()
  await expect(totales(page)).toHaveText(['0.00', '250.00', '1.00', '0.00', '251.00', ''])
})

test('S3-CA6: eliminar, deshacer y reordenar', async ({ page }) => {
  await abrirPlanilla(page)
  await celda(page, 'Sueldo, enero 2027').fill('10')
  await page.getByRole('button', { name: 'Acciones de Sueldo' }).click()
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click()
  expect(await nombres(page)).toEqual(['Otros ingresos'])
  await expect(conceptos(page)).toBeFocused()
  await page.getByRole('button', { name: 'Deshacer' }).click()
  expect(await nombres(page)).toEqual(['Sueldo', 'Otros ingresos'])
  await expect(celda(page, 'Sueldo, enero 2027')).toHaveValue('10.00')

  await page.getByRole('button', { name: 'Acciones de Sueldo' }).click()
  await page.getByRole('button', { name: 'Bajar' }).click()
  await guardado(page)
  await page.reload()
  await expect(conceptos(page).first()).toBeVisible()
  expect(await nombres(page)).toEqual(['Otros ingresos', 'Sueldo'])
})

test('S3-CA7: con dos pestañas, la segunda no sobrescribe', async ({ page, context }) => {
  await abrirPlanilla(page)
  const otra = await context.newPage()
  await otra.goto(page.url())
  await expect(celda(otra, 'Sueldo, enero 2027')).toBeVisible()

  await celda(page, 'Sueldo, enero 2027').fill('100')
  await guardado(page)
  await celda(otra, 'Sueldo, enero 2027').fill('999')
  await expect(otra.getByText('Esta planilla cambió en otra pestaña.')).toBeVisible()
  await otra.getByRole('button', { name: 'Cargar la última versión' }).click()
  await guardado(otra)
  await expect(celda(otra, 'Sueldo, enero 2027')).toHaveValue('100.00')
})

test('S3-CA9: sin red avisa, y al volver guarda solo', async ({ page, context }) => {
  await abrirPlanilla(page)
  await context.setOffline(true)
  await celda(page, 'Sueldo, enero 2027').fill('100')
  await expect(page.getByText('Sin guardar. Reintentando…')).toBeVisible()
  await celda(page, 'Sueldo, febrero 2027').fill('200')
  await context.setOffline(false)
  await guardado(page)
  await page.reload()
  await expect(totales(page)).toHaveText(['100.00', '200.00', '0.00', '300.00', ''])
})

test('salir enseguida también guarda', async ({ page }) => {
  await abrirPlanilla(page)
  await celda(page, 'Sueldo, enero 2027').fill('123.45')
  await page.getByRole('link', { name: '← Mis planillas' }).click()
  await expect(page.getByText('S/. 123.45').first()).toBeVisible()
})

test('S3-CA13: varias líneas el mismo día y otra en otro día', async ({ page }) => {
  await abrirPlanilla(page)
  const enero = celda(page, 'Sueldo, enero 2027')
  await enero.focus()
  await page.keyboard.press('Alt+ArrowDown')
  await expect(page.getByLabel('Importe, línea 1')).toBeFocused()
  await page.keyboard.type('1500')
  await page.getByLabel('Fecha, línea 1').fill('15')
  await page.getByLabel('Detalle, línea 1').fill('Quincena')
  await page.getByLabel('Importe, línea 1').press('Enter')
  await page.keyboard.type('Bono')
  await page.keyboard.press('Tab')
  await page.keyboard.type('200')
  await page.keyboard.press('Enter')
  await page.getByLabel('Fecha, línea 3').fill('31/01/2027')
  await page.getByLabel('Importe, línea 3').fill('1500')
  await expect(page.getByText('Total S/. 3,200.00')).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: 'Listo' }).click()
  await expect(enero).toBeFocused()
  await expect(enero).toHaveValue('3,200.00')
  await guardado(page)

  await page.reload()
  await expect(enero).toHaveValue('3,200.00')
  await page.getByRole('button', { name: '3 líneas' }).click()
  const lineas = page.getByRole('dialog').getByRole('textbox')
  const valores = await lineas.evaluateAll((c) => c.map((x) => (x as HTMLInputElement).value))
  expect(valores).toEqual([
    ...['15/01/2027', 'Quincena', '1,500.00'],
    ...['15/01/2027', 'Bono', '200.00'],
    ...['31/01/2027', '', '1,500.00'],
  ])
})

test('nombre y saldo inicial se editan en la hoja', async ({ page }) => {
  await abrirPlanilla(page)
  await page.getByRole('button', { name: 'Cambiar nombre de la planilla' }).click()
  await page.keyboard.type('Hogar')
  await page.keyboard.press('Enter')
  await page.getByLabel('Saldo inicial').fill('-50')
  await guardado(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Hogar', level: 1 })).toBeVisible()
  await expect(page.getByLabel('Saldo inicial')).toHaveValue('−50.00')
})

for (const timezoneId of ['America/Lima', 'Pacific/Kiritimati']) {
  test(`S3-CA16: las fechas no cambian de día en ${timezoneId}`, async ({ browser }) => {
    const page = await (await browser.newContext({ timezoneId })).newPage()
    await page.goto('/')
    await entrar(page, crearUsuario())
    const hoy = await page.evaluate(() => {
      const d = new Date()
      const dos = (n: number) => String(n).padStart(2, '0')
      return { mes: `${d.getFullYear()}-${dos(d.getMonth() + 1)}`, dia: dos(d.getDate()) }
    })
    await abrirPlanilla(page, { mes: hoy.mes, meses: 1 })
    const sueldo = page.locator('[data-col]:not([data-col=nombre])').first()
    const fecha = `${hoy.dia}/${hoy.mes.slice(5)}/${hoy.mes.slice(0, 4)}`
    await sueldo.fill('5')
    await guardado(page)
    await page.reload()
    await sueldo.press('Alt+ArrowDown')
    await expect(page.getByLabel('Fecha, línea 1')).toHaveValue(fecha)
    await page.getByLabel('Fecha, línea 1').fill('1')
    await page.getByRole('button', { name: 'Listo' }).click()
    await guardado(page)
    await page.reload()
    await sueldo.press('Alt+ArrowDown')
    await expect(page.getByLabel('Fecha, línea 1')).toHaveValue(`01${fecha.slice(2)}`)
    await page.context().close()
  })
}
