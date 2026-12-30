// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ErrorApi } from '../../api/cliente'
import type { components } from '../../api/schema'
import { agregarConcepto, fijarLinea, type Hoja } from '../../dominio/hoja'
import { AlmacenHoja } from './almacen'

type Planilla = components['schemas']['Planilla']
type Contenido = components['schemas']['PlanillaContenido']

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

const sinRed = () => new ErrorApi(0, 'SIN_CONEXION', 'No hay conexión.')

/** Servidor simulado con control de versión, como el real. */
function servidor() {
  let planilla: Planilla = {
    id: 'p',
    version: 1,
    nombre: 'Casa',
    mes_inicio: '2027-01',
    num_meses: 3,
    moneda: 'PEN',
    saldo_inicial: '0.00',
    actualizada_en: '',
    conceptos: [{ id: 'c', tipo: 'INGRESO', nombre: 'Sueldo', montos: [] }],
  }
  const aplicar = (c: Contenido) => {
    if (c.version !== planilla.version) throw new ErrorApi(409, 'VERSION_DESFASADA', '')
    planilla = { ...planilla, ...structuredClone(c), version: planilla.version + 1 }
    return planilla
  }
  const guardar = vi.fn(async (c: Contenido) => aplicar(c))
  const almacen = new AlmacenHoja(planilla, {
    guardar,
    leer: async () => planilla,
    alGuardar: () => undefined,
  })
  return { almacen, guardar, aplicar, actual: () => planilla }
}

const poner = (centimos: number) => (h: Hoja) =>
  fijarLinea(h, 'c', { id: 'l', fecha: '2027-01-05', centimos: 0, detalle: '' }, centimos)
const importe = (p: Planilla) => p.conceptos[0]!.montos[0]?.importe
const estado = (a: AlmacenHoja) => a.leer().estado.tipo

test('guarda una vez, 800 ms después del último cambio', async () => {
  const { almacen, guardar, actual } = servidor()
  almacen.cambiar(poner(1))
  await vi.advanceTimersByTimeAsync(500)
  almacen.cambiar(poner(120))
  expect(estado(almacen)).toBe('guardando')
  await vi.advanceTimersByTimeAsync(799)
  expect(guardar).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(guardar).toHaveBeenCalledTimes(1)
  expect(importe(actual())).toBe('1.20')
  expect(estado(almacen)).toBe('guardado')
  expect(almacen.pendiente).toBe(false)
})

test('no envía nada si el contenido vuelve a ser el guardado', async () => {
  const { almacen, guardar } = servidor()
  almacen.cambiar(poner(1))
  almacen.cambiar((h) => fijarLinea(h, 'c', h.conceptos[0]!.lineas[0]!, null))
  almacen.cambiar((h) => agregarConcepto(h, 'INGRESO'))
  await vi.advanceTimersByTimeAsync(800)
  expect(guardar).not.toHaveBeenCalled()
  expect(estado(almacen)).toBe('guardado')
})

test('S3-CA8: escribir durante un guardado no pierde cambios ni envía dos a la vez', async () => {
  const { almacen, guardar, aplicar, actual } = servidor()
  let responder = () => {}
  guardar.mockImplementationOnce(async (c) => {
    await new Promise<void>((r) => (responder = r))
    return aplicar(c)
  })
  almacen.cambiar(poner(100))
  await vi.advanceTimersByTimeAsync(800)
  almacen.cambiar(poner(200))
  await vi.advanceTimersByTimeAsync(5000)
  expect(guardar).toHaveBeenCalledTimes(1)

  responder()
  await vi.advanceTimersByTimeAsync(0)
  expect(guardar).toHaveBeenCalledTimes(2)
  expect(guardar.mock.calls[1]![0].version).toBe(2)
  expect(importe(actual())).toBe('2.00')
  expect(almacen.leer().hoja.conceptos[0]!.lineas[0]!.centimos).toBe(200)
  expect(estado(almacen)).toBe('guardado')
})

test('S3-CA9: sin red espera 1, 2, 4… hasta 30 s y al volver guarda lo último', async () => {
  const { almacen, guardar, aplicar, actual } = servidor()
  guardar.mockRejectedValue(sinRed())
  almacen.cambiar(poner(100))
  await vi.advanceTimersByTimeAsync(800)
  expect(estado(almacen)).toBe('reintentando')
  const llamadas: number[] = []
  for (const s of [1, 2, 4, 8, 16, 30, 30]) {
    await vi.advanceTimersByTimeAsync(s * 1000 - 1)
    const antes = guardar.mock.calls.length
    await vi.advanceTimersByTimeAsync(1)
    llamadas.push(guardar.mock.calls.length - antes)
  }
  expect(llamadas).toEqual([1, 1, 1, 1, 1, 1, 1])

  almacen.cambiar(poner(300))
  expect(estado(almacen)).toBe('reintentando')
  guardar.mockReset()
  guardar.mockImplementation(async (c) => aplicar(c))
  expect(await almacen.vaciar()).toBe(true)
  expect(guardar).toHaveBeenCalledTimes(1)
  expect(importe(actual())).toBe('3.00')
})

test('S3-CA10: respuesta perdida tras guardar no es un conflicto', async () => {
  const { almacen, guardar, aplicar, actual } = servidor()
  guardar.mockImplementationOnce(async (c) => {
    aplicar(c)
    throw sinRed()
  })
  almacen.cambiar(poner(100))
  await vi.advanceTimersByTimeAsync(800)
  almacen.cambiar(poner(250)) // sigue escribiendo mientras no hay respuesta
  await vi.advanceTimersByTimeAsync(1000)
  expect(estado(almacen)).toBe('guardado')
  expect(actual().version).toBe(3)
  expect(importe(actual())).toBe('2.50')
})

test('respuesta perdida y vuelta al valor anterior: también se guarda la vuelta', async () => {
  const { almacen, guardar, aplicar, actual } = servidor()
  guardar.mockImplementationOnce(async (c) => {
    aplicar(c)
    throw sinRed()
  })
  almacen.cambiar(poner(100))
  await vi.advanceTimersByTimeAsync(800)
  almacen.cambiar((h) => fijarLinea(h, 'c', h.conceptos[0]!.lineas[0]!, null))
  await vi.advanceTimersByTimeAsync(1000)
  expect(estado(almacen)).toBe('guardado')
  expect(importe(actual())).toBeUndefined()
})

test('S3-CA7: un cambio ajeno es conflicto; no se sobrescribe y se puede recargar', async () => {
  const { almacen, guardar, aplicar, actual } = servidor()
  aplicar({ ...actual(), nombre: 'De otra pestaña' })
  almacen.cambiar(poner(100))
  await vi.advanceTimersByTimeAsync(800)
  expect(estado(almacen)).toBe('conflicto')
  almacen.cambiar(poner(200))
  await vi.advanceTimersByTimeAsync(60_000)
  expect(guardar).toHaveBeenCalledTimes(1)
  expect(actual().nombre).toBe('De otra pestaña')

  await almacen.recargar()
  expect(estado(almacen)).toBe('guardado')
  expect(almacen.leer().hoja.nombre).toBe('De otra pestaña')
  almacen.cambiar(poner(300))
  await vi.advanceTimersByTimeAsync(800)
  expect(importe(actual())).toBe('3.00')
})

test('un rechazo no se repite solo; el siguiente cambio vuelve a intentar', async () => {
  const { almacen, guardar } = servidor()
  guardar.mockRejectedValueOnce(
    new ErrorApi(422, 'X', 'Revisa los datos.', { general: 'Una planilla admite hasta 5000 importes.' }),
  )
  almacen.cambiar(poner(100))
  await vi.advanceTimersByTimeAsync(60_000)
  expect(guardar).toHaveBeenCalledTimes(1)
  expect(almacen.leer().estado).toEqual({
    tipo: 'rechazado',
    mensaje: 'Una planilla admite hasta 5000 importes.',
  })
  almacen.cambiar(poner(200))
  await vi.advanceTimersByTimeAsync(800)
  expect(estado(almacen)).toBe('guardado')
})

test('adopta una versión nueva solo si no hay cambios propios', async () => {
  const { almacen, aplicar, actual } = servidor()
  aplicar({ ...actual(), nombre: 'Nueva' })
  almacen.congelada = true
  almacen.recibir(actual())
  expect(almacen.leer().hoja.nombre).toBe('Casa')
  almacen.congelada = false
  almacen.recibir(actual())
  expect(almacen.leer().hoja.nombre).toBe('Nueva')

  almacen.cambiar(poner(100))
  almacen.recibir({ ...actual(), version: 9, nombre: 'No' })
  expect(almacen.leer().hoja.nombre).toBe('Nueva')
})

test('una celda inválida avisa y no impide guardar el resto', async () => {
  const { almacen, actual } = servidor()
  almacen.marcar('x', 'Sueldo, enero 2027: no válido')
  almacen.cambiar(poner(100))
  await vi.advanceTimersByTimeAsync(800)
  expect(importe(actual())).toBe('1.00')
  expect(almacen.pendiente).toBe(true)
  expect(almacen.leer().avisos).toEqual(['Sueldo, enero 2027: no válido'])
  almacen.marcar('x', null)
  expect(almacen.pendiente).toBe(false)
})

test('S4: cambiar el periodo adopta la hoja, su versión y los meses nuevos', async () => {
  const { almacen, guardar, actual } = servidor()
  const { meses } = almacen.leer()
  almacen.cambiar(poner(100))
  expect(await almacen.vaciar()).toBe(true)
  expect(almacen.leer().meses).toBe(meses)

  await almacen.aplicar(async (version) => ({ ...actual(), version: version + 1, num_meses: 1 }))
  expect(almacen.leer().meses).toEqual(['2027-01'])
  almacen.cambiar(poner(200))
  await vi.advanceTimersByTimeAsync(800)
  expect(guardar.mock.lastCall![0].version).toBe(3)
})

test('S4: si cambiar el periodo falla, la hoja queda igual', async () => {
  const { almacen } = servidor()
  const antes = almacen.leer()
  await expect(almacen.aplicar(() => Promise.reject(sinRed()))).rejects.toThrow()
  expect(almacen.leer()).toBe(antes)
})
