import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { Dialogo } from '../../componentes/Dialogo'
import { botonPrimario, botonSecundario } from '../../componentes/estilos'
import { fechaPorDefecto, formatearFecha, leerFecha } from '../../dominio/fecha'
import { leerCelda, reemplazarMeses, type Concepto, type Linea } from '../../dominio/hoja'
import { nuevoId } from '../../dominio/id'
import { formatearDinero, formatearImporte, leerImporte, type Moneda } from '../../dominio/importe'
import { mesLargo, type Mes } from '../../dominio/periodo'
import type { AlmacenHoja } from './almacen'
import { useCongelar } from './useAlmacen'

/** Textos en edición. `valida` es lo último correcto: es lo que se guarda. */
type Fila = { id: string; fecha: string; detalle: string; importe: string; valida: Linea | null }
type Errores = { fecha?: string; importe?: string }

const deLinea = (l: Linea): Fila => ({
  id: l.id,
  fecha: formatearFecha(l.fecha),
  detalle: l.detalle,
  importe: formatearImporte(l.centimos),
  valida: l,
})
const enBlanco = (fecha: string): Fila => ({
  id: nuevoId(),
  fecha,
  detalle: '',
  importe: '',
  valida: null,
})

function revisar(f: Fila, mes: Mes): { linea: Linea | null; errores: Errores } {
  const importe = leerImporte(f.importe)
  // Sin importe no hay línea que guardar.
  if (importe.ok && importe.centimos === null) return { linea: null, errores: {} }

  const fecha = leerFecha(f.fecha, mes)
  const errores: Errores = {}
  if (!fecha.ok) errores.fecha = fecha.motivo
  if (!importe.ok) errores.importe = importe.motivo
  else if (importe.centimos === 0) errores.importe = 'Debe ser mayor que 0.'
  if (!fecha.ok || !importe.ok || !importe.centimos) return { linea: f.valida, errores }
  return {
    linea: { id: f.id, fecha: fecha.fecha, centimos: importe.centimos, detalle: f.detalle },
    errores,
  }
}

type Props = {
  almacen: AlmacenHoja
  concepto: Concepto
  mes: Mes
  moneda: Moneda
  /** Ausente en el último mes del periodo. */
  alCopiar?: (() => void) | undefined
  alCerrar: () => void
}

export function DetalleCelda({ almacen, concepto, mes, moneda, alCopiar, alCerrar }: Props) {
  const [filas, setFilas] = useState<Fila[]>(() => {
    const { lineas } = leerCelda(concepto, mes)
    return lineas.length ? lineas.map(deLinea) : [enBlanco(formatearFecha(fechaPorDefecto(mes)))]
  })
  // Los errores se muestran al salir de la fila, no mientras se escribe.
  const [revisadas, setRevisadas] = useState<ReadonlySet<string>>(new Set())
  const cuerpo = useRef<HTMLDivElement>(null)
  const porEnfocar = useRef<string | null>(null)

  useCongelar(almacen)

  useEffect(() => {
    if (!porEnfocar.current) return
    cuerpo.current?.querySelector<HTMLElement>(porEnfocar.current)?.focus()
    porEnfocar.current = null
  }, [filas])

  function actualizar(siguientes: Fila[]) {
    const conValidas = siguientes.map((f) => ({ ...f, valida: revisar(f, mes).linea }))
    setFilas(conValidas)
    const lineas = conValidas.flatMap((f) => (f.valida ? [f.valida] : []))
    almacen.cambiar((h) => reemplazarMeses(h, concepto.id, [mes], lineas))
  }
  const editar = (id: string, cambio: Partial<Fila>) =>
    actualizar(filas.map((f) => (f.id === id ? { ...f, ...cambio } : f)))

  function agregar() {
    const nueva = enBlanco(filas.at(-1)?.fecha ?? formatearFecha(fechaPorDefecto(mes)))
    porEnfocar.current = `[data-fila="${nueva.id}"] [name=detalle]`
    setFilas([...filas, nueva])
  }

  function quitar(i: number) {
    const vecina = filas[i + 1] ?? filas[i - 1]
    porEnfocar.current = vecina ? `[data-fila="${vecina.id}"] [name=importe]` : '[data-agregar]'
    actualizar(filas.toSpliced(i, 1))
  }

  /** Al salir de una fila, muestra sus errores y completa la fecha. */
  function alSalir(e: FocusEvent, f: Fila) {
    if (e.currentTarget.contains(e.relatedTarget)) return
    setRevisadas(new Set(revisadas).add(f.id))
    const fecha = leerFecha(f.fecha, mes)
    if (fecha.ok) setFilas(filas.map((x) => (x.id === f.id ? { ...x, fecha: formatearFecha(fecha.fecha) } : x)))
  }

  /** Con errores no se cierra: lleva al primero. */
  function terminar(despues?: () => void) {
    const mala = filas.find((f) => Object.keys(revisar(f, mes).errores).length)
    if (!mala) {
      alCerrar()
      return despues?.()
    }
    setRevisadas(new Set(filas.map((f) => f.id)))
    const campo = revisar(mala, mes).errores.fecha ? 'fecha' : 'importe'
    cuerpo.current?.querySelector<HTMLElement>(`[data-fila="${mala.id}"] [name=${campo}]`)?.focus()
  }

  function alPulsar(e: KeyboardEvent<HTMLElement>, i: number) {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return
    e.preventDefault()
    if (e.target.name !== 'importe' || !filas[i]?.importe.trim()) return
    const siguiente = filas[i + 1]
    if (!siguiente) return agregar()
    cuerpo.current
      ?.querySelector<HTMLElement>(`[data-fila="${siguiente.id}"] [name=importe]`)
      ?.focus()
  }

  const total = filas.reduce((s, f) => s + (f.valida?.centimos ?? 0), 0)
  const campo =
    'rounded-lg border border-borde-campo bg-superficie h-10 w-full min-w-0 px-2.5 text-base sm:text-sm aria-invalid:border-egreso'

  return (
    <Dialogo
      titulo={`${concepto.nombre || 'Concepto sin nombre'} · ${mesLargo(mes)}`}
      ancho="36rem"
      alCerrar={alCerrar}
    >
      <div ref={cuerpo} className="mt-5">
        <div
          aria-hidden="true"
          className="text-texto-suave hidden grid-cols-[7rem_1fr_7.5rem_2.25rem] gap-2 pb-1.5 text-sm sm:grid"
        >
          <span>Fecha</span>
          <span>Detalle (opcional)</span>
          <span className="text-right">Importe</span>
        </div>
        <ul className="-m-1 max-h-[45dvh] space-y-4 sm:space-y-2 overflow-y-auto p-1">
          {filas.map((f, i) => {
            const errores = revisadas.has(f.id) ? revisar(f, mes).errores : {}
            const mensajes = Object.values(errores)
            const idError = `error-${f.id}`
            const comun = {
              className: campo,
              autoComplete: 'off',
              'aria-describedby': mensajes.length ? idError : undefined,
            }
            return (
              <li
                key={f.id}
                data-fila={f.id}
                aria-label={`Línea ${i + 1}`}
                onBlur={(e) => alSalir(e, f)}
                onKeyDown={(e) => alPulsar(e, i)}
              >
                <div className="grid grid-cols-[7.5rem_1fr] gap-2 sm:grid-cols-[7rem_1fr_7.5rem_2.25rem]">
                  <input
                    {...comun}
                    name="fecha"
                    aria-label={`Fecha, línea ${i + 1}`}
                    aria-invalid={Boolean(errores.fecha)}
                    placeholder="dd/mm/aaaa"
                    maxLength={10}
                    value={f.fecha}
                    onChange={(e) => editar(f.id, { fecha: e.target.value })}
                  />
                  <input
                    {...comun}
                    name="detalle"
                    aria-label={`Detalle, línea ${i + 1}`}
                    placeholder="Detalle"
                    maxLength={200}
                    value={f.detalle}
                    onChange={(e) => editar(f.id, { detalle: e.target.value })}
                  />
                  <input
                    {...comun}
                    {...(i === 0 ? { 'data-foco': true } : {})}
                    name="importe"
                    aria-label={`Importe, línea ${i + 1}`}
                    placeholder="0.00"
                    aria-invalid={Boolean(errores.importe)}
                    inputMode="decimal"
                    className={`${campo} text-right tabular-nums`}
                    value={f.importe}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => editar(f.id, { importe: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => quitar(i)}
                    aria-label={`Quitar línea ${i + 1}`}
                    className="hover:bg-fondo text-texto-suave size-10 justify-self-end rounded-lg sm:w-full"
                  >
                    ✕
                  </button>
                </div>
                {mensajes.length > 0 && (
                  <p id={idError} className="text-egreso mt-1 text-sm">
                    {mensajes.join(' ')}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
        <div className="mt-3 flex items-center justify-between gap-4">
          <button
            type="button"
            data-agregar
            onClick={agregar}
            className="text-primario h-10 text-sm font-medium hover:underline"
          >
            + Agregar línea
          </button>
          <p className="font-semibold tabular-nums">Total {formatearDinero(total, moneda)}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        {alCopiar && (
          <button
            type="button"
            disabled={total === 0}
            onClick={() => terminar(alCopiar)}
            className={botonSecundario}
          >
            Copiar a los meses siguientes
          </button>
        )}
        <button type="button" onClick={() => terminar()} className={botonPrimario}>
          Listo
        </button>
      </div>
    </Dialogo>
  )
}
