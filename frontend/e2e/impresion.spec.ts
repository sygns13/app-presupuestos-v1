import type { Page } from '@playwright/test'
import { accesible,
  abrirPlanilla,
  celda,
  cifras,
  crearPlanilla,
  crearUsuario,
  entrar,
  expect,
  guardado,
  test,
  type DatosPlanilla,
} from './ayudas'
import { imprimir, textos, type Pagina } from './pdf'

type Conceptos = NonNullable<DatosPlanilla['conceptos']>
const MARGEN = (12 * 72) / 25.4
const dos = (n: number) => String(n).padStart(2, '0')

/** `n` conceptos, mitad ingresos y mitad egresos, con un importe por mes. */
const lista = (n: number, meses: number, importe: string): Conceptos =>
  Array.from({ length: n }, (_, i) => ({
    tipo: i < n / 2 ? ('INGRESO' as const) : ('EGRESO' as const),
    nombre: `Concepto ${dos(i + 1)}`,
    montos: Array.from({ length: meses }, (_, m): [string, string] => [
      `2027-${dos(m + 1)}-15`,
      importe,
    ]),
  }))

async function abrirImpresion(page: Page, id: string) {
  await page.goto(`/planillas/${id}/imprimir`)
  await expect(page.getByRole('article')).toBeVisible()
}

/** Todo dentro de los márgenes, sin superponerse y con letra de 8 pt o más. */
function revisarPapel(paginas: Pagina[]) {
  for (const { ancho, alto, filas } of paginas)
    for (const fila of filas)
      for (const [i, t] of fila.entries()) {
        expect(t.x, t.texto).toBeGreaterThan(MARGEN - 1)
        expect(t.fin, t.texto).toBeLessThan(ancho - MARGEN + 1)
        expect(t.y, t.texto).toBeGreaterThan(MARGEN - 1)
        expect(t.y, t.texto).toBeLessThan(alto - MARGEN + 1)
        expect(t.letra, t.texto).toBeGreaterThan(7.9)
        if (i) expect(t.x, t.texto).toBeGreaterThanOrEqual(fila[i - 1]!.fin)
      }
}

test.beforeEach(async ({ page, cuenta }) => {
  await page.goto('/')
  await entrar(page, cuenta)
})

test('S5-CA1, CA4 y CA5: lo recién escrito sale impreso, igual que en la hoja y sin botones', async ({
  page,
  cuenta,
}) => {
  await abrirPlanilla(page, {
    saldo: '100',
    conceptos: [
      { tipo: 'INGRESO', nombre: 'Sueldo', montos: [['2027-01-31', '3000'], ['2027-02-28', '3500']] },
      { tipo: 'EGRESO', nombre: 'Vivienda', montos: [['2027-01-05', '1200.50']] },
      { tipo: 'EGRESO', nombre: 'Salud', montos: [] },
    ],
  })
  await celda(page, 'Vivienda, marzo 2027').fill('2100')
  const FILAS = ['Total ingresos', 'Total egresos', 'Balance', 'Acumulado']
  const enHoja = await Promise.all(
    FILAS.map(async (f) => [f, ...(await cifras(page, f).allTextContents()).filter(Boolean)]),
  )
  await page.getByRole('button', { name: 'Imprimir' }).click()
  await expect(page).toHaveURL(/\/imprimir$/)
  await expect(page).toHaveTitle('Casa - ene – mar 2027')
  await accesible(page)

  const paginas = await imprimir(page)
  expect(paginas).toHaveLength(1)
  expect(paginas[0]!.ancho).toBeLessThan(paginas[0]!.alto)
  revisarPapel(paginas)
  const [filas] = textos(paginas)
  expect(filas!.filter((f) => FILAS.includes(f[0]!))).toEqual(enHoja)
  expect(filas).toContainEqual(['Concepto', 'Ene 2027', 'Feb 2027', 'Mar 2027', 'Total'])
  expect(filas).toContainEqual(['Vivienda', '1,200.50', '0.00', '2,100.00', '3,300.50'])

  const todo = filas!.flat().join('\n')
  expect(todo).toContain('Saldo inicial S/. 100.00')
  expect(todo).toContain(`${cuenta.nombre} · Impreso el`)
  expect(todo).not.toMatch(/Imprimir|Incluir|Volver|Mis planillas|Finanzas personales|Salud/)
})

test('S8-CA5: la impresión no lleva fondos ni el color principal', async ({ page }) => {
  await abrirImpresion(page, await crearPlanilla(page, { conceptos: lista(4, 3, '10') }))
  await page.emulateMedia({ media: 'print' })
  const colores = await page.getByRole('article').evaluate((a) => {
    const raiz = getComputedStyle(document.documentElement)
    const muestra = document.body.appendChild(document.createElement('i'))
    muestra.style.color = raiz.getPropertyValue('--color-primario')
    const primario = getComputedStyle(muestra).color
    const estilos = [a, ...a.querySelectorAll('*')].map((e) => getComputedStyle(e))
    return {
      fondos: [...new Set(estilos.map((e) => e.backgroundColor))],
      conPrimario: estilos.filter((e) => [e.color, e.borderBottomColor].includes(primario)).length,
    }
  })
  expect(colores.fondos.filter((f) => !['rgba(0, 0, 0, 0)', 'rgb(255, 255, 255)'].includes(f))).toEqual([])
  expect(colores.conPrimario).toBe(0)
})

test('S5-CA2: 12 meses y 20 conceptos en una sola hoja horizontal', async ({ page }) => {
  const conceptos = lista(20, 12, '12345.67')
  await abrirImpresion(page, await crearPlanilla(page, { meses: 12, conceptos }))
  const paginas = await imprimir(page)
  expect(paginas).toHaveLength(1)
  expect(paginas[0]!.ancho).toBeGreaterThan(paginas[0]!.alto)
  revisarPapel(paginas)
  const [filas] = textos(paginas)
  const [meses] = filas!.filter((f) => f[0] === 'Concepto')
  expect(meses).toHaveLength(14)
  expect(filas!.filter((f) => f[0]!.startsWith('Concepto '))).toEqual(
    conceptos.map((c) => [c.nombre, ...Array(12).fill('12,345.67'), '148,148.04']),
  )
})

test('S5-CA7: los importes máximos no se cortan ni se superponen: van en dos tablas', async ({
  page,
}) => {
  const conceptos = lista(4, 12, '999999999.99').map((c) => ({
    ...c,
    tipo: 'EGRESO' as const,
    nombre: `${c.nombre} ${'larguísimo'.repeat(8)}`,
  }))
  const id = await crearPlanilla(page, { meses: 12, saldo: '-999999999.99', conceptos })
  await abrirImpresion(page, id)
  const paginas = await imprimir(page)
  expect(paginas).toHaveLength(2)
  revisarPapel(paginas)
  const [uno, otro] = textos(paginas)
  const fila = (filas: string[][], nombre: string) => filas.find((f) => f[0] === nombre)!.slice(1)
  expect(fila(uno!, 'Total egresos')).toEqual(Array(6).fill('3,999,999,999.96'))
  expect(fila(otro!, 'Total egresos')).toEqual([
    ...Array(6).fill('3,999,999,999.96'),
    '47,999,999,999.52',
  ])
  expect(fila(otro!, 'Acumulado').at(-1)).toBe('−48,999,999,999.51')
  expect(fila(uno!, 'Concepto').concat(fila(otro!, 'Concepto'))).toHaveLength(13)
})

test('S5-CA3: 60 conceptos en varias hojas, con los meses en cada una', async ({ page }) => {
  const conceptos = lista(60, 12, '10.00')
  await abrirImpresion(page, await crearPlanilla(page, { meses: 12, conceptos }))
  const paginas = await imprimir(page)
  expect(paginas.length).toBeGreaterThan(1)
  revisarPapel(paginas)
  const hojas = textos(paginas)
  for (const filas of hojas) {
    const meses = filas.filter((f) => f[0] === 'Concepto')
    expect(meses).toHaveLength(1)
    expect(meses[0]).toHaveLength(14)
  }
  const nombres = hojas.flat().filter((f) => f[0]!.startsWith('Concepto '))
  expect(nombres.map((f) => f[0])).toEqual(conceptos.map((c) => c.nombre))
  expect(nombres.every((f) => f.length === 14)).toBe(true)
})

test('ningún salto de hoja separa títulos, totales ni balance de sus filas', async ({ page }) => {
  test.slow()
  // Con cada cantidad, el salto cae en una fila distinta.
  for (let n = 24; n <= 38; n++) {
    const id = await crearPlanilla(page, { meses: 5, conceptos: lista(n, 5, '10.00') })
    await abrirImpresion(page, id)
    for (const filas of textos(await imprimir(page))) {
      const nombres = filas.map((f) => f[0]!)
      const cuerpo = nombres.slice(nombres.indexOf('Concepto') + 1)
      const contexto = `${n} conceptos: ${cuerpo.join(', ')}`
      expect(cuerpo.at(-1), contexto).not.toMatch(/^(INGRESOS|EGRESOS|Balance)$/)
      expect(cuerpo[0], contexto).not.toMatch(/^(Total|Acumulado)/)
      expect(cuerpo.includes('Balance'), contexto).toBe(cuerpo.includes('Acumulado'))
    }
  }
})

test('S5-CA8: el detalle por fecha suma lo mismo que los totales', async ({ page }) => {
  const conceptos: Conceptos = [
    ...lista(10, 3, '10.10'),
    { tipo: 'INGRESO', nombre: 'Ventas', montos: [['2027-01-05', '0.10'], ['2027-01-05', '0.20']] },
  ]
  await abrirImpresion(page, await crearPlanilla(page, { conceptos }))
  await page.getByLabel('Incluir detalle por fecha').check()
  await accesible(page)
  const paginas = await imprimir(page)
  revisarPapel(paginas)
  const filas = textos(paginas).flat()
  const lineas = filas.filter((f) => /^\d\d\/\d\d\/\d{4}$/.test(f[0]!))
  expect(lineas).toHaveLength(32)
  const clave = (f: string[]) => f[0]!.split('/').reverse().join('')
  expect(lineas.map(clave)).toEqual(lineas.map(clave).sort())
  const suma = (tipo: string) =>
    lineas
      .filter((f) => f.includes(tipo))
      .reduce((s, f) => s + Math.round(Number(f.at(-1)) * 100), 0)
  const total = (nombre: string) =>
    Math.round(Number(filas.find((f) => f[0] === nombre)!.at(-1)) * 100)
  expect([suma('Ingreso'), suma('Egreso')]).toEqual([15180, 15150])
  expect([total('Total ingresos'), total('Total egresos')]).toEqual([15180, 15150])
})

test('sin poder guardar, avisa y no abre la impresión', async ({ page, context }) => {
  await abrirPlanilla(page)
  const aviso = page.getByRole('alert').filter({ hasText: 'No se abrió la impresión' })
  await context.setOffline(true)
  await celda(page, 'Sueldo, enero 2027').fill('100')
  await page.getByRole('button', { name: 'Imprimir' }).click()
  await expect(aviso).toBeVisible()
  await context.setOffline(false)
  await guardado(page)
  await expect(aviso).toHaveCount(0)
  await celda(page, 'Sueldo, enero 2027').fill('12x')
  await page.getByRole('button', { name: 'Imprimir' }).click()
  await expect(aviso).toContainText('Sueldo, enero 2027')
  await expect(page).not.toHaveURL(/imprimir/)
})

test('desde Mis planillas se imprime y se vuelve a la hoja', async ({ page }) => {
  await crearPlanilla(page, { nombre: 'Casa' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Acciones de Casa' }).click()
  await page.getByRole('button', { name: 'Imprimir' }).click()
  await expect(page.getByRole('article')).toContainText('Casa')
  await page.getByRole('link', { name: '← Volver a la hoja' }).click()
  await expect(page.getByLabel('Saldo inicial')).toBeVisible()
  await expect(page).toHaveTitle('Casa · Finanzas personales')
})

test('S5-CA6: la impresión de otra persona no se abre', async ({ page, browser }) => {
  const id = await crearPlanilla(page)
  const otra = await (await browser.newContext()).newPage()
  await otra.goto(`/planillas/${id}/imprimir`)
  await entrar(otra, crearUsuario())
  await expect(otra.getByText('No encontramos esta planilla')).toBeVisible()
  await otra.context().close()
})
