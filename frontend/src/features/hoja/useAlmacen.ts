import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { enviar, pedir } from '../../api/cliente'
import { consultaSesion, vigilarSesion } from '../auth/sesion'
import { consultaPlanilla, refrescarLista, type Planilla } from '../planillas/api'
import { AlmacenHoja } from './almacen'
import { claveHoja, hojaAbierta, retenerHoja } from './registro'

/** Mientras el componente está en pantalla, la hoja no cambia por lo que llegue del servidor. */
export function useCongelar(almacen: AlmacenHoja) {
  useEffect(() => {
    almacen.congelada = true
    return () => {
      almacen.congelada = false
    }
  }, [almacen])
}

/** Hoja editable de una planilla. Reutiliza la que quedó con cambios por guardar. */
export function useAlmacen(id: string) {
  const cliente = useQueryClient()
  const username = useQuery(consultaSesion).data?.usuario?.username ?? ''
  const consulta = useQuery(consultaPlanilla(id))
  const { data } = consulta
  const clave = claveHoja(username, id)

  const almacen = hojaAbierta(clave, () => {
    if (!data) return undefined
    const { queryKey } = consultaPlanilla(id)
    return new AlmacenHoja(data, {
      guardar: (contenido) => enviar<Planilla>('PUT', `/planillas/${id}`, contenido),
      leer: () => pedir<Planilla>(`/planillas/${id}`),
      alGuardar: (p) => {
        cliente.setQueryData(queryKey, p)
        void refrescarLista(cliente)
      },
      alFallar: (e) => vigilarSesion(cliente, e),
    })
  })

  const listo = Boolean(almacen)
  useEffect(() => (listo ? retenerHoja(clave) : undefined), [clave, listo])
  useEffect(() => {
    if (data) almacen?.recibir(data)
  }, [almacen, data])

  return { almacen, planilla: data, error: consulta.error, reintentar: consulta.refetch }
}
