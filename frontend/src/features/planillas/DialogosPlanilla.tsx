import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from '../../dominio/zod'
import { Campo } from '../../componentes/Campo'
import { Dialogo } from '../../componentes/Dialogo'
import {
  botonPeligro,
  botonPrimario,
  botonSecundario,
  campoTexto,
} from '../../componentes/estilos'
import { useEliminarPlanilla, useRenombrarPlanilla, type PlanillaResumen } from './api'
import { nombrePlanilla } from './nombre'

type Props = { planilla: PlanillaResumen; alCerrar: () => void }

const esquema = z.object({ nombre: nombrePlanilla })

export function RenombrarPlanilla({ planilla, alCerrar }: Props) {
  const renombrar = useRenombrarPlanilla()
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(esquema),
    defaultValues: { nombre: planilla.nombre },
  })
  const enviar = handleSubmit(({ nombre }) =>
    renombrar.mutate({ id: planilla.id, nombre }, { onSuccess: alCerrar }),
  )
  return (
    <Dialogo titulo="Renombrar planilla" alCerrar={alCerrar}>
      <form onSubmit={enviar} noValidate className="mt-5 space-y-4">
        <Campo id="nombre" etiqueta="Nombre" error={formState.errors.nombre?.message}>
          {(a) => <input {...a} {...register('nombre')} autoComplete="off" className={campoTexto} />}
        </Campo>
        <p role="alert" className="text-egreso text-sm empty:hidden">
          {renombrar.error?.message}
        </p>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={alCerrar} className={botonSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={renombrar.isPending} className={botonPrimario}>
            {renombrar.isPending ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Dialogo>
  )
}

export function EliminarPlanilla({ planilla, alCerrar }: Props) {
  const eliminar = useEliminarPlanilla()
  return (
    <Dialogo titulo="Eliminar planilla" alCerrar={alCerrar}>
      <p className="mt-3 wrap-anywhere">
        Se eliminará <strong className="font-semibold">{planilla.nombre}</strong> con todos sus
        conceptos e importes. No se puede deshacer.
      </p>
      <p role="alert" className="text-egreso mt-3 text-sm empty:hidden">
        {eliminar.error?.message}
      </p>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={alCerrar} className={botonSecundario}>
          Cancelar
        </button>
        <button
          type="button"
          disabled={eliminar.isPending}
          onClick={() => eliminar.mutate(planilla.id, { onSuccess: alCerrar })}
          className={botonPeligro}
        >
          {eliminar.isPending ? 'Eliminando…' : 'Eliminar'}
        </button>
      </div>
    </Dialogo>
  )
}
