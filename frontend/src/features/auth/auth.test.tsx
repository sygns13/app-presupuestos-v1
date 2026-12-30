import { QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { pedir } from '../../api/cliente'
import { Rutas } from '../../app/Rutas'
import { crearClienteConsultas } from './sesion'

const ana = { username: 'ana', nombre: 'Ana Prueba' }
const error = (estado: number, mensaje: string) => () =>
  Response.json({ codigo: 'X', mensaje }, { status: estado })

type Respuestas = Record<string, () => Response | Promise<Response>>

function abrir(ruta: string, respuestas: Respuestas) {
  const api = { ...respuestas }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const responder = api[url]
      if (!responder) throw new Error(`Sin respuesta para ${url}`)
      return responder()
    }),
  )
  const cliente = crearClienteConsultas()
  render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={[ruta]}>
        <Rutas />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { api, cliente }
}

async function escribirYEntrar(username: string, password: string) {
  fireEvent.change(await screen.findByLabelText('Usuario'), { target: { value: username } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
}

test('S1-CA1: tras entrar vuelve a la ruta que se pidió', async () => {
  abrir('/ruta-rara', {
    '/api/auth/yo': error(401, 'Inicia sesión para continuar.'),
    '/api/auth/login': () => Response.json(ana),
  })
  await escribirYEntrar('ana', 'clave')
  expect(await screen.findByText('No encontramos esta página')).toBeInTheDocument()
  expect(screen.getByText('Ana Prueba')).toBeInTheDocument()
})

test('S1-CA2: muestra el error y vuelve a la contraseña', async () => {
  abrir('/', {
    '/api/auth/yo': error(401, ''),
    '/api/auth/login': error(401, 'Usuario o contraseña incorrectos.'),
  })
  await escribirYEntrar('ana', 'mala')
  expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos.')
  await waitFor(() => expect(screen.getByLabelText('Contraseña')).toHaveFocus())
  expect(screen.queryByText(/Tu sesión venció/)).not.toBeInTheDocument()
})

test('no envía el formulario vacío', async () => {
  abrir('/login', { '/api/auth/yo': error(401, '') })
  await escribirYEntrar('  ', '')
  expect(await screen.findByText('Escribe tu usuario.')).toBeInTheDocument()
  expect(screen.getByText('Escribe tu contraseña.')).toBeInTheDocument()
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('sesión vencida: un 401 en cualquier llamada lleva al login con aviso', async () => {
  const { api, cliente } = abrir('/', { '/api/auth/yo': () => Response.json(ana) })
  await screen.findByRole('heading', { name: 'Mis planillas' })

  api['/api/auth/yo'] = error(401, '')
  api['/api/otra'] = error(401, '')
  await act(() =>
    cliente
      .fetchQuery({ queryKey: ['otra'], queryFn: () => pedir('/otra'), retry: false })
      .catch(() => undefined),
  )
  expect(await screen.findByText(/Tu sesión venció/)).toBeInTheDocument()
})

test('cerrar sesión no muestra el aviso de sesión vencida', async () => {
  const { api, cliente } = abrir('/', { '/api/auth/yo': () => Response.json(ana) })
  await screen.findByRole('heading', { name: 'Mis planillas' })
  cliente.setQueryData(['privado'], 'dato de Ana')

  api['/api/auth/yo'] = error(401, '')
  api['/api/auth/logout'] = () => new Response(null, { status: 204 })
  fireEvent.click(screen.getByText('Cerrar sesión'))
  expect(await screen.findByLabelText('Usuario')).toBeInTheDocument()
  expect(screen.queryByText(/Tu sesión venció/)).not.toBeInTheDocument()
  expect(cliente.getQueryData(['privado'])).toBeUndefined()
})

test.each([
  ['la BD no responde', error(503, 'La base de datos no responde.'), /base de datos no responde/],
  ['responde algo que no es JSON', () => new Response('<html>', { status: 502 }), /servidor no responde/],
  ['no hay red', () => Promise.reject(new TypeError('Failed to fetch')), /No hay conexión/],
])('S0-CA3: avisa si %s', async (_, respuesta, texto) => {
  abrir('/', { '/api/auth/yo': respuesta })
  expect(await screen.findByText(texto)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Sin conexión' })).toBeInTheDocument()
})
