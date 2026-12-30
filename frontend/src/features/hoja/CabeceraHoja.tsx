import { useRef, useState } from 'react'
import { campoBase, campoTexto } from '../../componentes/estilos'
import { Volver } from '../../componentes/Volver'
import type { Balance } from '../../dominio/balance'
import { MONEDAS, type Moneda } from '../../dominio/importe'
import { describirPeriodo } from '../../dominio/periodo'
import type { AlmacenHoja, Foto } from './almacen'
import { EstadoGuardado } from './EstadoGuardado'
import { Resumen } from './Resumen'
import { useImporte } from './useImporte'

type Props = {
  almacen: AlmacenHoja
  foto: Foto
  balance: Balance
  moneda: Moneda
  alCambiarPeriodo: () => void
  alImprimir: () => void
  /** Guardando antes de abrir la impresión. */
  esperando: boolean
  conGrafico: boolean
  alAlternarGrafico: () => void
}

const botonBarra =
  'border-borde-campo bg-superficie hover:bg-fondo h-9 rounded-lg border px-3.5 text-sm font-medium disabled:opacity-60'
const botonLapiz = 'hover:bg-borde/50 text-texto-suave size-9 shrink-0 rounded-lg'

export function CabeceraHoja({
  almacen,
  foto,
  balance,
  moneda,
  alCambiarPeriodo,
  alImprimir,
  esperando,
  conGrafico,
  alAlternarGrafico,
}: Props) {
  const { hoja, meses } = foto
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <Volver />
        {/* En pantallas angostas va en su propia línea: su texto cambia y movería lo demás. */}
        <div className="max-sm:order-last max-sm:w-full sm:ml-auto">
          <EstadoGuardado almacen={almacen} foto={foto} />
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={alAlternarGrafico}
            aria-expanded={conGrafico}
            aria-controls="grafico"
            className={botonBarra}
          >
            {conGrafico ? 'Ocultar gráfico' : 'Ver gráfico'}
          </button>
          <button type="button" onClick={alImprimir} disabled={esperando} className={botonBarra}>
            Imprimir
          </button>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-x-8 gap-y-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0 space-y-2">
          <Titulo almacen={almacen} nombre={hoja.nombre} />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex items-center gap-1">
              <p className="text-texto-suave">{describirPeriodo(meses[0]!, meses.length)}</p>
              <button
                type="button"
                onClick={alCambiarPeriodo}
                aria-label="Cambiar periodo"
                className={botonLapiz}
              >
                ✎
              </button>
            </div>
            <SaldoInicial almacen={almacen} centimos={hoja.saldoInicial} moneda={moneda} />
          </div>
        </div>
        <Resumen balance={balance} saldoInicial={hoja.saldoInicial} moneda={moneda} />
      </div>
    </>
  )
}

function Titulo({ almacen, nombre }: { almacen: AlmacenHoja; nombre: string }) {
  const [texto, setTexto] = useState<string | null>(null)
  const boton = useRef<HTMLButtonElement>(null)

  function cerrar(guardar: boolean) {
    const nuevo = texto?.trim()
    if (guardar && nuevo) almacen.cambiar((h) => (h.nombre === nuevo ? h : { ...h, nombre: nuevo }))
    setTexto(null)
  }

  if (texto === null)
    return (
      <div className="flex min-w-0 items-start gap-1">
        <h1 className="text-2xl leading-9 font-semibold tracking-tight wrap-anywhere">{nombre}</h1>
        <button
          ref={boton}
          type="button"
          onClick={() => setTexto(nombre)}
          aria-label="Cambiar nombre de la planilla"
          className={botonLapiz}
        >
          ✎
        </button>
      </div>
    )
  return (
    <input
      autoFocus
      aria-label="Nombre de la planilla"
      maxLength={100}
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => cerrar(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') cerrar(true)
        if (e.key === 'Escape') cerrar(false)
      }}
      className={`${campoTexto} max-w-md text-xl font-semibold`}
    />
  )
}

type PropsSaldo = { almacen: AlmacenHoja; centimos: number; moneda: Moneda }

function SaldoInicial({ almacen, centimos, moneda }: PropsSaldo) {
  const { entrada, error } = useImporte({
    valor: centimos,
    negativo: true,
    alCambiar: (valor) => almacen.cambiar((h) => ({ ...h, saldoInicial: valor ?? 0 })),
    marcar: (motivo) => almacen.marcar('saldo', motivo && `Saldo inicial: ${motivo}`),
  })
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="saldo-inicial" className="text-texto-suave whitespace-nowrap">
        Saldo inicial
      </label>
      <span aria-hidden="true">{MONEDAS[moneda].simbolo}</span>
      <input
        {...entrada}
        id="saldo-inicial"
        className={`${campoBase} h-9 w-40 text-right tabular-nums`}
        title={error ?? undefined}
      />
    </div>
  )
}
