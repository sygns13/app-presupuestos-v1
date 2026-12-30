import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Menu } from '../../componentes/Menu'
import {
  agregarConcepto,
  leerCelda,
  MAX_CONCEPTOS,
  moverConcepto,
  totalConcepto,
  totalMes,
  type Concepto,
  type Tipo,
} from '../../dominio/hoja'
import { nuevoId } from '../../dominio/id'
import { formatearImporte } from '../../dominio/importe'
import { mesCorto, mesLargo, partesMes, type Mes } from '../../dominio/periodo'
import type { AlmacenHoja } from './almacen'
import { Celda } from './Celda'
import { NombreConcepto } from './NombreConcepto'

const TEXTOS = {
  INGRESO: { titulo: 'Ingresos', agregar: 'Agregar ingreso', total: 'Total ingresos' },
  EGRESO: { titulo: 'Egresos', agregar: 'Agregar egreso', total: 'Total egresos' },
} as const

export type AccionesFila = {
  abrirDetalle: (conceptoId: string, mes: Mes) => void
  copiar: (concepto: Concepto, mes: Mes) => void
  eliminar: (concepto: Concepto) => void
}

type Props = {
  almacen: AlmacenHoja
  tipo: Tipo
  /** Todos los de la hoja; aquí se muestran los de `tipo`. */
  conceptos: Concepto[]
  meses: Mes[]
  acciones: AccionesFila
}

const fijaIzquierda = 'sticky left-0 z-10 bg-superficie border-r'

export function TablaConceptos({ almacen, tipo, conceptos, meses, acciones }: Props) {
  const tabla = useRef<HTMLTableElement>(null)
  const [nuevo, setNuevo] = useState<string | null>(null)
  const filas = conceptos.filter((c) => c.tipo === tipo)
  const textos = TEXTOS[tipo]
  const lleno = conceptos.length >= MAX_CONCEPTOS

  // Al eliminar una fila, el foco pasa a la vecina en vez de perderse.
  const porEnfocar = useRef<string | null>(null)
  useEffect(() => {
    if (!porEnfocar.current) return
    tabla.current?.querySelector<HTMLElement>(porEnfocar.current)?.focus()
    porEnfocar.current = null
  }, [conceptos])
  const deFila = useMemo<AccionesFila>(
    () => ({
      ...acciones,
      eliminar: (concepto) => {
        const fila = tabla.current?.querySelector(`[data-concepto="${concepto.id}"]`)
        const vecina = [fila?.nextElementSibling, fila?.previousElementSibling]
          .map((f) => f?.getAttribute('data-concepto'))
          .find(Boolean)
        porEnfocar.current = vecina
          ? `[data-concepto="${vecina}"] [data-col=nombre]`
          : '[data-agregar]'
        acciones.eliminar(concepto)
      },
    }),
    [acciones],
  )

  function agregar() {
    if (lleno) return
    const id = nuevoId()
    setNuevo(id)
    almacen.cambiar((h) => agregarConcepto(h, tipo, id))
  }

  /** Enter y flechas: misma columna, fila de arriba o de abajo. */
  function navegar(e: KeyboardEvent<HTMLTableElement>) {
    const campo = e.target as HTMLElement
    const { col } = campo.dataset
    const sube = e.key === 'ArrowUp'
    if (!col || e.altKey || !(sube || e.key === 'ArrowDown' || e.key === 'Enter')) return
    e.preventDefault()

    const campos = Array.from(tabla.current!.querySelectorAll<HTMLElement>(`[data-col="${col}"]`))
    const i = campos.indexOf(campo)
    const destino = campos[i + (sube ? -1 : 1)]
    if (destino) return destino.focus()
    // Enter en la última fila crea otra, salvo que la última siga en blanco.
    const ultima = filas.at(-1)
    if (e.key === 'Enter' && (ultima?.nombre || ultima?.lineas.length)) agregar()
  }

  return (
    <div className="rounded-tarjeta border-borde bg-superficie overflow-hidden border">
      <div className="max-h-[70dvh] overflow-auto">
        <table
          ref={tabla}
          onKeyDown={navegar}
          className="w-full border-separate border-spacing-0 text-sm"
        >
          <caption className="sr-only">{textos.titulo} por concepto y mes</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="bg-superficie border-borde sticky top-0 left-0 z-20 min-w-36 border-r px-4 sm:min-w-52 py-2.5 text-left text-base font-semibold"
              >
                {textos.titulo}
              </th>
              {meses.map((m) => (
                <th
                  key={m}
                  scope="col"
                  className="bg-superficie sticky top-0 z-10 min-w-33 px-2.5 py-2.5 text-right font-medium"
                >
                  <span className="capitalize">{mesCorto(m)}</span>{' '}
                  <span className="text-texto-suave font-normal">{partesMes(m).anio}</span>
                </th>
              ))}
              <th
                scope="col"
                className="bg-superficie sticky top-0 z-10 min-w-36 px-3 py-2.5 text-right font-medium"
              >
                Total
              </th>
              <th scope="col" className="bg-superficie sticky top-0 z-10 w-12">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filas.map((c, i) => (
              <Fila
                key={c.id}
                almacen={almacen}
                concepto={c}
                meses={meses}
                acciones={deFila}
                primera={i === 0}
                ultima={i === filas.length - 1}
                enfocar={c.id === nuevo}
              />
            ))}
            <tr>
              <td colSpan={meses.length + 3} className="border-borde border-t p-0">
                <button
                  type="button"
                  data-agregar
                  onClick={agregar}
                  disabled={lleno}
                  className="text-primario disabled:text-texto-suave sticky left-0 h-11 px-4 font-medium hover:underline"
                >
                  {lleno ? `Máximo ${MAX_CONCEPTOS} conceptos` : `+ ${textos.agregar}`}
                </button>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr className="font-semibold tabular-nums">
              <th
                scope="row"
                className="border-borde-campo bg-fondo sticky bottom-0 left-0 z-20 border-t px-4 py-3 text-left"
              >
                {textos.total}
              </th>
              {meses.map((m) => (
                <td
                  key={m}
                  className="border-borde-campo bg-fondo sticky bottom-0 z-10 border-t px-2.5 py-3 text-right"
                >
                  {formatearImporte(totalMes(filas, m))}
                </td>
              ))}
              <td className="border-borde-campo bg-fondo sticky bottom-0 z-10 border-t px-3 py-3 text-right">
                {formatearImporte(filas.reduce((s, c) => s + totalConcepto(c), 0))}
              </td>
              <td className="border-borde-campo bg-fondo sticky bottom-0 z-10 border-t" />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

type PropsFila = {
  almacen: AlmacenHoja
  concepto: Concepto
  meses: Mes[]
  acciones: AccionesFila
  primera: boolean
  ultima: boolean
  enfocar: boolean
}

/** Solo se vuelve a dibujar la fila que cambia. */
const Fila = memo(function Fila({
  almacen,
  concepto,
  meses,
  acciones,
  primera,
  ultima,
  enfocar,
}: PropsFila) {
  const [activo, setActivo] = useState<Mes | null>(null)
  const copiable = (m: Mes) => m !== meses.at(-1) && leerCelda(concepto, m).lineas.length > 0
  const aCopiar = activo && copiable(activo) ? activo : meses.find(copiable)
  const mover = (paso: -1 | 1) => almacen.cambiar((h) => moverConcepto(h, concepto.id, paso))
  const total = totalConcepto(concepto)

  return (
    <tr data-concepto={concepto.id}>
      <th scope="row" className={`${fijaIzquierda} border-borde focus-within:outline-primario border-t p-0 text-left font-normal focus-within:outline-2 focus-within:-outline-offset-2`}>
        <NombreConcepto almacen={almacen} concepto={concepto} enfocar={enfocar} />
      </th>
      {meses.map((m) => (
        <Celda
          key={m}
          almacen={almacen}
          concepto={concepto}
          mes={m}
          alEnfocar={setActivo}
          alAbrirDetalle={acciones.abrirDetalle}
        />
      ))}
      <td className="border-borde border-t border-l px-3 text-right font-medium tabular-nums">
        {formatearImporte(total)}
      </td>
      <td className="border-borde border-t px-1">
        <Menu
          etiqueta={`Acciones de ${concepto.nombre || 'concepto sin nombre'}`}
          acciones={[
            {
              texto: aCopiar
                ? `Copiar ${mesLargo(aCopiar)} a los meses siguientes`
                : 'Copiar a los meses siguientes',
              alElegir: () => aCopiar && acciones.copiar(concepto, aCopiar),
              inactiva: !aCopiar,
            },
            { texto: 'Subir', alElegir: () => mover(-1), inactiva: primera },
            { texto: 'Bajar', alElegir: () => mover(1), inactiva: ultima },
            { texto: 'Eliminar', alElegir: () => acciones.eliminar(concepto), peligro: true },
          ]}
        >
          ⋮
        </Menu>
      </td>
    </tr>
  )
})
