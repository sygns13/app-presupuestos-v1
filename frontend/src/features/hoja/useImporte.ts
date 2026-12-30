import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { formatearImporte, leerImporte } from '../../dominio/importe'

type Opciones = {
  /** null = vacío */
  valor: number | null
  negativo?: boolean
  alCambiar: (centimos: number | null) => void
  marcar: (motivo: string | null) => void
}

/**
 * Campo de importe: el valor cambia mientras se escribe; al salir se da formato.
 * Esc, o salir con un texto que no se entiende, devuelve el valor que había.
 */
export function useImporte({ valor, negativo = false, alCambiar, marcar }: Opciones) {
  const [texto, setTexto] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inicial = useRef<number | null>(null)

  // El aviso general se quita si la celda desaparece.
  const alMarcar = useRef(marcar)
  useEffect(() => {
    alMarcar.current = marcar
  })
  useEffect(() => {
    if (!error) return
    alMarcar.current(error)
    return () => alMarcar.current(null)
  }, [error])

  return {
    error,
    entrada: {
      type: 'text',
      inputMode: 'decimal',
      autoComplete: 'off',
      value: texto ?? (valor === null ? '' : formatearImporte(valor)),
      'aria-invalid': Boolean(error),
      // Sin esto, soltar el ratón quitaría la selección y no se reemplazaría el valor.
      onMouseDown: (e: MouseEvent<HTMLInputElement>) => {
        if (document.activeElement === e.currentTarget) return
        e.preventDefault()
        e.currentTarget.focus()
      },
      onFocus: (e: { currentTarget: HTMLInputElement }) => e.currentTarget.select(),
      onChange: (e: { currentTarget: HTMLInputElement }) => {
        const nuevo = e.currentTarget.value
        if (texto === null) inicial.current = valor
        setTexto(nuevo)
        const lectura = leerImporte(nuevo, { negativo })
        if (!lectura.ok) return
        setError(null)
        alCambiar(lectura.centimos)
      },
      onBlur: () => {
        if (texto === null) return
        const lectura = leerImporte(texto, { negativo })
        if (lectura.ok) return setTexto(null)
        setError(lectura.motivo)
        alCambiar(inicial.current)
      },
      onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key !== 'Escape' || texto === null) return
        setTexto(null)
        setError(null)
        alCambiar(inicial.current)
      },
    },
  } as const
}
