import { Link } from 'react-router'
import { enlace } from './estilos'

export function Volver() {
  return (
    <Link to="/" className={`${enlace} text-sm`}>
      ← Mis planillas
    </Link>
  )
}
