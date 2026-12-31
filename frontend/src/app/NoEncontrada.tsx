import { Link } from 'react-router'
import { enlace, pagina } from '../componentes/estilos'
import { useTitulo } from '../componentes/useTitulo'

export function NoEncontrada({ titulo = 'No encontramos esta página' }: { titulo?: string }) {
  useTitulo('No encontrada')
  return (
    <main tabIndex={-1} className={pagina}>
      <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
      <Link to="/" className={`${enlace} mt-3 inline-block underline`}>
        Ir a Mis planillas
      </Link>
    </main>
  )
}
