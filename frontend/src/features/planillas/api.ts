import { queryOptions, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { enviar, ErrorApi, pedir } from '../../api/cliente'
import type { components } from '../../api/schema'

type Esquemas = components['schemas']
export type Planilla = Esquemas['Planilla']
export type PlanillaResumen = Esquemas['PlanillaResumen']
export type PlanillaNueva = Esquemas['PlanillaNueva']
type PlanillaContenido = Esquemas['PlanillaContenido']

/** 4xx no mejora por repetir la consulta. */
const reintentar = (veces: number, e: Error) =>
  veces < 2 && !(e instanceof ErrorApi && e.estado >= 400 && e.estado < 500)

export const consultaPlanillas = queryOptions({
  queryKey: ['planillas', 'lista'],
  queryFn: () => pedir<PlanillaResumen[]>('/planillas'),
  retry: reintentar,
})

export const consultaPlanilla = (id: string) =>
  queryOptions({
    queryKey: ['planillas', 'una', id],
    queryFn: () => pedir<Planilla>(`/planillas/${encodeURIComponent(id)}`),
    retry: reintentar,
  })

/**
 * Vuelve a pedir la lista. Cancela antes la carga en curso: pudo leer datos de antes del
 * cambio, y sin cancelarla se daría por buena.
 */
export async function refrescarLista(cliente: QueryClient) {
  const { queryKey } = consultaPlanillas
  await cliente.cancelQueries({ queryKey })
  await cliente.invalidateQueries({ queryKey })
}

export const cambiarPeriodo = (id: string, datos: Esquemas['Periodo']) =>
  enviar<Planilla>('PUT', `/planillas/${id}/periodo`, datos)

function useCambio<D, R>(accion: (datos: D) => Promise<R>, alTerminar?: (r: R, d: D) => void) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: accion,
    onSuccess: async (r, d) => {
      alTerminar?.(r, d)
      await refrescarLista(cliente)
    },
  })
}

/** Guarda en caché la planilla que devolvió la API. */
function useRecordar() {
  const cliente = useQueryClient()
  return (p: Planilla) => cliente.setQueryData(consultaPlanilla(p.id).queryKey, p)
}

export function useCrearPlanilla() {
  const recordar = useRecordar()
  return useCambio((datos: PlanillaNueva) => enviar<Planilla>('POST', '/planillas', datos), recordar)
}

export function useRenombrarPlanilla() {
  const recordar = useRecordar()
  return useCambio(async ({ id, nombre }: { id: string; nombre: string }) => {
    // El PUT reemplaza todo: se parte de lo último guardado, no de la caché.
    const { version, saldo_inicial, conceptos } = await pedir<Planilla>(`/planillas/${id}`)
    const datos: PlanillaContenido = { version, nombre, saldo_inicial, conceptos }
    return enviar<Planilla>('PUT', `/planillas/${id}`, datos)
  }, recordar)
}

export const useDuplicarPlanilla = () =>
  useCambio((id: string) => enviar<Planilla>('POST', `/planillas/${id}/duplicar`))

export function useEliminarPlanilla() {
  const cliente = useQueryClient()
  return useCambio(
    async (id: string) => {
      try {
        await enviar<void>('DELETE', `/planillas/${id}`)
      } catch (e) {
        if (!(e instanceof ErrorApi && e.estado === 404)) throw e // Ya estaba eliminada.
      }
    },
    (_, id) => cliente.removeQueries({ queryKey: consultaPlanilla(id).queryKey }),
  )
}
