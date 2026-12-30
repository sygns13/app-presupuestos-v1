import { useEffect } from 'react'

const APP = 'Finanzas personales'

/** Título de la pestaña. Con `solo`, sin el nombre de la app: al imprimir es el nombre del PDF. */
export function useTitulo(titulo: string, { solo = false } = {}) {
  useEffect(() => {
    document.title = solo ? titulo : `${titulo} · ${APP}`
    return () => {
      document.title = APP
    }
  }, [titulo, solo])
}
