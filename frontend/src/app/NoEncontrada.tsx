import { Link } from 'react-router'
import { pagina } from '../componentes/estilos'
import { useTitulo } from '../componentes/useTitulo'

export function NoEncontrada({ titulo = 'No encontramos esta página' }: { titulo?: string }) {
  useTitulo('No encontrada')
  return (
    <main tabIndex={-1} className={pagina}>
      <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
      <Link to="/" className="text-primario mt-3 inline-block font-medium underline">
        Ir a Mis planillas
      </Link>
    </main>
  )
}
