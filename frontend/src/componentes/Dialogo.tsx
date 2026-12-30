import { useEffect, useId, useRef, type ReactNode } from 'react'

type Props = { titulo: string; alCerrar: () => void; children: ReactNode }

/** Ventana modal nativa: atrapa el foco, se cierra con Esc y devuelve el foco al salir. */
export function Dialogo({ titulo, alCerrar, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    const dialogo = ref.current
    dialogo?.showModal()
    return () => dialogo?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        alCerrar()
      }}
      className="rounded-tarjeta bg-superficie text-texto backdrop:bg-texto/40 m-auto w-[min(28rem,calc(100vw-2rem))] p-6 shadow-xl"
    >
      <h2 id={id} className="text-xl font-semibold tracking-tight">
        {titulo}
      </h2>
      {children}
    </dialog>
  )
}
