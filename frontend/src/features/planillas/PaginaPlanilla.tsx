import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { ErrorApi } from '../../api/cliente'
import { NoEncontrada } from '../../app/NoEncontrada'
import { Cargando, ErrorCarga, Esqueleto } from '../../componentes/Avisos'
import { pagina } from '../../componentes/estilos'
import { desdeApi, formatearDinero } from '../../dominio/importe'
import { describirPeriodo } from '../../dominio/periodo'
import { consultaPlanilla, type Planilla } from './api'

export function PaginaPlanilla() {
  const { id = '' } = useParams()
  const { data, error, refetch } = useQuery(consultaPlanilla(id))

  // 422: el identificador de la dirección no tiene forma válida.
  if (error instanceof ErrorApi && [404, 422].includes(error.estado))
    return <NoEncontrada titulo="No encontramos esta planilla" />
  return (
    <main className={pagina}>
      <Link to="/" className="text-primario text-sm font-medium hover:underline">
        ← Mis planillas
      </Link>
      <div className="mt-3">
        {data ? (
          <Contenido planilla={data} />
        ) : error ? (
          <ErrorCarga titulo="No se pudo abrir la planilla" error={error} alReintentar={refetch} />
        ) : (
          <Cargando>
            <Esqueleto className="h-8 w-64" />
            <Esqueleto className="mt-6 h-72" />
          </Cargando>
        )}
      </div>
    </main>
  )
}

const TITULOS = { INGRESO: 'Ingresos', EGRESO: 'Egresos' } as const

function Contenido({ planilla: p }: { planilla: Planilla }) {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{p.nombre}</h1>
      <p className="text-texto-suave mt-1">
        {describirPeriodo(p.mes_inicio, p.num_meses)} · Saldo inicial{' '}
        {formatearDinero(desdeApi(p.saldo_inicial), p.moneda)}
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {(['INGRESO', 'EGRESO'] as const).map((tipo) => (
          <section
            key={tipo}
            aria-labelledby={tipo}
            className="rounded-tarjeta border-borde bg-superficie border p-5"
          >
            <h2 id={tipo} className="font-semibold">
              {TITULOS[tipo]}
            </h2>
            <ul className="divide-borde mt-2 divide-y">
              {p.conceptos
                .filter((c) => c.tipo === tipo)
                .map((c) => (
                  <li key={c.id} className="py-2.5 wrap-anywhere">
                    {c.nombre}
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
