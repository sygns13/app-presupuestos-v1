import type { Locator, Page } from '@playwright/test'
import { abrirPlanilla, accesible, celda, crearPlanilla, entrar, expect, test } from './ayudas'

for (const [nombre, viewport] of [
  ['escritorio', { width: 1280, height: 800 }],
  ['teléfono', { width: 375, height: 740 }],
] as const) {
  test(`S6-CA2: axe en todas las pantallas y ventanas, en ${nombre}`, async ({ page, cuenta }) => {
    test.slow()
    await page.setViewportSize(viewport)
    const boton = (texto: string) => page.getByRole('button', { name: texto, exact: true })
    const revisar = (paso: string) => test.step(paso, () => accesible(page))
    await page.goto('/')
    await revisar('acceso')
    await entrar(page, cuenta)
    await expect(page.getByText('Aún no tienes planillas')).toBeVisible()
    await revisar('lista vacía')
    await boton('Nueva planilla').click()
    await page.getByLabel('Año').fill('1')
    await boton('Crear planilla').click()
    await revisar('nueva planilla, con error')

    await crearPlanilla(page, { nombre: 'Otra', saldo: '-10' })
    await page.goto('/')
    for (const accion of ['Renombrar', 'Eliminar']) {
      await boton('Acciones de Otra').click()
      if (accion === 'Renombrar') await revisar('menú de la tarjeta')
      await boton(accion).click()
      await revisar(accion)
      await page.keyboard.press('Escape')
    }

    await abrirPlanilla(page, {
      conceptos: [
        { tipo: 'INGRESO', nombre: 'Sueldo', montos: [['2027-01-05', '10'], ['2027-01-05', '20']] },
        { tipo: 'EGRESO', nombre: 'Luz', montos: [['2027-01-05', '50']] },
      ],
    })
    await boton('Ver gráfico').click()
    await expect(page.getByRole('slider')).toBeVisible()
    await celda(page, 'Luz, enero 2027').fill('12x')
    await revisar('hoja con gráfico y error')
    await boton('Acciones de Luz').click()
    await revisar('menú del concepto')
    await boton('Eliminar').click()
    await expect(boton('Deshacer')).toBeVisible()
    await revisar('hoja con sección vacía y aviso de deshacer')
    await boton('2 líneas').click()
    await page.getByLabel('Fecha, línea 1').fill('99')
    await boton('Listo').click()
    await revisar('detalle con error')
    await page.keyboard.press('Escape')
    await boton('Cambiar periodo').click()
    await revisar('cambiar periodo')
    await page.keyboard.press('Escape')
    await expect(page.getByText('✓ Guardado')).toBeVisible()
    await boton('Imprimir').click()
    await page.getByLabel('Incluir detalle por fecha').check()
    await revisar('impresión')
    await page.goto('/no-existe')
    await expect(page.getByText('No encontramos esta página')).toBeVisible()
    await revisar('no encontrada')
  })
}

/** Avanza con la tecla hasta llegar al control, como lo haría una persona. */
async function irA(page: Page, destino: Locator, tecla = 'Tab') {
  for (let i = 0; i < 40; i++) {
    if (await destino.evaluate((e) => e === document.activeElement)) return
    await page.keyboard.press(tecla)
  }
  throw new Error(`No se llega con ${tecla} a ${destino}`)
}

test('S6-CA3: entrar, crear, anotar e imprimir solo con teclado', async ({ page, cuenta }) => {
  await page.addInitScript(() => {
    window.print = () => void (document.documentElement.dataset.impreso = 'sí')
  })
  const teclas = page.keyboard
  const boton = (texto: string) => page.getByRole('button', { name: texto, exact: true })
  await page.goto('/')
  await expect(page.getByLabel('Usuario')).toBeFocused()
  await teclas.type(cuenta.username)
  await teclas.press('Tab')
  await teclas.type(cuenta.clave)
  await teclas.press('Enter')

  await irA(page, boton('Nueva planilla'))
  await teclas.press('Enter')
  await expect(page.getByLabel('Nombre')).toBeFocused()
  await teclas.press('ControlOrMeta+a')
  await teclas.type('Mi casa')
  await teclas.press('Tab')
  await teclas.type('enero')
  await teclas.press('Tab')
  await teclas.press('ControlOrMeta+a')
  await teclas.type('2027')
  await teclas.press('Tab')
  await teclas.type('3')
  await irA(page, boton('Crear planilla'))
  await teclas.press('Enter')

  await expect(page).toHaveTitle('Mi casa · Finanzas personales')
  await expect(page.getByRole('main')).toBeFocused()
  await irA(page, celda(page, 'Sueldo, enero 2027'))
  await teclas.type('3000')
  await teclas.press('ArrowDown')
  await teclas.press('ArrowDown')
  await expect(celda(page, 'Vivienda, enero 2027')).toBeFocused()
  await teclas.press('Alt+ArrowDown')
  await teclas.type('1000')
  await teclas.press('Enter')
  await teclas.type('Garantía')
  await teclas.press('Tab')
  await teclas.type('200')
  await irA(page, boton('Listo'))
  await teclas.press('Enter')
  await expect(celda(page, 'Vivienda, enero 2027')).toBeFocused()
  await expect(page.getByRole('region', { name: 'Resumen' })).toContainText('Te quedaS/. 1,800.00')
  await irA(page, boton('Acciones de Vivienda'))
  await teclas.press('Enter')
  await irA(page, boton('Copiar enero 2027 a los meses siguientes'))
  await teclas.press('Enter')
  await expect(celda(page, 'Vivienda, marzo 2027')).toHaveValue('1,200.00')

  await irA(page, boton('Imprimir'), 'Shift+Tab')
  await teclas.press('Enter')
  await expect(page.getByRole('article')).toContainText('Mi casa')
  await irA(page, boton('Imprimir'))
  await teclas.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('data-impreso', 'sí')
})
