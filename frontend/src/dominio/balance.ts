import { totalMes, type Hoja } from './hoja'
import type { Mes } from './periodo'

/** Importes en céntimos; las listas tienen un valor por mes del periodo. */
export type Balance = {
  ingresos: number[]
  egresos: number[]
  balance: number[]
  acumulado: number[]
  totalIngresos: number
  totalEgresos: number
  totalBalance: number
  /** Acumulado del último mes: incluye el saldo inicial. */
  teQueda: number
}

const sumar = (valores: number[]) => valores.reduce((s, v) => s + v, 0)

export function calcularBalance(h: Pick<Hoja, 'conceptos' | 'saldoInicial'>, meses: Mes[]): Balance {
  const porMes = (tipo: 'INGRESO' | 'EGRESO') => {
    const conceptos = h.conceptos.filter((c) => c.tipo === tipo)
    return meses.map((m) => totalMes(conceptos, m))
  }
  const ingresos = porMes('INGRESO')
  const egresos = porMes('EGRESO')
  const balance = ingresos.map((ingreso, i) => ingreso - egresos[i]!)
  let saldo = h.saldoInicial
  const acumulado = balance.map((b) => (saldo += b))
  return {
    ingresos,
    egresos,
    balance,
    acumulado,
    totalIngresos: sumar(ingresos),
    totalEgresos: sumar(egresos),
    totalBalance: sumar(balance),
    teQueda: saldo,
  }
}

/** Acompaña al importe sin signo. */
export const textoQueda = (centimos: number) => (centimos < 0 ? 'Te falta' : 'Te queda')
