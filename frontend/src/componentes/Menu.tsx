import { useId, useRef, type ReactNode } from 'react'

type Accion = { texto: string; alElegir: () => void; peligro?: boolean; inactiva?: boolean }
type Props = { etiqueta: string; acciones: Accion[]; children: ReactNode }

/** Menú de acciones sobre popover nativo: se cierra con Esc o al pulsar fuera. */
export function Menu({ etiqueta, acciones, children }: Props) {
  const id = useId()
  const boton = useRef<HTMLButtonElement>(null)

  function ubicar(lista: HTMLElement) {
    const r = boton.current!.getBoundingClientRect()
    // Si no cabe debajo, se abre hacia arriba.
    const abajo = r.bottom + 4 + lista.offsetHeight <= window.innerHeight
    const y = abajo ? r.bottom + 4 : r.top - 4 - lista.offsetHeight
    lista.style.top = `${y + window.scrollY}px`
    lista.style.left = `${Math.max(8, r.right - lista.offsetWidth) + window.scrollX}px`
  }

  return (
    <>
      <button
        ref={boton}
        type="button"
        popoverTarget={id}
        aria-label={etiqueta}
        className="hover:bg-fondo text-texto-suave relative flex size-9 shrink-0 items-center justify-center rounded-lg text-lg"
      >
        {children}
      </button>
      <div
        id={id}
        popover="auto"
        onToggle={(e) => e.newState === 'open' && ubicar(e.currentTarget)}
        className="rounded-tarjeta border-borde bg-superficie text-texto absolute inset-auto m-0 min-w-44 border p-1.5 shadow-md"
      >
        {acciones.map((a) => (
          <button
            key={a.texto}
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            onClick={a.alElegir}
            disabled={a.inactiva}
            className={`hover:bg-fondo disabled:text-texto-suave w-full rounded-md px-2.5 py-2 text-left text-sm font-medium ${a.peligro ? 'text-egreso' : ''}`}
          >
            {a.texto}
          </button>
        ))}
      </div>
    </>
  )
}
