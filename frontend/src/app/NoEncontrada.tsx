import { Link } from 'react-router'
import { pagina } from '../componentes/estilos'

export function NoEncontrada({ titulo = 'No encontramos esta página' }: { titulo?: string }) {
  return (
    <main className={pagina}>
      <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
      <Link to="/" className="text-primario mt-3 inline-block font-medium underline">
        Ir a Mis planillas
      </Link>
    </main>
  )
}
