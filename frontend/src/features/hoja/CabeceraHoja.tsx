import { useRef, useState } from 'react'
import { campoBase, campoTexto } from '../../componentes/estilos'
import { MONEDAS, type Moneda } from '../../dominio/importe'
import type { AlmacenHoja, Foto } from './almacen'
import { EstadoGuardado } from './EstadoGuardado'
import { useImporte } from './useImporte'

type Props = { almacen: AlmacenHoja; foto: Foto; periodo: string; moneda: Moneda }

export function CabeceraHoja({ almacen, foto, periodo, moneda }: Props) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <Titulo almacen={almacen} nombre={foto.hoja.nombre} />
        <div className="pt-2">
          <EstadoGuardado almacen={almacen} foto={foto} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p className="text-texto-suave">{periodo}</p>
        <SaldoInicial almacen={almacen} centimos={foto.hoja.saldoInicial} moneda={moneda} />
      </div>
    </div>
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
          className="hover:bg-borde/50 text-texto-suave size-9 shrink-0 rounded-lg"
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
