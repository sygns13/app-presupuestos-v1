import { Link } from 'react-router'

export function NoEncontrada() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">No encontramos esta página</h1>
      <Link to="/" className="text-primario mt-3 inline-block font-medium underline">
        Ir a Mis planillas
      </Link>
    </main>
  )
}
