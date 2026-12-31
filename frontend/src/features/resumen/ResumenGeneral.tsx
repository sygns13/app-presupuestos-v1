import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Cifra } from '../../componentes/Cifra'
import { botonBarra, colorSaldo, enlace } from '../../componentes/estilos'
import { columnasPorAnio } from '../../dominio/grafico'
import { formatearDinero, formatearImporte, MONEDAS } from '../../dominio/importe'
import { mesActual, partesMes } from '../../dominio/periodo'
import { resumir, type Cifras, type ResumenMoneda } from '../../dominio/resumen'
import { SeccionGrafico } from '../grafico/SeccionGrafico'
import type { PlanillaResumen } from '../planillas/api'

/** Desde aquí, los tres importes ya no caben en una línea del teléfono. En céntimos. */
const IMPORTE_LARGO = 1_000_000_000

/** Totales de todas las planillas, por año y periodo. Un bloque por moneda. */
export function ResumenGeneral({ planillas }: { planillas: PlanillaResumen[] }) {
  const monedas = useMemo(() => resumir(planillas), [planillas])
  const titulo = (
    <h2 id="resumen-general" className="text-lg font-semibold">
      Resumen general
    </h2>
  )
  return (
    <section aria-labelledby="resumen-general" className="space-y-6">
      {monedas.length === 1 ? (
        <Bloque resumen={monedas[0]!} titulo={titulo} />
      ) : (
        <>
          {titulo}
          {monedas.map((r) => (
            <Bloque
              key={r.moneda}
              resumen={r}
              titulo={<h3 className="font-semibold">{MONEDAS[r.moneda].nombre}</h3>}
              nombre={MONEDAS[r.moneda].nombre}
            />
          ))}
        </>
      )}
    </section>
  )
}

type PropsBloque = {
  resumen: ResumenMoneda
  titulo: ReactNode
  /** Distingue los bloques cuando hay varias monedas. */
  nombre?: string
}

function Bloque({ resumen, titulo, nombre }: PropsBloque) {
  const { moneda, anios, ingresos, egresos, conSaldoInicial, mesesEnComun } = resumen
  const [conGrafico, setConGrafico] = useState(false)
  const idGrafico = `grafico-${moneda}`
  const balance = ingresos - egresos
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {titulo}
        <button
          type="button"
          onClick={() => setConGrafico(!conGrafico)}
          aria-expanded={conGrafico}
          aria-controls={idGrafico}
          className={botonBarra}
        >
          {conGrafico ? 'Ocultar gráfico' : 'Ver gráfico'}
          {nombre && (
            <>
              {' '}
              <span className="sr-only">de {nombre}</span>
            </>
          )}
        </button>
      </div>
      {/* Un importe que no cabe baja a su propia línea; nunca se corta. */}
      <dl className="mt-3 flex flex-wrap gap-3 *:min-w-min *:flex-1 *:basis-[calc(50%-0.375rem)] sm:*:basis-0 [&_dd:first-of-type]:whitespace-nowrap">
        <Cifra nombre="Ingresos" valor={formatearDinero(ingresos, moneda)} />
        <Cifra nombre="Egresos" valor={formatearDinero(egresos, moneda)} />
        <Cifra
          nombre="Balance general"
          valor={formatearDinero(balance, moneda)}
          color={colorSaldo(balance)}
          nota={`Ingresos menos egresos${conSaldoInicial ? ', sin saldos iniciales' : ''}`}
          destacada
        />
      </dl>
      {mesesEnComun && (
        <p className="text-texto-suave mt-3 text-sm">
          Hay planillas con meses en común: sus importes se suman.
        </p>
      )}
      {conGrafico && (
        <div className="mt-3">
          <SeccionGrafico
            id={idGrafico}
            nombre={nombre && `Gráfico de ${nombre}`}
            columnas={columnasPorAnio(anios)}
            por="año"
            moneda={moneda}
          />
        </div>
      )}
      <Tabla resumen={resumen} nombre={nombre} />
    </div>
  )
}

function Tabla({ resumen, nombre }: { resumen: ResumenMoneda; nombre?: string }) {
  const { anios } = resumen
  const [abiertos, setAbiertos] = useState<Record<number, boolean>>({})
  const actual = partesMes(mesActual()).anio
  const inicial = anios.some((a) => a.anio === actual) ? actual : anios[0]!.anio
  const apilado = Math.max(resumen.ingresos, resumen.egresos) >= IMPORTE_LARGO
  // En el teléfono cada fila deja de ser una línea de tabla: los papeles van escritos.
  const fila =
    'border-borde flex flex-wrap items-baseline justify-end gap-x-2 border-t px-4 py-2.5 sm:table-row sm:*:border-t sm:*:border-borde sm:*:px-4 sm:*:py-2.5'
  return (
    <div className="rounded-tarjeta border-borde bg-superficie mt-3 overflow-hidden border">
      <table role="table" className="block w-full border-separate border-spacing-0 text-sm sm:table">
        <caption className="sr-only">
          Ingresos, egresos y balance por año y periodo{nombre && `, en ${nombre}`}
        </caption>
        <thead role="rowgroup" className="block sm:table-header-group">
          <tr
            role="row"
            className={`text-texto-suave flex justify-end gap-x-2 px-4 py-2.5 *:font-medium sm:table-row sm:*:px-4 sm:*:py-2.5 ${apilado ? 'max-sm:sr-only' : ''}`}
          >
            <th role="columnheader" scope="col" className="max-sm:sr-only text-left">
              Periodo
            </th>
            {COLUMNAS.map((c) => (
              <th key={c} role="columnheader" scope="col" className="text-right max-sm:min-w-[31%]">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        {anios.map((a) => {
          const abierto = abiertos[a.anio] ?? a.anio === inicial
          return (
            <tbody key={a.anio} role="rowgroup" className="block sm:table-row-group">
              <tr role="row" className={`${fila} bg-secundario-suave font-semibold`}>
                <th role="rowheader" scope="row" className="text-left max-sm:w-full">
                  <button
                    type="button"
                    aria-expanded={abierto}
                    onClick={() => setAbiertos({ ...abiertos, [a.anio]: !abierto })}
                    className="text-secundario -mx-2 flex min-h-6 items-center gap-2 rounded-md px-2 font-semibold"
                  >
                    <span
                      aria-hidden="true"
                      className={`text-xs transition-transform duration-150 ${abierto ? 'rotate-90' : ''}`}
                    >
                      ▶
                    </span>
                    {a.anio}
                  </button>
                </th>
                <Importes cifras={a} apilado={apilado} />
              </tr>
              {abierto &&
                a.periodos.map((p) => (
                  <tr key={p.id} role="row" className={fila}>
                    <th
                      role="rowheader"
                      scope="row"
                      className="text-left font-normal max-sm:w-full sm:pl-9!"
                    >
                      <Link to={`/planillas/${p.id}`} className={`${enlace} wrap-anywhere`}>
                        {p.nombre}
                      </Link>{' '}
                      <span className="text-texto-suave ml-1 whitespace-nowrap">{p.meses}</span>
                    </th>
                    <Importes cifras={p} apilado={apilado} />
                  </tr>
                ))}
            </tbody>
          )
        })}
        <tfoot role="rowgroup" className="block sm:table-footer-group">
          <tr role="row" className={`${fila} border-borde-campo sm:*:border-borde-campo font-semibold`}>
            <th role="rowheader" scope="row" className="text-left max-sm:w-full">
              Total general
            </th>
            <Importes cifras={resumen} apilado={apilado} />
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

const COLUMNAS = ['Ingresos', 'Egresos', 'Balance'] as const

function Importes({ cifras: { ingresos, egresos }, apilado }: { cifras: Cifras; apilado: boolean }) {
  const balance = ingresos - egresos
  return [ingresos, egresos, balance].map((v, i) => (
    <td
      key={COLUMNAS[i]}
      role="cell"
      className={`text-right whitespace-nowrap tabular-nums ${i === 2 ? colorSaldo(v) : ''} ${
        apilado ? 'max-sm:flex max-sm:w-full max-sm:justify-between' : 'max-sm:min-w-[31%]'
      }`}
    >
      {apilado && (
        <span aria-hidden="true" className="text-texto-suave font-normal sm:hidden">
          {COLUMNAS[i]}
        </span>
      )}
      {formatearImporte(v)}
    </td>
  ))
}
