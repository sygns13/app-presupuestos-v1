import { lazy, Suspense } from 'react'
import { LimiteError } from '../../app/LimiteError'
import { Cargando, Esqueleto } from '../../componentes/Avisos'
import type { PropsGrafico } from './Grafico'

// Se descarga al desplegarlo por primera vez.
const Grafico = lazy(() => import('./Grafico'))


type Props = PropsGrafico & {
  id: string
  /** Si hay más de un gráfico en la pantalla, cada uno necesita el suyo. */
  nombre?: string
}

export function SeccionGrafico({ id, nombre = 'Gráfico', columnas, por, moneda }: Props) {
  const vacio = columnas.every((c) => !c.ingresos && !c.egresos && !c.acumulado)
  return (
    <section
      id={id}
      aria-label={nombre}
      className="rounded-tarjeta border-borde bg-superficie border px-4 py-4"
    >
      {vacio ? (
        <p className="text-texto-suave">Anota algún importe para ver el gráfico.</p>
      ) : (
        <LimiteError
          respaldo={
            <p role="alert">
              No se pudo cargar el gráfico. Recarga la página para intentarlo de nuevo.
            </p>
          }
        >
          <Suspense
            fallback={
              <Cargando>
                <Esqueleto className={por === 'mes' ? 'h-90' : 'h-54'} />
              </Cargando>
            }
          >
            <Grafico columnas={columnas} por={por} moneda={moneda} />
          </Suspense>
        </LimiteError>
      )}
    </section>
  )
}
