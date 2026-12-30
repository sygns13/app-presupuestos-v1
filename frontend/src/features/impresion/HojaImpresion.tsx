import { useMemo } from 'react'
import { calcularBalance } from '../../dominio/balance'
import { fechaDeHoy, formatearFecha } from '../../dominio/fecha'
import { abrirHoja, leerCelda, totalConcepto } from '../../dominio/hoja'
import { formatearDinero, formatearImporte, MONEDAS } from '../../dominio/importe'
import { darFormato, MARGEN_MM } from '../../dominio/impresion'
import { describirPeriodo, mesesDelPeriodo } from '../../dominio/periodo'
import type { Planilla } from '../planillas/api'
import { ListaImpresion } from './ListaImpresion'
import { TablaImpresion } from './TablaImpresion'

type Props = { planilla: Planilla; usuario: string; conVacias: boolean; conDetalle: boolean }

/** El papel: en pantalla se ve como una hoja; al imprimir, solo queda su contenido. */
export function HojaImpresion({ planilla, usuario, conVacias, conDetalle }: Props) {
  const { hoja, meses, balance, formato } = useMemo(() => {
    const hoja = abrirHoja(planilla)
    const meses = mesesDelPeriodo(planilla.mes_inicio, planilla.num_meses)
    const balance = calcularBalance(hoja, meses)
    const { ingresos, egresos, acumulado, totalIngresos, totalEgresos, teQueda } = balance
    const formato = darFormato(
      meses,
      [
        ...hoja.conceptos.flatMap((c) => meses.map((m) => leerCelda(c, m).total)),
        ...[ingresos, egresos, balance.balance, acumulado].flat(),
      ].map(formatearImporte),
      [
        ...hoja.conceptos.map(totalConcepto),
        ...[totalIngresos, totalEgresos, balance.totalBalance, teQueda],
      ].map(formatearImporte),
    )
    return { hoja, meses, balance, formato }
  }, [planilla])

  const { horizontal, letra, ancho, bloques, columnas } = formato
  const conceptos = conVacias ? hoja.conceptos : hoja.conceptos.filter((c) => c.lineas.length > 0)

  return (
    // En pantallas angostas se desplaza de lado: con foco, también con el teclado.
    <div
      role="region"
      aria-label="Vista previa"
      tabIndex={0}
      className="overflow-x-auto print:overflow-visible print:outline-none"
    >
      <style>{`@page { size: A4 ${horizontal ? 'landscape' : 'portrait'}; margin: ${MARGEN_MM}mm }`}</style>
      <article
        style={{ width: `${ancho}pt`, padding: `${MARGEN_MM}mm`, fontSize: `${letra}pt` }}
        className="border-borde bg-superficie mx-auto box-content border leading-snug shadow-sm print:m-0 print:border-0 print:p-0! print:shadow-none"
      >
        <header className="mb-3">
          <h1 className="text-[1.6em] leading-tight font-semibold wrap-anywhere">{hoja.nombre}</h1>
          <p className="mt-1">
            {describirPeriodo(planilla.mes_inicio, planilla.num_meses)} ·{' '}
            {MONEDAS[planilla.moneda].nombre} · Saldo inicial{' '}
            {formatearDinero(hoja.saldoInicial, planilla.moneda)}
          </p>
          <p className="text-texto-suave wrap-anywhere">
            {usuario} · Impreso el {formatearFecha(fechaDeHoy())}
          </p>
        </header>
        {conceptos.length === 0 && (
          <p className="mb-3">Esta planilla aún no tiene importes anotados.</p>
        )}
        {bloques.map((bloque, i) => (
          <div key={bloque[0]} className={i ? 'mt-8 break-before-page print:mt-0' : ''}>
            <TablaImpresion
              conceptos={conceptos}
              balance={balance}
              meses={meses}
              bloque={bloque}
              columnas={columnas}
            />
          </div>
        ))}
        {conDetalle && <ListaImpresion conceptos={hoja.conceptos} balance={balance} />}
      </article>
    </div>
  )
}
