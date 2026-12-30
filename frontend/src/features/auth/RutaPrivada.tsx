import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { Navigate, Outlet, useLocation, useNavigationType } from 'react-router'
import { Cabecera } from '../../app/Cabecera'
import { EsperaSesion } from './EsperaSesion'
import { consultaSesion } from './sesion'

export function RutaPrivada() {
  const { data, error } = useQuery(consultaSesion)
  const { pathname, search } = useLocation()
  const esAtras = useNavigationType() === 'POP'

  // Al cambiar de pantalla, el foco va a su contenido y la vista, arriba.
  const anterior = useRef(pathname)
  useEffect(() => {
    if (anterior.current === pathname) return
    anterior.current = pathname
    document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
    if (!esAtras) window.scrollTo(0, 0)
  }, [pathname, esAtras])

  if (!data) return <EsperaSesion error={error} />
  if (!data.usuario) return <Navigate to="/login" replace state={{ desde: pathname + search }} />
  return (
    <>
      <Cabecera usuario={data.usuario} />
      <Outlet />
    </>
  )
}
