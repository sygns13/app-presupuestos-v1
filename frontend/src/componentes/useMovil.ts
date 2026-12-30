import { useSyncExternalStore } from 'react'

// El corte `sm` de Tailwind.
const consulta = window.matchMedia('(width < 40rem)')
const suscribir = (alCambiar: () => void) => {
  consulta.addEventListener('change', alCambiar)
  return () => consulta.removeEventListener('change', alCambiar)
}

/** Pantalla angosta: la hoja muestra un mes a la vez. */
export const useMovil = () => useSyncExternalStore(suscribir, () => consulta.matches)
