import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { colorSaldo } from '../../componentes/estilos'
import { Menu } from '../../componentes/Menu'
import type { Balance } from '../../dominio/balance'
import {
  agregarConcepto,
  leerCelda,
  MAX_CONCEPTOS,
  moverConcepto,
  totalConcepto,
  type Concepto,
  type Tipo,
} from '../../dominio/hoja'
import { nuevoId } from '../../dominio/id'
import { formatearImporte } from '../../dominio/importe'
import { mesCorto, mesLargo, partesMes, type Mes } from '../../dominio/periodo'
import type { AlmacenHoja } from './almacen'
import { Celda } from './Celda'
import { NombreConcepto } from './NombreConcepto'

const SECCIONES = [
  { tipo: 'INGRESO', titulo: 'Ingresos', agregar: 'Agregar ingreso', color: 'text-ingreso' },
  { tipo: 'EGRESO', titulo: 'Egresos', agregar: 'Agregar egreso', color: 'text-egreso' },
] as const

export type AccionesFila = {
  abrirDetalle: (conceptoId: string, mes: Mes) => void
  copiar: (concepto: Concepto, mes: Mes) => void
  eliminar: (concepto: Concepto) => void
}

type Props = {
  almacen: AlmacenHoja
  conceptos: Concepto[]
  meses: Mes[]
  /** En pantallas angostas, el único mes que se ve; null = todos. */
  mesVisible: Mes | null
  balance: Balance
  acciones: AccionesFila
}

/** Columna Concepto: no se desplaza. */
const fija = 'sticky left-0 z-10 border-r'

export function TablaHoja({
  almacen,
  conceptos,
  meses,
  mesVisible,
  balance,
  acciones,
}: Props) {
  const unMes = mesVisible !== null
  const tabla = useRef<HTMLTableElement>(null)
  const [nuevo, setNuevo] = useState<string | null>(null)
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
          : `[data-tipo=${concepto.tipo}] [data-agregar]`
        acciones.eliminar(concepto)
      },
    }),
    [acciones],
  )

  const visibles = { meses, mesVisible }

  function agregar(tipo: Tipo) {
    if (lleno) return
    const id = nuevoId()
    setNuevo(id)
    almacen.cambiar((h) => agregarConcepto(h, tipo, id))
  }

  /** Enter y flechas: misma columna, fila de arriba o de abajo. Enter no sale de su sección. */
  function navegar(e: KeyboardEvent<HTMLTableElement>) {
    const campo = e.target as HTMLElement
    const { col } = campo.dataset
    const sube = e.key === 'ArrowUp'
    const enter = e.key === 'Enter'
    if (!col || e.altKey || !(sube || enter || e.key === 'ArrowDown')) return
    e.preventDefault()

    const seccion = campo.closest('tbody')!
    const ambito = enter ? seccion : tabla.current!
    const campos = Array.from(ambito.querySelectorAll<HTMLElement>(`[data-col="${col}"]`))
    const destino = campos[campos.indexOf(campo) + (sube ? -1 : 1)]
    if (destino) return destino.focus()
    if (!enter) return
    // Enter en la última fila crea otra, salvo que la última siga en blanco.
    const tipo = seccion.dataset.tipo as Tipo
    const ultima = conceptos.findLast((c) => c.tipo === tipo)
    if (ultima?.nombre || ultima?.lineas.length) agregar(tipo)
  }

  return (
    <div className="rounded-tarjeta border-borde bg-superficie overflow-hidden border">
      {/* scroll-p*: lo enfocado no queda debajo de lo fijo. */}
      <div className="max-h-[75dvh] scroll-pt-12 scroll-pb-22 scroll-pl-37 overflow-auto sm:scroll-pl-53 xl:max-h-[max(26rem,calc(100dvh-16.5rem))]">
        <table
          ref={tabla}
          onKeyDown={navegar}
          className="w-full border-separate border-spacing-0 text-sm"
        >
          <caption className="sr-only">Ingresos, egresos y balance por mes</caption>
          <thead className="sticky top-0 z-20">
            <tr className="*:bg-superficie *:border-borde *:border-b-borde-campo *:border-b *:py-2.5 *:font-medium">
              <th
                scope="col"
                className={`${fija} min-w-36 px-4 text-left sm:min-w-52`}
              >
                Concepto
              </th>
              {meses.map((m) => (
                <th
                  key={m}
                  scope="col"
                  hidden={unMes && m !== mesVisible}
                  className="min-w-33 px-2.5 text-right"
                >
                  <span className="capitalize">{mesCorto(m)}</span>{' '}
                  <span className="text-texto-suave font-normal">{partesMes(m).anio}</span>
                </th>
              ))}
              <th scope="col" hidden={unMes} className="min-w-36 px-3 text-right">
                Total
              </th>
              <th scope="col" className="w-12">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          {SECCIONES.map(({ tipo, titulo, agregar: textoAgregar, color }) => {
            const filas = conceptos.filter((c) => c.tipo === tipo)
            const ingreso = tipo === 'INGRESO'
            return (
                <tbody key={tipo} data-tipo={tipo} aria-labelledby={`seccion-${tipo}`}>
                  <tr>
                    <th
                      id={`seccion-${tipo}`}
                      scope="rowgroup"
                      colSpan={meses.length + 3}
                      className={`border-borde-campo bg-fondo px-4 py-1.5 text-left ${ingreso ? '' : 'border-t'}`}
                    >
                      <span className={`sticky left-4 text-base font-semibold ${color}`}>{titulo}</span>
                    </th>
                  </tr>
                  {filas.map((c, i) => (
                    <Fila
                      key={c.id}
                      almacen={almacen}
                      concepto={c}
                      meses={meses}
                      mesVisible={mesVisible}
                      acciones={deFila}
                      primera={i === 0}
                      ultima={i === filas.length - 1}
                      enfocar={c.id === nuevo}
                    />
                  ))}
                  {filas.length === 0 && (
                    <tr>
                      <td
                        colSpan={meses.length + 3}
                        className="border-borde text-texto-suave border-t px-4 pt-3"
                      >
                        <span className="sticky left-4">Aún no hay {titulo.toLowerCase()}.</span>
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan={meses.length + 3} className="border-borde border-t p-0">
                      <button
                        type="button"
                        data-agregar
                        onClick={() => agregar(tipo)}
                        disabled={lleno}
                        className="text-primario disabled:text-texto-suave sticky left-0 h-9 px-4 font-medium hover:underline"
                      >
                        {lleno ? `Máximo ${MAX_CONCEPTOS} conceptos` : `+ ${textoAgregar}`}
                      </button>
                    </td>
                  </tr>
                  <FilaTotal
                    {...visibles}
                    nombre={`Total ${titulo.toLowerCase()}`}
                    valores={ingreso ? balance.ingresos : balance.egresos}
                    total={ingreso ? balance.totalIngresos : balance.totalEgresos}
                    className="*:border-borde *:bg-superficie *:py-2"
                  />
                </tbody>
            )
          })}
          <tfoot className="sticky bottom-0 z-20">
            <FilaTotal
              {...visibles}
              nombre="Balance"
              valores={balance.balance}
              total={balance.totalBalance}
              conColor
              className="*:border-borde *:border-t-borde-campo *:bg-fondo *:py-2.5"
            />
            <FilaTotal
              {...visibles}
              nombre="Acumulado"
              valores={balance.acumulado}
              total={balance.teQueda}
              conColor
              className="*:border-borde *:bg-fondo *:py-2.5"
            />
          </tfoot>
        </table>
      </div>
    </div>
  )
}

type PropsTotal = {
  meses: Mes[]
  mesVisible: Mes | null
  nombre: string
  valores: number[]
  total: number
  conColor?: boolean
  className: string
}

function FilaTotal({
  meses,
  mesVisible,
  nombre,
  valores,
  total,
  conColor = false,
  className,
}: PropsTotal) {
  const color = (v: number) => (conColor ? colorSaldo(v) : '')
  return (
    <tr className={`font-semibold tabular-nums *:border-t *:text-right ${className}`}>
      <th scope="row" className={`${fija} px-4 text-left!`}>
        {nombre}
      </th>
      {valores.map((v, i) => (
        <td
          key={meses[i]}
          hidden={mesVisible !== null && meses[i] !== mesVisible}
          className={`px-2.5 ${color(v)}`}
        >
          {formatearImporte(v)}
        </td>
      ))}
      <td hidden={mesVisible !== null} className={`px-3 ${color(total)}`}>
        {formatearImporte(total)}
      </td>
      <td />
    </tr>
  )
}

type PropsFila = {
  almacen: AlmacenHoja
  concepto: Concepto
  meses: Mes[]
  mesVisible: Mes | null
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
  mesVisible,
  acciones,
  primera,
  ultima,
  enfocar,
}: PropsFila) {
  const [activo, setActivo] = useState<Mes | null>(null)
  const copiable = (m: Mes) => m !== meses.at(-1) && leerCelda(concepto, m).lineas.length > 0
  // Con un solo mes a la vista, se copia ese.
  const aCopiar = mesVisible
    ? [mesVisible].find(copiable)
    : activo && copiable(activo)
      ? activo
      : meses.find(copiable)
  const mover = (paso: -1 | 1) => almacen.cambiar((h) => moverConcepto(h, concepto.id, paso))
  const total = totalConcepto(concepto)

  return (
    <tr data-concepto={concepto.id}>
      <th scope="row" className={`${fija} border-borde bg-superficie focus-within:outline-primario border-t p-0 text-left font-normal focus-within:outline-2 focus-within:-outline-offset-2`}>
        <NombreConcepto almacen={almacen} concepto={concepto} enfocar={enfocar} />
      </th>
      {meses.map((m) => (
        <Celda
          key={m}
          almacen={almacen}
          concepto={concepto}
          mes={m}
          oculta={mesVisible !== null && m !== mesVisible}
          alEnfocar={setActivo}
          alAbrirDetalle={acciones.abrirDetalle}
        />
      ))}
      <td
        hidden={mesVisible !== null}
        className="border-borde border-t border-l px-3 text-right font-medium tabular-nums"
      >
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
