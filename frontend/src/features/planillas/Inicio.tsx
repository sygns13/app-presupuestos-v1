import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Cargando, ErrorCarga, Esqueleto } from '../../componentes/Avisos'
import { botonPrimario, colorSaldo, pagina } from '../../componentes/estilos'
import { Menu } from '../../componentes/Menu'
import { useTitulo } from '../../componentes/useTitulo'
import { textoQueda } from '../../dominio/balance'
import { desdeApi, formatearDinero } from '../../dominio/importe'
import { describirPeriodo } from '../../dominio/periodo'
import { useImprimir } from '../impresion/useImprimir'
import { ResumenGeneral } from '../resumen/ResumenGeneral'
import { consultaPlanillas, useDuplicarPlanilla, type PlanillaResumen } from './api'
import { EliminarPlanilla, RenombrarPlanilla } from './DialogosPlanilla'
import { NuevaPlanilla } from './NuevaPlanilla'

type Abierto =
  | { tipo: 'nueva' }
  | { tipo: 'renombrar' | 'eliminar'; planilla: PlanillaResumen }
  | null

export function Inicio() {
  useTitulo('Inicio')
  const planillas = useQuery(consultaPlanillas)
  const duplicar = useDuplicarPlanilla()
  const impresion = useImprimir()
  const [abierto, setAbierto] = useState<Abierto>(null)
  const cerrar = () => setAbierto(null)
  const nueva = () => setAbierto({ tipo: 'nueva' })

  return (
    <main tabIndex={-1} className={pagina}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Inicio</h1>
        {Boolean(planillas.data?.length) && (
          <button type="button" onClick={nueva} className={botonPrimario}>
            Nueva planilla
          </button>
        )}
      </div>
      <p role="status" className="sr-only">
        {duplicar.isSuccess && `Se creó ${duplicar.data.nombre}.`}
      </p>
      <p role="alert" className="text-egreso mt-4 empty:hidden">
        {impresion.error ??
          (duplicar.error && `No se pudo duplicar. ${duplicar.error.message}`)}
      </p>

      <div className="mt-6">
        {planillas.data ? (
          planillas.data.length ? (
            <>
              <ResumenGeneral planillas={planillas.data} />
              <h2 className="mt-8 mb-3 text-lg font-semibold">Mis planillas</h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {planillas.data.map((p) => (
                  <Tarjeta
                    key={p.id}
                    planilla={p}
                    alRenombrar={() => setAbierto({ tipo: 'renombrar', planilla: p })}
                    alDuplicar={() => duplicar.mutate(p.id)}
                    alImprimir={() => impresion.imprimir(p.id)}
                    alEliminar={() => setAbierto({ tipo: 'eliminar', planilla: p })}
                  />
                ))}
              </ul>
            </>
          ) : (
            <Vacio alCrear={nueva} />
          )
        ) : planillas.error ? (
          <ErrorCarga
            titulo="No se pudieron cargar tus planillas"
            error={planillas.error}
            alReintentar={() => planillas.refetch()}
          />
        ) : (
          <Cargando>
            <Esqueleto className="mb-8 h-64" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Esqueleto className="h-52" />
              <Esqueleto className="h-52" />
              <Esqueleto className="h-52" />
            </div>
          </Cargando>
        )}
      </div>

      {abierto?.tipo === 'nueva' && <NuevaPlanilla alCerrar={cerrar} />}
      {abierto?.tipo === 'renombrar' && (
        <RenombrarPlanilla planilla={abierto.planilla} alCerrar={cerrar} />
      )}
      {abierto?.tipo === 'eliminar' && (
        <EliminarPlanilla planilla={abierto.planilla} alCerrar={cerrar} />
      )}
    </main>
  )
}

function Vacio({ alCrear }: { alCrear: () => void }) {
  return (
    <div className="rounded-tarjeta border-borde bg-superficie border px-6 py-14 text-center">
      <p className="text-lg font-medium">Aún no tienes planillas</p>
      <p className="text-texto-suave mt-1">Crea la primera para empezar a anotar.</p>
      <button type="button" onClick={alCrear} className={`${botonPrimario} mt-6`}>
        Nueva planilla
      </button>
    </div>
  )
}

type PropsTarjeta = {
  planilla: PlanillaResumen
  alRenombrar: () => void
  alDuplicar: () => void
  alImprimir: () => void
  alEliminar: () => void
}

function Tarjeta({ planilla: p, alRenombrar, alDuplicar, alImprimir, alEliminar }: PropsTarjeta) {
  const ingresos = desdeApi(p.total_ingresos)
  const egresos = desdeApi(p.total_egresos)
  const saldoInicial = desdeApi(p.saldo_inicial)
  const queda = saldoInicial + ingresos - egresos
  return (
    <li className="rounded-tarjeta border-borde bg-superficie hover:border-borde-campo relative border p-5 transition-colors duration-150">
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 text-lg leading-snug font-semibold wrap-anywhere">
          {/* El enlace cubre toda la tarjeta; el menú queda por encima. */}
          <Link to={`/planillas/${p.id}`} className="after:absolute after:inset-0">
            {p.nombre}
          </Link>
        </h3>
        <div className="-mt-1 -mr-2">
          <Menu
            etiqueta={`Acciones de ${p.nombre}`}
            acciones={[
              { texto: 'Renombrar', alElegir: alRenombrar },
              { texto: 'Duplicar', alElegir: alDuplicar },
              { texto: 'Imprimir', alElegir: alImprimir },
              { texto: 'Eliminar', alElegir: alEliminar, peligro: true },
            ]}
          >
            ⋮
          </Menu>
        </div>
      </div>
      <p className="text-texto-suave text-sm">{describirPeriodo(p.mes_inicio, p.num_meses)}</p>
      <dl className="mt-5 space-y-1.5 text-sm">
        {saldoInicial !== 0 && (
          <Fila nombre="Saldo inicial" valor={formatearDinero(saldoInicial, p.moneda)} />
        )}
        <Fila nombre="Ingresos" valor={formatearDinero(ingresos, p.moneda)} />
        <Fila nombre="Egresos" valor={formatearDinero(egresos, p.moneda)} />
        <Fila
          nombre={textoQueda(queda)}
          valor={formatearDinero(Math.abs(queda), p.moneda)}
          className={`border-borde border-t pt-2.5 text-base font-semibold ${colorSaldo(queda)}`}
        />
      </dl>
    </li>
  )
}

function Fila({ nombre, valor, className = '' }: { nombre: string; valor: string; className?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${className}`}>
      <dt className={className ? 'text-texto' : 'text-texto-suave'}>{nombre}</dt>
      <dd className="tabular-nums">{valor}</dd>
    </div>
  )
}
