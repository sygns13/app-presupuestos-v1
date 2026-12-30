import { useRef, useState } from 'react'
import { faltaNombre, renombrarConcepto, type Concepto } from '../../dominio/hoja'
import type { AlmacenHoja } from './almacen'

type Props = { almacen: AlmacenHoja; concepto: Concepto; enfocar: boolean }

export function NombreConcepto({ almacen, concepto, enfocar }: Props) {
  const [texto, setTexto] = useState<string | null>(null)
  const inicial = useRef('')
  const cambiar = (nombre: string) =>
    almacen.cambiar((h) => renombrarConcepto(h, concepto.id, nombre))

  return (
    <input
      type="text"
      data-col="nombre"
      autoFocus={enfocar}
      autoComplete="off"
      maxLength={100}
      placeholder="Escribe un concepto"
      aria-label="Nombre del concepto"
      aria-invalid={faltaNombre(concepto)}
      value={texto ?? concepto.nombre}
      onChange={(e) => {
        if (texto === null) inicial.current = concepto.nombre
        setTexto(e.target.value)
        // Un concepto que ya tenía nombre no se queda sin él: al salir, vuelve.
        if (e.target.value.trim() || !inicial.current) cambiar(e.target.value)
      }}
      onBlur={() => setTexto(null)}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || texto === null) return
        setTexto(null)
        cambiar(inicial.current)
      }}
      className="aria-invalid:placeholder:text-egreso placeholder:text-texto-suave h-12 w-full bg-transparent text-base sm:text-sm px-4 text-ellipsis outline-none"
    />
  )
}
