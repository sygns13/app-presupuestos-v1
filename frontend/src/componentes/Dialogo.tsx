import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'

type Props = { titulo: string; alCerrar: () => void; ancho?: string; children: ReactNode }

/**
 * Ventana modal nativa: atrapa el foco, se cierra con Esc y devuelve el foco al salir.
 * El foco inicial va al elemento con `data-foco`, si lo hay.
 */
export function Dialogo({ titulo, alCerrar, ancho = '28rem', children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  // Layout: al desmontar, cierra mientras sigue en el DOM, y así el foco vuelve a su sitio.
  useLayoutEffect(() => {
    const dialogo = ref.current
    dialogo?.showModal()
    dialogo?.querySelector<HTMLElement>('[data-foco]')?.focus()
    return () => dialogo?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      style={{ '--ancho': ancho } as CSSProperties}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        alCerrar()
      }}
      className="rounded-tarjeta bg-superficie text-texto backdrop:bg-texto/40 m-auto w-[min(var(--ancho),calc(100vw-2rem))] p-6 shadow-xl"
    >
      <h2 id={id} className="text-xl font-semibold tracking-tight">
        {titulo}
      </h2>
      {children}
    </dialog>
  )
}
