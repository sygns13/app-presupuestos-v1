import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ErrorApi } from '../../api/cliente'
import { NoEncontrada } from '../../app/NoEncontrada'
import { Cargando, ErrorCarga, Esqueleto } from '../../componentes/Avisos'
import { botonPrimario } from '../../componentes/estilos'
import { Volver } from '../../componentes/Volver'
import { describirPeriodo } from '../../dominio/periodo'
import { consultaSesion } from '../auth/sesion'
import { consultaPlanilla, type Planilla } from '../planillas/api'
import { HojaImpresion } from './HojaImpresion'

export function PaginaImprimir() {
  const { id = '' } = useParams()
  const { data, error, isFetchedAfterMount, refetch } = useQuery(consultaPlanilla(id))

  // 422: el identificador de la dirección no tiene forma válida.
  if (error instanceof ErrorApi && [404, 422].includes(error.estado))
    return <NoEncontrada titulo="No encontramos esta planilla" />
  return (
    <main className="mx-auto max-w-[110rem] px-4 py-6 sm:px-6 print:max-w-none print:p-0">
      {/* Se espera a leerla de nuevo: lo guardado en caché puede ser antiguo. */}
      {data && isFetchedAfterMount && !error ? (
        <Vista planilla={data} />
      ) : (
        <>
          <Volver />
          <div className="mt-3">
            {error ? (
              <ErrorCarga
                titulo="No se pudo abrir la planilla"
                error={error}
                alReintentar={refetch}
              />
            ) : (
              <Cargando>
                <Esqueleto className="mx-auto h-96 max-w-3xl" />
              </Cargando>
            )}
          </div>
        </>
      )}
    </main>
  )
}

function Vista({ planilla }: { planilla: Planilla }) {
  const usuario = useQuery(consultaSesion).data?.usuario?.nombre ?? ''
  const [conVacias, setConVacias] = useState(false)
  const [conDetalle, setConDetalle] = useState(false)

  // El navegador propone el título como nombre del PDF.
  const titulo = `${planilla.nombre} - ${describirPeriodo(planilla.mes_inicio, planilla.num_meses)}`
  useEffect(() => {
    const anterior = document.title
    document.title = titulo
    return () => {
      document.title = anterior
    }
  }, [titulo])

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 print:hidden">
        <Link
          to={`/planillas/${planilla.id}`}
          className="text-primario text-sm font-medium hover:underline"
        >
          ← Volver a la hoja
        </Link>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Casilla
            texto="Incluir filas vacías"
            marcada={conVacias}
            alCambiar={setConVacias}
          />
          <Casilla
            texto="Incluir detalle por fecha"
            marcada={conDetalle}
            alCambiar={setConDetalle}
          />
          <button type="button" onClick={() => window.print()} className={botonPrimario}>
            Imprimir
          </button>
        </div>
      </div>
      <HojaImpresion
        planilla={planilla}
        usuario={usuario}
        conVacias={conVacias}
        conDetalle={conDetalle}
      />
    </>
  )
}

type PropsCasilla = { texto: string; marcada: boolean; alCambiar: (marcada: boolean) => void }

function Casilla({ texto, marcada, alCambiar }: PropsCasilla) {
  return (
    <label className="flex min-h-9 items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={marcada}
        onChange={(e) => alCambiar(e.target.checked)}
        className="accent-primario size-4"
      />
      {texto}
    </label>
  )
}
