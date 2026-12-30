import type { ReactNode } from 'react'

type Atributos = { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }
type Props = {
  id: string
  etiqueta: string
  error?: string | undefined
  children: (atributos: Atributos) => ReactNode
}

/** Etiqueta + control + mensaje de error, enlazados para lectores de pantalla. */
export function Campo({ id, etiqueta, error, children }: Props) {
  const idError = `${id}-error`
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block font-medium">
        {etiqueta}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': error ? idError : undefined,
      })}
      {error && (
        <p id={idError} className="text-egreso text-sm">
          {error}
        </p>
      )}
    </div>
  )
}
