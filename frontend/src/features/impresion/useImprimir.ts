import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { guardarHoja } from '../hoja/registro'

/** Abre la vista de impresión cuando lo pendiente ya está guardado; si no se puede, avisa. */
export function useImprimir() {
  const navegar = useNavigate()
  const guardar = useMutation({
    mutationFn: async (id: string) => {
      if (!(await guardarHoja(id)))
        throw new Error('No se abrió la impresión: esta planilla tiene cambios sin guardar.')
    },
  })
  return {
    // Si se sale de la pantalla mientras guarda, `onSuccess` no se llama.
    imprimir: (id: string) =>
      guardar.mutate(id, { onSuccess: () => navegar(`/planillas/${id}/imprimir`) }),
    guardando: guardar.isPending,
    error: guardar.error?.message,
    olvidarError: guardar.reset,
  }
}
