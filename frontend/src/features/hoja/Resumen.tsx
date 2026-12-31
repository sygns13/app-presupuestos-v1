import { Cifra } from '../../componentes/Cifra'
import { colorSaldo } from '../../componentes/estilos'
import { textoQueda, type Balance } from '../../dominio/balance'
import { formatearDinero, type Moneda } from '../../dominio/importe'

type Props = { balance: Balance; saldoInicial: number; moneda: Moneda }

export function Resumen({ balance, saldoInicial, moneda }: Props) {
  const { totalIngresos, totalEgresos, teQueda } = balance
  return (
    <section aria-label="Resumen">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Cifra nombre="Ingresos" valor={formatearDinero(totalIngresos, moneda)} />
        <Cifra nombre="Egresos" valor={formatearDinero(totalEgresos, moneda)} />
        <Cifra
          nombre={textoQueda(teQueda)}
          valor={formatearDinero(Math.abs(teQueda), moneda)}
          color={colorSaldo(teQueda)}
          // Siempre hay nota: si apareciera y desapareciera, movería la tabla.
          nota={
            saldoInicial
              ? `Incluye saldo inicial de ${formatearDinero(saldoInicial, moneda)}`
              : 'Ingresos menos egresos'
          }
          destacada
          className="col-span-2 sm:col-span-1"
        />
      </dl>
    </section>
  )
}
