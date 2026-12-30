import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { LimiteError } from './LimiteError'

const Roto = () => {
  throw new Error('fallo de prueba')
}

test('un fallo al dibujar muestra un aviso con opción de recargar', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  render(
    <LimiteError>
      <Roto />
    </LimiteError>,
  )
  expect(screen.getByRole('alert')).toHaveTextContent('Algo salió mal')
  expect(screen.getByRole('button', { name: 'Recargar' })).toBeInTheDocument()
})

test('con respaldo, solo se reemplaza la parte que falla', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  render(
    <>
      <p>Lo demás sigue</p>
      <LimiteError respaldo={<p>Sin gráfico</p>}>
        <Roto />
      </LimiteError>
    </>,
  )
  expect(screen.getByText('Lo demás sigue')).toBeInTheDocument()
  expect(screen.getByText('Sin gráfico')).toBeInTheDocument()
})
