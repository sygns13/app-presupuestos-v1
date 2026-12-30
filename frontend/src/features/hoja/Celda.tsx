import { useId, useRef, type KeyboardEvent } from 'react'
import { fechaPorDefecto, formatearFecha } from '../../dominio/fecha'
import { fijarLinea, leerCelda, type Concepto, type Linea } from '../../dominio/hoja'
import { nuevoId } from '../../dominio/id'
import { mesLargo, type Mes } from '../../dominio/periodo'
import type { AlmacenHoja } from './almacen'
import { useImporte } from './useImporte'

type Props = {
  almacen: AlmacenHoja
  concepto: Concepto
  mes: Mes
  alEnfocar: (mes: Mes) => void
  alAbrirDetalle: (conceptoId: string, mes: Mes) => void
}

export function Celda({ almacen, concepto, mes, alEnfocar, alAbrirDetalle }: Props) {
  const { lineas, total } = leerCelda(concepto, mes)
  const varias = lineas.length > 1
  const etiqueta = `${concepto.nombre || 'Concepto sin nombre'}, ${mesLargo(mes)}`
  const idNota = useId()
  // La línea que se edita se conserva aunque el importe quede vacío un momento.
  const linea = useRef<Linea | null>(null)
  const abrir = () => alAbrirDetalle(concepto.id, mes)

  const { entrada, error } = useImporte({
    valor: lineas.length ? total : null,
    alCambiar: (centimos) => {
      linea.current ??= lineas[0] ?? {
        id: nuevoId(),
        fecha: fechaPorDefecto(mes),
        centimos: 0,
        detalle: '',
      }
      const editada = linea.current
      almacen.cambiar((h) => fijarLinea(h, concepto.id, editada, centimos))
    },
    marcar: (motivo) =>
      almacen.marcar(`${concepto.id}/${mes}`, motivo && `${etiqueta}: ${motivo}`),
  })

  function alPulsar(e: KeyboardEvent<HTMLInputElement>) {
    const escribe = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey
    if ((e.altKey && e.key === 'ArrowDown') || (varias && (escribe || e.key === 'Backspace'))) {
      e.preventDefault()
      return abrir()
    }
    entrada.onKeyDown(e)
  }

  const nota = error
    ? 'No válido'
    : varias
      ? `${lineas.length} líneas`
      : formatearFecha(lineas[0]?.fecha ?? fechaPorDefecto(mes))

  return (
    <td className="border-borde group focus-within:outline-primario border-t border-l p-0 nth-2:border-l-0 focus-within:outline-2 focus-within:-outline-offset-2">
      <input
        {...entrada}
        data-col={mes}
        readOnly={varias}
        aria-label={etiqueta}
        aria-describedby={idNota}
        onFocus={(e) => {
          linea.current = null
          alEnfocar(mes)
          entrada.onFocus(e)
        }}
        onKeyDown={alPulsar}
        onClick={varias ? abrir : undefined}
        className="aria-invalid:text-egreso block h-8 w-full bg-transparent px-2.5 pt-2 text-right tabular-nums outline-none read-only:cursor-pointer"
      />
      {/* Alternativa con ratón a Alt+↓; el teclado no se detiene aquí. */}
      <button
        type="button"
        id={idNota}
        tabIndex={-1}
        onClick={abrir}
        title="Ver detalle (Alt + ↓)"
        className={`block h-5 w-full px-2.5 pb-1 text-right text-xs tabular-nums hover:underline ${
          error
            ? 'text-egreso'
            : `text-texto-suave ${varias ? '' : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100'}`
        }`}
      >
        {nota}
      </button>
    </td>
  )
}
