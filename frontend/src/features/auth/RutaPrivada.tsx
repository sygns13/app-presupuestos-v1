import { useQuery } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation } from 'react-router'
import { Cabecera } from '../../app/Cabecera'
import { EsperaSesion } from './EsperaSesion'
import { consultaSesion } from './sesion'

export function RutaPrivada() {
  const { data, error } = useQuery(consultaSesion)
  const { pathname, search } = useLocation()

  if (!data) return <EsperaSesion error={error} />
  if (!data.usuario) return <Navigate to="/login" replace state={{ desde: pathname + search }} />
  return (
    <>
      <Cabecera usuario={data.usuario} />
      <Outlet />
    </>
  )
}
