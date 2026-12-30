import type { ReactNode } from 'react'
import type { Balance } from '../../dominio/balance'
import { leerCelda, totalConcepto, type Concepto } from '../../dominio/hoja'
import { formatearImporte } from '../../dominio/importe'
import type { Formato } from '../../dominio/impresion'
import { mesCorto, partesMes, type Mes } from '../../dominio/periodo'

type Props = {
  conceptos: Concepto[]
  balance: Balance
  /** Todo el periodo; `bloque` son los meses de esta tabla. */
  meses: Mes[]
  bloque: Mes[]
  columnas: Formato['columnas']
}

export function TablaImpresion({ conceptos, balance, meses, bloque, columnas }: Props) {
  const desde = meses.indexOf(bloque[0]!)
  // El total es de todo el periodo: va una sola vez, en la última tabla.
  const conTotal = bloque.at(-1) === meses.at(-1)
  const ancho = columnas.concepto + bloque.length * columnas.mes + (conTotal ? columnas.total : 0)

  const importes = (valores: number[], total: number) => (
    <>
      {valores.map((v, i) => (
        <td key={i}>{formatearImporte(v)}</td>
      ))}
      {conTotal && <td className="font-semibold">{formatearImporte(total)}</td>}
    </>
  )
  const filaTotal = (nombre: string, valores: number[], total: number) => (
    <tr className="break-inside-avoid break-before-avoid font-semibold">
      <th scope="row">{nombre}</th>
      {importes(valores.slice(desde, desde + bloque.length), total)}
    </tr>
  )
  const seccion = (titulo: string, tipo: Concepto['tipo'], total: ReactNode) => (
    <tbody>
      <tr className="break-inside-avoid break-after-avoid">
        <th
          scope="rowgroup"
          colSpan={bloque.length + (conTotal ? 2 : 1)}
          className="pt-2! font-bold uppercase"
        >
          {titulo}
        </th>
      </tr>
      {conceptos
        .filter((c) => c.tipo === tipo)
        .map((c) => (
          <tr key={c.id} className="break-inside-avoid">
            <th scope="row" className="font-normal wrap-anywhere">
              {c.nombre}
            </th>
            {importes(
              bloque.map((m) => leerCelda(c, m).total),
              totalConcepto(c),
            )}
          </tr>
        ))}
      {total}
    </tbody>
  )

  return (
    <table
      style={{ width: `${ancho}pt` }}
      className="[&_td]:border-borde [&_th]:border-borde table-fixed border-collapse tabular-nums [&_td]:border-b [&_td]:px-[3pt] [&_td]:py-[2.5pt] [&_td]:text-right [&_td]:align-top [&_td]:whitespace-nowrap [&_th]:border-b [&_th]:px-[3pt] [&_th]:py-[2.5pt] [&_th]:text-left [&_th]:align-top"
    >
      <caption className="sr-only">
        Ingresos, egresos y balance de {mesCorto(bloque[0]!)} a {mesCorto(bloque.at(-1)!)}
      </caption>
      <colgroup>
        <col style={{ width: `${columnas.concepto}pt` }} />
        {bloque.map((m) => (
          <col key={m} style={{ width: `${columnas.mes}pt` }} />
        ))}
        {conTotal && <col style={{ width: `${columnas.total}pt` }} />}
      </colgroup>
      <thead className="[&_th]:border-texto! [&_th]:font-semibold">
        <tr className="break-inside-avoid">
          <th scope="col">Concepto</th>
          {bloque.map((m) => (
            <th key={m} scope="col" className="text-right! whitespace-nowrap capitalize">
              {mesCorto(m)} {partesMes(m).anio}
            </th>
          ))}
          {conTotal && (
            <th scope="col" className="text-right!">
              Total
            </th>
          )}
        </tr>
      </thead>
      {seccion(
        'Ingresos',
        'INGRESO',
        filaTotal('Total ingresos', balance.ingresos, balance.totalIngresos),
      )}
      {seccion(
        'Egresos',
        'EGRESO',
        filaTotal('Total egresos', balance.egresos, balance.totalEgresos),
      )}
      <tbody className="[&_tr:first-child>*]:border-t-texto break-inside-avoid [&_tr:first-child>*]:border-t-[1.5pt]">
        {filaTotal('Balance', balance.balance, balance.totalBalance)}
        {filaTotal('Acumulado', balance.acumulado, balance.teQueda)}
      </tbody>
    </table>
  )
}
