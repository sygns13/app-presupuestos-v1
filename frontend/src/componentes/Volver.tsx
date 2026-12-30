import { Link } from 'react-router'

export function Volver() {
  return (
    <Link to="/" className="text-primario text-sm font-medium hover:underline">
      ← Mis planillas
    </Link>
  )
}
