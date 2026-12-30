import type { UseFormRegisterReturn } from 'react-hook-form'
import { Campo } from '../../componentes/Campo'
import { campoTexto } from '../../componentes/estilos'
import { crearMes, describirPeriodo, MESES } from '../../dominio/periodo'
import { anioValido } from './esquemaPeriodo'

type Valores = { mes: string; anio: string; numMeses: string }
type Props = {
  registrar: (nombre: keyof Valores) => UseFormRegisterReturn
  valores: Valores
  errorAnio?: string | undefined
  enfocar?: boolean
}

/** Mes de inicio, año y cantidad de meses. */
export function CamposPeriodo({ registrar, valores, errorAnio, enfocar }: Props) {
  const anio = Number(valores.anio)
  return (
    <>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <Campo id="mes" etiqueta="Mes de inicio">
          {(a) => (
            <select {...a} {...registrar('mes')} autoFocus={enfocar} className={campoTexto}>
              {MESES.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          )}
        </Campo>
        <Campo id="anio" etiqueta="Año" error={errorAnio}>
          {(a) => (
            <input
              {...a}
              {...registrar('anio')}
              inputMode="numeric"
              maxLength={4}
              className={campoTexto}
            />
          )}
        </Campo>
      </div>
      <Campo id="num-meses" etiqueta="Cantidad de meses">
        {(a) => (
          <select {...a} {...registrar('numMeses')} className={campoTexto}>
            {MESES.map((_, i) => (
              <option key={i} value={i + 1}>
                {i + 1} {i ? 'meses' : 'mes'}
              </option>
            ))}
          </select>
        )}
      </Campo>
      {anioValido(anio) && (
        <p className="text-texto-suave text-sm">
          Periodo: {describirPeriodo(crearMes(anio, Number(valores.mes)), Number(valores.numMeses))}
        </p>
      )}
    </>
  )
}
