import { useEffect, useState } from 'react'

type Props = { texto: string; alDeshacer: () => void; alCerrar: () => void }

const DURACION_MS = 8000

/** Aviso temporal. No se cierra mientras se tiene encima el ratón o el foco. */
export function AvisoDeshacer({ texto, alDeshacer, alCerrar }: Props) {
  const [pausa, setPausa] = useState(false)

  useEffect(() => {
    if (pausa) return
    const t = setTimeout(alCerrar, DURACION_MS)
    return () => clearTimeout(t)
  }, [pausa, alCerrar])

  return (
    <div
      onMouseEnter={() => setPausa(true)}
      onMouseLeave={() => setPausa(false)}
      onFocus={() => setPausa(true)}
      onBlur={() => setPausa(false)}
      className="rounded-tarjeta bg-texto text-superficie fixed inset-x-4 bottom-6 z-30 mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-4 py-2 pr-2 pl-4 shadow-lg"
    >
      <p role="status" className="min-w-0 truncate">
        {texto}
      </p>
      <button
        type="button"
        onClick={() => {
          alDeshacer()
          alCerrar()
        }}
        className="hover:bg-superficie/15 h-9 rounded-md px-3 font-semibold focus-visible:outline-superficie"
      >
        Deshacer
      </button>
    </div>
  )
}
