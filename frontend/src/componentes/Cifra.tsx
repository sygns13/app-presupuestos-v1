type Props = {
  nombre: string
  valor: string
  color?: string
  nota?: string
  destacada?: boolean
  className?: string
}

/** Total en grande. Va dentro de un <dl>. */
export function Cifra({ nombre, valor, color = '', nota, destacada = false, className = '' }: Props) {
  const fondo = destacada ? 'border-primario bg-primario-suave' : 'border-borde bg-superficie'
  return (
    <div className={`rounded-tarjeta border px-4 py-3 xl:min-w-48 ${fondo} ${className}`}>
      <dt className="text-texto-suave text-sm">{nombre}</dt>
      <dd className={`text-xl font-semibold tracking-tight tabular-nums ${color}`}>{valor}</dd>
      {nota && <dd className="text-texto-suave text-xs tabular-nums">{nota}</dd>}
    </div>
  )
}
