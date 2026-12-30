import type { ReactNode } from 'react'
import { botonSecundario } from './estilos'

/** Error al cargar una pantalla, con opción de reintentar. */
export function ErrorCarga({ titulo, error, alReintentar }: {
  titulo: string
  error: Error
  alReintentar: () => void
}) {
  return (
    <div role="alert" className="rounded-tarjeta border-borde bg-superficie space-y-3 border p-6">
      <p className="font-medium">{titulo}</p>
      <p className="text-texto-suave">{error.message}</p>
      <button type="button" onClick={alReintentar} className={botonSecundario}>
        Reintentar
      </button>
    </div>
  )
}

/** Bloque gris mientras carga. */
export function Esqueleto({ className = '' }: { className?: string }) {
  return <div className={`rounded-tarjeta bg-borde/60 animate-pulse ${className}`} />
}

export function Cargando({ children }: { children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">Cargando…</span>
      <div aria-hidden="true">{children}</div>
    </div>
  )
}
