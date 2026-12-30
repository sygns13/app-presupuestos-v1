import { colorSaldo } from '../../componentes/estilos'
import { textoQueda, type Balance } from '../../dominio/balance'
import { formatearDinero, type Moneda } from '../../dominio/importe'

type Props = { balance: Balance; saldoInicial: number; moneda: Moneda }

export function Resumen({ balance, saldoInicial, moneda }: Props) {
  const { totalIngresos, totalEgresos, teQueda } = balance
  return (
    <section aria-label="Resumen">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tarjeta nombre="Ingresos" valor={formatearDinero(totalIngresos, moneda)} />
        <Tarjeta nombre="Egresos" valor={formatearDinero(totalEgresos, moneda)} />
        <Tarjeta
          nombre={textoQueda(teQueda)}
          valor={formatearDinero(Math.abs(teQueda), moneda)}
          color={colorSaldo(teQueda)}
          // Siempre hay nota: si apareciera y desapareciera, movería la tabla.
          nota={
            saldoInicial
              ? `Incluye saldo inicial de ${formatearDinero(saldoInicial, moneda)}`
              : 'Ingresos menos egresos'
          }
          className="col-span-2 sm:col-span-1"
        />
      </dl>
    </section>
  )
}

type PropsTarjeta = {
  nombre: string
  valor: string
  color?: string
  nota?: string
  className?: string
}

function Tarjeta({ nombre, valor, color = '', nota, className = '' }: PropsTarjeta) {
  return (
    <div
      className={`rounded-tarjeta border-borde bg-superficie border px-4 py-3 xl:min-w-48 ${className}`}
    >
      <dt className="text-texto-suave text-sm">{nombre}</dt>
      <dd className={`text-xl font-semibold tracking-tight tabular-nums ${color}`}>{valor}</dd>
      {nota && <dd className="text-texto-suave text-xs tabular-nums">{nota}</dd>}
    </div>
  )
}
