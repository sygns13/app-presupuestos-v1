import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from '../../dominio/zod'
import { Campo } from '../../componentes/Campo'
import { Dialogo } from '../../componentes/Dialogo'
import { botonPrimario, botonSecundario, campoTexto } from '../../componentes/estilos'
import { haciaApi, leerImporte, MONEDAS, type Moneda } from '../../dominio/importe'
import { crearMes, describirPeriodo, mesActual, MESES, partesMes } from '../../dominio/periodo'
import { useCrearPlanilla } from './api'
import { nombrePlanilla } from './nombre'

const anioValido = (anio: number) => Number.isInteger(anio) && anio >= 2000 && anio <= 2099

const esquema = z.object({
  nombre: nombrePlanilla,
  mes: z.coerce.number<string>(),
  anio: z.coerce.number<string>().refine(anioValido, 'Escribe un año entre 2000 y 2099.'),
  numMeses: z.coerce.number<string>(),
  moneda: z.enum(Object.keys(MONEDAS) as Moneda[]),
  saldo: z.string().transform((texto, ctx) => {
    const r = leerImporte(texto, { negativo: true })
    if (r.ok) return haciaApi(r.centimos ?? 0)
    ctx.addIssue({ code: 'custom', message: r.motivo })
    return z.NEVER
  }),
})
type Entrada = z.input<typeof esquema>
type Salida = z.output<typeof esquema>

export function NuevaPlanilla({ alCerrar }: { alCerrar: () => void }) {
  const crear = useCrearPlanilla()
  const navegar = useNavigate()
  const hoy = partesMes(mesActual())
  const { register, handleSubmit, control, formState } = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: `Presupuesto ${hoy.anio}`,
      mes: String(hoy.numero),
      anio: String(hoy.anio),
      numMeses: '12',
      moneda: 'PEN',
      saldo: '0',
    },
  })
  const { errors } = formState
  const [mes, anio, numMeses] = useWatch({ control, name: ['mes', 'anio', 'numMeses'] })

  const enviar = handleSubmit((d) =>
    crear.mutate(
      {
        nombre: d.nombre,
        mes_inicio: crearMes(d.anio, d.mes),
        num_meses: d.numMeses,
        moneda: d.moneda,
        saldo_inicial: d.saldo,
      },
      { onSuccess: (p) => navegar(`/planillas/${p.id}`) },
    ),
  )

  return (
    <Dialogo titulo="Nueva planilla" alCerrar={alCerrar}>
      <form onSubmit={enviar} noValidate className="mt-5 space-y-4">
        <Campo id="nombre" etiqueta="Nombre" error={errors.nombre?.message}>
          {(a) => <input {...a} {...register('nombre')} autoComplete="off" className={campoTexto} />}
        </Campo>
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <Campo id="mes" etiqueta="Mes de inicio">
            {(a) => (
              <select {...a} {...register('mes')} className={campoTexto}>
                {MESES.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Campo id="anio" etiqueta="Año" error={errors.anio?.message}>
            {(a) => (
              <input {...a} {...register('anio')} inputMode="numeric" maxLength={4} className={campoTexto} />
            )}
          </Campo>
        </div>
        <Campo id="num-meses" etiqueta="Cantidad de meses">
          {(a) => (
            <select {...a} {...register('numMeses')} className={campoTexto}>
              {MESES.map((_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} {i ? 'meses' : 'mes'}
                </option>
              ))}
            </select>
          )}
        </Campo>
        {anioValido(Number(anio)) && (
          <p className="text-texto-suave text-sm">
            Periodo: {describirPeriodo(crearMes(Number(anio), Number(mes)), Number(numMeses))}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Campo id="moneda" etiqueta="Moneda">
            {(a) => (
              <select {...a} {...register('moneda')} className={campoTexto}>
                {Object.entries(MONEDAS).map(([codigo, m]) => (
                  <option key={codigo} value={codigo}>
                    {m.nombre}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Campo id="saldo" etiqueta="Saldo inicial" error={errors.saldo?.message}>
            {(a) => (
              <input
                {...a}
                {...register('saldo')}
                autoComplete="off"
                className={`${campoTexto} text-right tabular-nums`}
              />
            )}
          </Campo>
        </div>
        <p role="alert" className="text-egreso text-sm empty:hidden">
          {crear.error?.message}
        </p>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={alCerrar} className={botonSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={crear.isPending} className={botonPrimario}>
            {crear.isPending ? 'Creando…' : 'Crear planilla'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}
