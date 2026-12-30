import { useQuery } from '@tanstack/react-query'
import { obtenerSalud } from '../api/cliente'

export function Inicio() {
  const salud = useQuery({
    queryKey: ['salud'],
    queryFn: obtenerSalud,
    retry: false,
    refetchInterval: 3000,
  })

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-12">
      <img src="/icono.svg" alt="" className="size-12" />
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Finanzas personales</h1>
        <p className="text-texto-suave">Tus ingresos, tus gastos y lo que te queda, en una sola hoja.</p>
      </div>
      <div
        role="status"
        className="rounded-tarjeta border-borde bg-superficie flex items-start gap-3 border p-4"
      >
        <Estado cargando={salud.isPending} error={salud.error} />
      </div>
    </main>
  )
}

function Estado({ cargando, error }: { cargando: boolean; error: Error | null }) {
  if (cargando) return <p className="text-texto-suave">Conectando…</p>
  if (error)
    return (
      <>
        <Punto className="bg-egreso" />
        <div>
          <p className="font-medium">Sin conexión</p>
          <p className="text-texto-suave text-sm">{error.message} Reintentando…</p>
        </div>
      </>
    )
  return (
    <>
      <Punto className="bg-ingreso" />
      <p className="font-medium">API conectada</p>
    </>
  )
}

function Punto({ className }: { className: string }) {
  return <span aria-hidden="true" className={`mt-1.5 size-2.5 shrink-0 rounded-full ${className}`} />
}
