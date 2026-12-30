import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { abrirPlanilla, celda, cifras, entrar, expect, guardado, test } from './ayudas'

const resumen = (page: Page) => page.getByRole('region', { name: 'Resumen' })
const MESES = ['enero', 'febrero', 'marzo']

test.beforeEach(async ({ page, cuenta }) => {
  await page.goto('/')
  await entrar(page, cuenta)
})

test('S4-CA2, CA3 y CA5: el ejemplo de producto, anotado a mano', async ({ page }) => {
  await abrirPlanilla(page)
  const anotar = async (concepto: string, importes: string[]) => {
    for (const [i, importe] of importes.entries())
      if (importe) await celda(page, `${concepto}, ${MESES[i]} 2027`).fill(importe)
  }
  await anotar('Sueldo', ['3000', '3000', '3000'])
  await anotar('Otros ingresos', ['', '500', ''])
  await anotar('Vivienda', ['1200', '1200', '1200'])
  await anotar('Alimentación', ['800', '750', '2100'])

  const n = (...valores: string[]) => [...valores, '']
  await expect(cifras(page, 'Total ingresos')).toHaveText(n('3,000.00', '3,500.00', '3,000.00', '9,500.00'))
  await expect(cifras(page, 'Total egresos')).toHaveText(n('2,000.00', '1,950.00', '3,300.00', '7,250.00'))
  await expect(cifras(page, 'Balance')).toHaveText(n('1,000.00', '1,550.00', '−300.00', '2,250.00'))
  await expect(cifras(page, 'Acumulado')).toHaveText(n('1,000.00', '2,550.00', '2,250.00', '2,250.00'))
  await expect(resumen(page)).toContainText('S/. 9,500.00')
  await expect(resumen(page)).toContainText('S/. 7,250.00')
  await expect(resumen(page)).toContainText('Te quedaS/. 2,250.00')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  // Todo cambia al escribir, sin recargar.
  await celda(page, 'Vivienda, enero 2027').fill('5000.50')
  await expect(cifras(page, 'Balance').first()).toHaveText('−2,800.50')
  await expect(resumen(page)).toContainText('Te faltaS/. 1,550.50')
  await page.getByLabel('Saldo inicial').fill('100')
  await expect(resumen(page)).toContainText('Te faltaS/. 1,450.50Incluye saldo inicial de S/. 100.00')
  await guardado(page)

  await page.getByRole('link', { name: '← Mis planillas' }).click()
  const tarjeta = page.getByRole('listitem').filter({ hasText: 'Casa' })
  await expect(tarjeta).toContainText('IngresosS/. 9,500.00EgresosS/. 11,050.50Te faltaS/. 1,450.50')
})

async function pedirPeriodo(page: Page, mes: string, cantidad: string) {
  await page.getByRole('button', { name: 'Cambiar periodo' }).click()
  const dialogo = page.getByRole('dialog')
  await dialogo.getByLabel('Mes de inicio').selectOption(mes)
  await dialogo.getByLabel('Cantidad de meses').selectOption(cantidad)
  await dialogo.getByRole('button', { name: 'Cambiar periodo' }).click()
}

test('S4-CA6 y CA7: ampliar conserva; recortar avisa y elimina solo lo de fuera', async ({ page }) => {
  await abrirPlanilla(page)
  await celda(page, 'Sueldo, enero 2027').fill('1')
  await celda(page, 'Vivienda, febrero 2027').fill('2')
  // Sin esperar el autoguardado: cambiar el periodo guarda primero.
  await celda(page, 'Sueldo, marzo 2027').fill('4')
  await pedirPeriodo(page, 'enero', '4 meses')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByText('ene – abr 2027')).toBeVisible()
  await expect(cifras(page, 'Balance')).toHaveText(['1.00', '−2.00', '4.00', '0.00', '3.00', ''])

  await pedirPeriodo(page, 'febrero', '1 mes')
  const aviso = page.getByRole('dialog', { name: 'Hay importes fuera del nuevo periodo' })
  await expect(aviso).toContainText('feb 2027')
  await expect(aviso).toContainText('enero 2027 y marzo 2027')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await aviso.getByRole('button', { name: 'Volver' }).click()
  await expect(page.getByLabel('Cantidad de meses')).toHaveValue('1')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(cifras(page, 'Balance')).toHaveText(['1.00', '−2.00', '4.00', '0.00', '3.00', ''])

  await pedirPeriodo(page, 'febrero', '1 mes')
  await aviso.getByRole('button', { name: 'Eliminar y cambiar' }).click()
  await expect(aviso).toBeHidden()
  await expect(cifras(page, 'Balance')).toHaveText(['−2.00', '−2.00', ''])
  // La hoja sigue editable con la versión nueva.
  await celda(page, 'Sueldo, febrero 2027').fill('10')
  await guardado(page)
  await page.reload()
  await expect(cifras(page, 'Balance')).toHaveText(['8.00', '8.00', ''])
})

test('si otra pestaña cambia la planilla, el periodo no se cambia a ciegas', async ({ page, context }) => {
  await abrirPlanilla(page)
  const otra = await context.newPage()
  await otra.goto(page.url())
  await celda(otra, 'Sueldo, marzo 2027').fill('5')
  await guardado(otra)

  await pedirPeriodo(page, 'enero', '1 mes')
  await expect(page.getByRole('dialog')).toContainText('cambió en otra pestaña')
  await page.keyboard.press('Escape')
  await expect(celda(page, 'Sueldo, marzo 2027')).toHaveValue('5.00')

  // Cambia justo antes de confirmar: no se elimina nada que no se haya mostrado.
  await pedirPeriodo(page, 'enero', '1 mes')
  await expect(page.getByRole('dialog')).toContainText('los importes de marzo 2027.')
  await celda(otra, 'Sueldo, febrero 2027').fill('7')
  await guardado(otra)
  await page.getByRole('button', { name: 'Eliminar y cambiar' }).click()
  await expect(page.getByRole('dialog')).toContainText('cambió en otra pestaña')
  await expect(page.getByRole('button', { name: 'Eliminar y cambiar' })).toHaveCount(0)
  await page.getByRole('dialog').getByRole('button', { name: 'Cambiar periodo' }).click()
  await expect(page.getByRole('dialog')).toContainText('febrero 2027 y marzo 2027')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(cifras(page, 'Balance')).toHaveText(['0.00', '7.00', '5.00', '12.00', ''])
})

test('S4-CA9: lo enfocado con el teclado nunca queda debajo de lo fijo', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 })
  const lista = (tipo: 'INGRESO' | 'EGRESO') =>
    Array.from({ length: 15 }, (_, i) => ({ tipo, nombre: `${tipo} ${i}`, montos: [] }))
  await abrirPlanilla(page, { meses: 12, conceptos: [...lista('INGRESO'), ...lista('EGRESO')] })
  const alcanzable = () =>
    page.evaluate(() => {
      const campo = document.activeElement!
      const r = campo.getBoundingClientRect()
      const puntos = [r.top + 3, r.bottom - 3].flatMap((y) => [r.left + 3, r.right - 3].map((x) => [x, y]))
      const celda = campo.closest('td')!
      const abajo = celda.getBoundingClientRect().bottom - 4
      const nota = document.elementFromPoint((r.left + r.right) / 2, abajo)
      return (
        celda.contains(nota) &&
        puntos.every(([x, y]) => document.elementFromPoint(x!, y!) === campo)
      )
    })
  const recorrer = async (tecla: string, veces: number) => {
    for (let i = 0; i < veces; i++) {
      await page.keyboard.press(tecla)
      expect(await alcanzable(), `${tecla} ${i + 1}`).toBe(true)
    }
  }
  await celda(page, 'INGRESO 0, enero 2027').focus()
  await recorrer('ArrowDown', 29)
  await expect(celda(page, 'EGRESO 14, enero 2027')).toBeFocused()
  await recorrer('Tab', 11)
  await recorrer('Shift+Tab', 11)
  await recorrer('ArrowUp', 29)
})

test('S4-CA8: 200 conceptos y 5000 importes: escribir se ve en menos de 100 ms', async ({ page }) => {
  const dos = (n: number) => String(n).padStart(2, '0')
  const conceptos = Array.from({ length: 200 }, (_, i) => ({
    tipo: i < 100 ? ('INGRESO' as const) : ('EGRESO' as const),
    nombre: `C${i}`,
    // C0 tiene una línea por mes, para poder escribir en sus celdas.
    montos: Array.from({ length: i ? 25 : 12 }, (_, j): [string, string] => [
      `2027-${dos((j % 12) + 1)}-${dos((j % 28) + 1)}`,
      '10.00',
    ]),
  }))
  await abrirPlanilla(page, { meses: 12, conceptos })
  const tiempos = await celda(page, 'C0, enero 2027').evaluate(async (campo: HTMLInputElement) => {
    const poner = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    campo.focus()
    const tiempos: number[] = []
    for (let i = 1; i <= 15; i++) {
      const inicio = performance.now()
      poner.call(campo, String(i))
      campo.dispatchEvent(new Event('input', { bubbles: true }))
      // Tras el siguiente cuadro ya está pintado.
      await new Promise((listo) => requestAnimationFrame(() => setTimeout(listo)))
      tiempos.push(performance.now() - inicio)
    }
    return tiempos.sort((a, b) => a - b)
  })
  console.log(`S4-CA8: mediana ${tiempos[7]!.toFixed(0)} ms, máximo ${tiempos.at(-1)!.toFixed(0)} ms`)
  await expect(cifras(page, 'Total ingresos').first()).toHaveText(/^2,.*\.00$/)
  expect(tiempos[7]).toBeLessThan(100)
  await guardado(page)
})
