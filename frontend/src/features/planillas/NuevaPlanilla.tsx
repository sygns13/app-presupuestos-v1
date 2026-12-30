import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from '../../dominio/zod'
import { Campo } from '../../componentes/Campo'
import { Dialogo } from '../../componentes/Dialogo'
import { botonPrimario, botonSecundario, campoTexto } from '../../componentes/estilos'
import { haciaApi, leerImporte, MONEDAS, type Moneda } from '../../dominio/importe'
import { crearMes, mesActual, partesMes } from '../../dominio/periodo'
import { useCrearPlanilla } from './api'
import { CamposPeriodo } from './CamposPeriodo'
import { esquemaPeriodo } from './esquemaPeriodo'
import { nombrePlanilla } from './nombre'

const esquema = z.object({
  nombre: nombrePlanilla,
  ...esquemaPeriodo,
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
        <CamposPeriodo
          registrar={(nombre) => register(nombre)}
          valores={{ mes, anio, numMeses }}
          errorAnio={errors.anio?.message}
        />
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
