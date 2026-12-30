import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { ErrorApi } from '../../api/cliente'
import { Dialogo } from '../../componentes/Dialogo'
import { botonPeligro, botonPrimario, botonSecundario } from '../../componentes/estilos'
import { crearMes, describirPeriodo, mesLargo, partesMes, type Mes } from '../../dominio/periodo'
import { z } from '../../dominio/zod'
import { cambiarPeriodo } from '../planillas/api'
import { CamposPeriodo } from '../planillas/CamposPeriodo'
import { esquemaPeriodo } from '../planillas/esquemaPeriodo'
import type { AlmacenHoja } from './almacen'
import { useCongelar } from './useAlmacen'

const esquema = z.object(esquemaPeriodo)
type Entrada = z.input<typeof esquema>
type Salida = z.output<typeof esquema>
type Cambio = { mes_inicio: Mes; num_meses: number; eliminar_fuera: boolean }

type Props = { almacen: AlmacenHoja; planillaId: string; alCerrar: () => void }

async function cambiar(almacen: AlmacenHoja, planillaId: string, cambio: Cambio) {
  if (!(await almacen.vaciar()))
    throw new Error('Antes hay que guardar lo último que escribiste. Revisa el aviso de la hoja.')
  try {
    await almacen.aplicar((version) => cambiarPeriodo(planillaId, { version, ...cambio }))
  } catch (e) {
    if (!(e instanceof ErrorApi && e.estado === 409)) throw e
    await almacen.recargar()
    // Pudo ser este mismo cambio, si se perdió la respuesta anterior.
    const { meses } = almacen.leer()
    if (meses[0] === cambio.mes_inicio && meses.length === cambio.num_meses) return
    throw new Error(
      'La planilla cambió en otra pestaña. Ya tienes la última versión: revísala e inténtalo de nuevo.',
      { cause: e },
    )
  }
}

export function CambiarPeriodo({ almacen, planillaId, alCerrar }: Props) {
  // Lo que se confirma eliminar es lo que se mostró: la versión no cambia mientras tanto.
  useCongelar(almacen)
  const { meses } = almacen.leer()
  const inicio = partesMes(meses[0]!)
  const { register, handleSubmit, control, formState } = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquema),
    defaultValues: {
      mes: String(inicio.numero),
      anio: String(inicio.anio),
      numMeses: String(meses.length),
    },
  })
  const [mes, anio, numMeses] = useWatch({ control, name: ['mes', 'anio', 'numMeses'] })
  const cambio = useMutation({
    mutationFn: (datos: Cambio) => cambiar(almacen, planillaId, datos),
    onSuccess: alCerrar,
  })
  const pedido = cambio.variables
  const fuera = cambio.error instanceof ErrorApi ? cambio.error.meses : []

  const enviar = handleSubmit((d) => {
    const mes_inicio = crearMes(d.anio, d.mes)
    if (mes_inicio === meses[0] && d.numMeses === meses.length) return alCerrar()
    cambio.mutate({ mes_inicio, num_meses: d.numMeses, eliminar_fuera: false })
  })

  // Si al confirmar algo falla, se vuelve al formulario: hay que ver otra vez qué se elimina.
  const confirmando = cambio.isPending && pedido?.eliminar_fuera
  if (pedido && (fuera.length > 0 || confirmando))
    return (
      <Dialogo titulo="Hay importes fuera del nuevo periodo" alCerrar={alCerrar}>
        <p role="alert" className="mt-3">
          {fuera.length > 0 ? (
            <>
              El nuevo periodo es {describirPeriodo(pedido.mes_inicio, pedido.num_meses)}. Se
              eliminarán los importes de{' '}
              <strong className="font-semibold">
                {new Intl.ListFormat('es').format(fuera.map(mesLargo))}
              </strong>
              . No se puede deshacer.
            </>
          ) : (
            'Cambiando el periodo…'
          )}
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" autoFocus onClick={() => cambio.reset()} className={botonSecundario}>
            Volver
          </button>
          <button
            type="button"
            disabled={cambio.isPending}
            onClick={() => cambio.mutate({ ...pedido, eliminar_fuera: true })}
            className={botonPeligro}
          >
            Eliminar y cambiar
          </button>
        </div>
      </Dialogo>
    )

  return (
    <Dialogo titulo="Cambiar periodo" alCerrar={alCerrar}>
      <form onSubmit={enviar} noValidate className="mt-5 space-y-4">
        <CamposPeriodo
          registrar={(nombre) => register(nombre)}
          valores={{ mes, anio, numMeses }}
          errorAnio={formState.errors.anio?.message}
          enfocar
        />
        <p className="text-texto-suave text-sm">Los importes conservan su fecha.</p>
        <p role="alert" className="text-egreso text-sm empty:hidden">
          {cambio.error?.message}
        </p>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={alCerrar} className={botonSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={cambio.isPending} className={botonPrimario}>
            {cambio.isPending ? 'Cambiando…' : 'Cambiar periodo'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}
