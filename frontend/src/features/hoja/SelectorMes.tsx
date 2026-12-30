import { campoTexto } from '../../componentes/estilos'
import { mesLargo, type Mes } from '../../dominio/periodo'

type Props = { meses: Mes[]; mes: Mes; alElegir: (mes: Mes) => void }

/** En pantallas angostas la hoja muestra un mes a la vez. */
export function SelectorMes({ meses, mes, alElegir }: Props) {
  const i = meses.indexOf(mes)
  const paso = (texto: string, simbolo: string, destino: Mes | undefined) => (
    <button
      type="button"
      aria-label={texto}
      // No `disabled`: al llegar al extremo se perdería el foco.
      aria-disabled={!destino}
      onClick={() => destino && alElegir(destino)}
      className="rounded-tarjeta border-borde-campo bg-superficie aria-disabled:text-borde-campo aria-disabled:border-borde size-11 shrink-0 border text-xl"
    >
      {simbolo}
    </button>
  )
  return (
    <div className="mb-3 flex gap-2">
      {paso('Mes anterior', '‹', meses[i - 1])}
      <select
        aria-label="Mes que se muestra"
        value={mes}
        onChange={(e) => alElegir(e.target.value)}
        className={`${campoTexto} min-w-0 text-center font-medium`}
      >
        {meses.map((m) => (
          <option key={m} value={m}>
            {mesLargo(m)}
          </option>
        ))}
      </select>
      {paso('Mes siguiente', '›', meses[i + 1])}
    </div>
  )
}
