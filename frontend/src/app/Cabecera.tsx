import { Link } from 'react-router'
import { useSalir, type Usuario } from '../features/auth/sesion'

export function Cabecera({ usuario }: { usuario: Usuario }) {
  const salir = useSalir()
  return (
    <header className="border-borde bg-superficie flex h-14 items-center justify-between gap-4 border-b px-4 sm:px-6 print:hidden">
      <Link to="/" className="flex items-center gap-2.5 font-semibold whitespace-nowrap">
        <img src="/icono.svg" alt="" className="size-7" />
        Finanzas personales
      </Link>
      <button
        type="button"
        popoverTarget="menu-usuario"
        className="hover:bg-fondo flex h-9 min-w-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium"
      >
        <span className="truncate">{usuario.nombre}</span>
        <span aria-hidden="true" className="text-texto-suave">
          ▾
        </span>
      </button>
      <div
        id="menu-usuario"
        popover="auto"
        className="rounded-tarjeta border-borde bg-superficie text-texto inset-auto top-13 right-4 m-0 w-56 border p-1.5 shadow-md sm:right-6"
      >
        <p className="text-texto-suave truncate px-2.5 py-1.5 text-sm">{usuario.username}</p>
        <button
          type="button"
          onClick={() => salir.mutate()}
          disabled={salir.isPending}
          className="hover:bg-fondo w-full rounded-md px-2.5 py-2 text-left text-sm font-medium"
        >
          Cerrar sesión
        </button>
        {salir.error && (
          <p role="alert" className="text-egreso px-2.5 py-1.5 text-sm">
            No se pudo cerrar la sesión. {salir.error.message}
          </p>
        )}
      </div>
    </header>
  )
}
