import {
  MutationCache,
  QueryCache,
  QueryClient,
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { enviar, ErrorApi, pedir } from '../../api/cliente'
import type { components } from '../../api/schema'
import { descartarHojas, guardarHojas } from '../hoja/registro'

export type Usuario = components['schemas']['UsuarioActual']
export type Credenciales = components['schemas']['Credenciales']
/** `vencida`: había sesión y el servidor dejó de aceptarla. */
export type Sesion = { usuario: Usuario | null; vencida: boolean }

const CLAVE = ['sesion']
const es401 = (e: unknown) => e instanceof ErrorApi && e.estado === 401

function sinSesion(cliente: QueryClient): Sesion {
  const previa = cliente.getQueryData<Sesion>(CLAVE)
  return { usuario: null, vencida: Boolean(previa?.usuario ?? previa?.vencida) }
}

export const consultaSesion = queryOptions({
  queryKey: CLAVE,
  queryFn: async ({ client }): Promise<Sesion> => {
    try {
      return { usuario: await pedir<Usuario>('/auth/yo'), vencida: false }
    } catch (e) {
      if (es401(e)) return sinSesion(client)
      throw e
    }
  },
  retry: false,
  // Sin conexión, reintenta sola.
  refetchInterval: (q) => (q.state.status === 'error' ? 3000 : false),
})

/** Un 401 en cualquier llamada lleva al login. */
export function vigilarSesion(cliente: QueryClient, error: unknown) {
  if (es401(error)) cliente.setQueryData(CLAVE, sinSesion(cliente))
}

export function crearClienteConsultas() {
  const alFallar = (e: unknown) => vigilarSesion(cliente, e)
  const cliente: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: alFallar }),
    mutationCache: new MutationCache({ onError: alFallar }),
    // Sin esto, con el equipo sin red todo queda en pausa sin avisar, aunque la app sea local.
    defaultOptions: { queries: { networkMode: 'always' }, mutations: { networkMode: 'always' } },
  })
  return cliente
}

/** Cambia la sesión y descarta los datos del usuario anterior. */
function fijarSesion(cliente: QueryClient, usuario: Usuario | null) {
  descartarHojas(usuario?.username)
  cliente.removeQueries({ predicate: (q) => q.queryKey[0] !== CLAVE[0] })
  cliente.setQueryData<Sesion>(CLAVE, { usuario, vencida: false })
}

export function useEntrar() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (datos: Credenciales) => enviar<Usuario>('POST', '/auth/login', datos),
    onSuccess: (usuario) => fijarSesion(cliente, usuario),
  })
}

export function useSalir() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      await guardarHojas()
      try {
        await enviar<void>('POST', '/auth/logout')
      } catch (e) {
        if (!es401(e)) throw e // Con 401 ya estaba cerrada.
      }
    },
    onSuccess: () => fijarSesion(cliente, null),
  })
}
