import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { Inicio } from './Inicio'

function abrir(respuesta: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(respuesta))
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Inicio />
    </QueryClientProvider>,
  )
}

test('S0-CA2: muestra que la API está conectada', async () => {
  abrir(async () => Response.json({ estado: 'ok' }))
  expect(await screen.findByText('API conectada')).toBeInTheDocument()
})

test('S0-CA3: muestra el mensaje de la API si la BD no responde', async () => {
  abrir(async () =>
    Response.json(
      { codigo: 'BD_NO_DISPONIBLE', mensaje: 'La base de datos no responde.' },
      { status: 503 },
    ),
  )
  expect(await screen.findByText(/La base de datos no responde/)).toBeInTheDocument()
})

test('S0-CA3: tolera un error que no es JSON', async () => {
  abrir(async () => new Response('<html>Bad Gateway</html>', { status: 502 }))
  expect(await screen.findByText(/El servidor no responde/)).toBeInTheDocument()
})

test('S0-CA3: tolera la falta de red', async () => {
  abrir(async () => {
    throw new TypeError('Failed to fetch')
  })
  expect(await screen.findByText(/No hay conexión con el servidor/)).toBeInTheDocument()
})
