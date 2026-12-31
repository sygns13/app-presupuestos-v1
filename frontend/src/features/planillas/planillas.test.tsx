import { onlineManager, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeAll, expect, test, vi } from 'vitest'
import { Rutas } from '../../app/Rutas'
import { crearClienteConsultas } from '../auth/sesion'
import type { Planilla, PlanillaResumen } from './api'

beforeAll(() => {
  // jsdom no implementa las ventanas modales.
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false
  }
})

const resumen: PlanillaResumen = {
  id: 'p1',
  nombre: 'Casa',
  mes_inicio: '2026-11',
  num_meses: 4,
  moneda: 'PEN',
  saldo_inicial: '0.00',
  total_ingresos: '1000.00',
  total_egresos: '1200.50',
  por_anio: [
    { anio: 2026, total_ingresos: '1000.00', total_egresos: '0.00' },
    { anio: 2027, total_ingresos: '0.00', total_egresos: '1200.50' },
  ],
  actualizada_en: '2026-12-30T00:00:00Z',
}
const completa: Planilla = {
  id: 'p1',
  version: 7,
  nombre: 'Casa',
  mes_inicio: '2026-11',
  num_meses: 4,
  moneda: 'PEN',
  saldo_inicial: '10.00',
  actualizada_en: '2026-12-30T00:00:00Z',
  conceptos: [
    {
      id: 'c1',
      tipo: 'EGRESO',
      nombre: 'Luz',
      montos: [{ id: 'm1', fecha: '2026-11-05', importe: '1200.50', detalle: null }],
    },
  ],
}

type Peticion = { metodo: string; ruta: string; cuerpo: unknown }

function abrir(ruta: string, responder: (p: Peticion) => Response) {
  const peticiones: Peticion[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, o?: RequestInit) => {
      if (url === '/api/auth/yo') return Response.json({ username: 'ana', nombre: 'Ana' })
      const p = {
        metodo: o?.method ?? 'GET',
        ruta: url.replace('/api', ''),
        cuerpo: o?.body ? JSON.parse(o.body as string) : undefined,
      }
      peticiones.push(p)
      return responder(p)
    }),
  )
  render(
    <QueryClientProvider client={crearClienteConsultas()}>
      <MemoryRouter initialEntries={[ruta]}>
        <Rutas />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return peticiones
}

const error = (estado: number, mensaje: string) =>
  Response.json({ codigo: 'X', mensaje }, { status: estado })
const escribir = (etiqueta: string, value: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } })

test('la tarjeta muestra periodo, totales y lo que falta', async () => {
  abrir('/', () => Response.json([resumen]))
  const tarjeta = (await screen.findByRole('heading', { name: 'Casa' })).closest('li')!
  expect(tarjeta).toHaveTextContent('nov 2026 – feb 2027')
  expect(tarjeta).toHaveTextContent('IngresosS/. 1,000.00')
  expect(tarjeta).toHaveTextContent('EgresosS/. 1,200.50')
  expect(tarjeta).toHaveTextContent('Te faltaS/. 200.50')
  expect(tarjeta).not.toHaveTextContent('Saldo inicial')
})

test('la tarjeta suma el saldo inicial a lo que queda', async () => {
  abrir('/', () => Response.json([{ ...resumen, saldo_inicial: '300.00' }]))
  const tarjeta = (await screen.findByRole('heading', { name: 'Casa' })).closest('li')!
  expect(tarjeta).toHaveTextContent('Saldo inicialS/. 300.00')
  expect(tarjeta).toHaveTextContent('Te quedaS/. 99.50')
})

test('S2-CA3: el formulario señala nombre, año y saldo incorrectos sin llamar a la API', async () => {
  const peticiones = abrir('/', () => Response.json([]))
  fireEvent.click(await screen.findByRole('button', { name: 'Nueva planilla' }))
  escribir('Nombre', '   ')
  escribir('Año', '1890')
  escribir('Saldo inicial', 'abc')
  fireEvent.click(screen.getByRole('button', { name: 'Crear planilla' }))

  expect(await screen.findByText('Escribe un nombre.')).toBeInTheDocument()
  expect(screen.getByText('Escribe un año entre 2000 y 2099.')).toBeInTheDocument()
  expect(screen.getByText(/solo números/)).toBeInTheDocument()
  expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription('Escribe un nombre.')
  expect(peticiones).toHaveLength(1)
})

test('crear envía los datos en el formato de la API y abre la planilla', async () => {
  const peticiones = abrir('/', (p) =>
    p.metodo === 'POST' ? Response.json(completa, { status: 201 }) : Response.json([]),
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Nueva planilla' }))
  escribir('Nombre', '  Viaje   al sur ')
  escribir('Mes de inicio', '11')
  escribir('Año', '2026')
  escribir('Cantidad de meses', '4')
  escribir('Saldo inicial', '-1,200.5')
  expect(await screen.findByText('Periodo: nov 2026 – feb 2027')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Crear planilla' }))

  expect(await screen.findByDisplayValue('Luz')).toBeInTheDocument()
  expect(peticiones.find((p) => p.metodo === 'POST')?.cuerpo).toEqual({
    nombre: 'Viaje al sur',
    mes_inicio: '2026-11',
    num_meses: 4,
    moneda: 'PEN',
    saldo_inicial: '-1200.50',
  })
})

test('S2-CA4: renombrar conserva conceptos, importes y saldo', async () => {
  const peticiones = abrir('/', (p) =>
    p.ruta === '/planillas' ? Response.json([resumen]) : Response.json(completa),
  )
  fireEvent.click(await screen.findByText('Renombrar'))
  const dialogo = screen.getByRole('dialog', { name: 'Renombrar planilla' })
  fireEvent.change(within(dialogo).getByLabelText('Nombre'), { target: { value: 'Hogar' } })
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Guardar' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(peticiones.find((p) => p.metodo === 'PUT')?.cuerpo).toEqual({
    version: 7,
    nombre: 'Hogar',
    saldo_inicial: '10.00',
    conceptos: completa.conceptos,
  })
})

test('si eliminar falla, el aviso queda en la ventana', async () => {
  abrir('/', (p) =>
    p.metodo === 'DELETE'
      ? error(503, 'La base de datos no responde.')
      : Response.json([resumen]),
  )
  fireEvent.click(await screen.findByText('Eliminar'))
  const dialogo = screen.getByRole('dialog', { name: 'Eliminar planilla' })
  expect(dialogo).toHaveTextContent('Se eliminará Casa')
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Eliminar' }))
  expect(await within(dialogo).findByText('La base de datos no responde.')).toBeInTheDocument()
})

test('si la lista falla, se puede reintentar', async () => {
  let falla = true
  abrir('/', () => (falla ? error(400, 'Petición no válida.') : Response.json([])))
  expect(await screen.findByText('No se pudieron cargar tus planillas')).toBeInTheDocument()
  falla = false
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
  expect(await screen.findByText('Aún no tienes planillas')).toBeInTheDocument()
})

test.each([404, 422])('planilla con respuesta %d: no encontrada', async (estado) => {
  abrir('/planillas/x', () => error(estado, ''))
  expect(await screen.findByText('No encontramos esta planilla')).toBeInTheDocument()
})

test('con el equipo sin red, la app local sigue cargando y guardando', async () => {
  onlineManager.setOnline(false)
  try {
    const peticiones = abrir('/', (p) =>
      p.metodo === 'DELETE' ? new Response(null, { status: 204 }) : Response.json([resumen]),
    )
    fireEvent.click(await screen.findByText('Eliminar'))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(peticiones.some((p) => p.metodo === 'DELETE')).toBe(true)
  } finally {
    onlineManager.setOnline(true)
  }
})
