import { formatearFecha } from '../../dominio/fecha'
import type { Balance } from '../../dominio/balance'
import type { Concepto } from '../../dominio/hoja'
import { formatearImporte } from '../../dominio/importe'
import { anotacionesPorFecha } from '../../dominio/impresion'

const TIPOS = { INGRESO: 'Ingreso', EGRESO: 'Egreso' } as const

export function ListaImpresion({ conceptos, balance }: { conceptos: Concepto[]; balance: Balance }) {
  const lista = anotacionesPorFecha(conceptos)
  return (
    <section aria-labelledby="detalle-fecha" className="mt-6">
      <h2 id="detalle-fecha" className="break-after-avoid text-[1.2em] font-semibold">
        Detalle por fecha
      </h2>
      {lista.length === 0 ? (
        <p className="mt-1">No hay importes anotados.</p>
      ) : (
        <table className="[&_td]:border-borde [&_th]:border-texto mt-1 w-full table-fixed border-collapse text-left tabular-nums [&_td]:border-b [&_td]:px-[3pt] [&_td]:py-[2.5pt] [&_td]:align-top [&_th]:border-b [&_th]:px-[3pt] [&_th]:py-[2.5pt] [&_th]:font-semibold">
          <colgroup>
            <col className="w-[13%]" />
            <col className="w-[27%]" />
            <col />
            <col className="w-[10%]" />
            <col className="w-[22%]" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Concepto</th>
              <th scope="col">Detalle</th>
              <th scope="col">Tipo</th>
              <th scope="col" className="text-right">
                Importe
              </th>
            </tr>
          </thead>
          <tbody>
            {lista.map((a) => (
              <tr key={a.id} className="break-inside-avoid">
                <td>{formatearFecha(a.fecha)}</td>
                <td className="wrap-anywhere">{a.concepto}</td>
                <td className="wrap-anywhere">{a.detalle}</td>
                <td>{TIPOS[a.tipo]}</td>
                <td className="text-right">{formatearImporte(a.centimos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-2 break-inside-avoid break-before-avoid text-right font-semibold tabular-nums">
        Ingresos {formatearImporte(balance.totalIngresos)} · Egresos{' '}
        {formatearImporte(balance.totalEgresos)}
      </p>
    </section>
  )
}
