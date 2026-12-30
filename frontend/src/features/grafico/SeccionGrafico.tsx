import { lazy, Suspense } from 'react'
import { LimiteError } from '../../app/LimiteError'
import { Cargando, Esqueleto } from '../../componentes/Avisos'
import type { Balance } from '../../dominio/balance'
import type { Moneda } from '../../dominio/importe'
import type { Mes } from '../../dominio/periodo'

// Se descarga al desplegarlo por primera vez.
const Grafico = lazy(() => import('./Grafico'))

type Props = { id: string; balance: Balance; meses: Mes[]; moneda: Moneda }

export function SeccionGrafico({ id, balance, meses, moneda }: Props) {
  const vacio = [...balance.ingresos, ...balance.egresos, ...balance.acumulado].every((v) => v === 0)
  return (
    <section
      id={id}
      aria-label="Gráfico"
      className="rounded-tarjeta border-borde bg-superficie mb-4 border px-4 py-4"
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
                <Esqueleto className="h-90" />
              </Cargando>
            }
          >
            <Grafico balance={balance} meses={meses} moneda={moneda} />
          </Suspense>
        </LimiteError>
      )}
    </section>
  )
}
