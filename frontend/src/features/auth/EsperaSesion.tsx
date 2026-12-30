import { PantallaCentrada } from '../../componentes/PantallaCentrada'

export function EsperaSesion({ error }: { error: Error | null }) {
  return (
    <PantallaCentrada>
      <div role="status" className="space-y-1">
        {error ? (
          <>
            <h1 className="text-xl font-semibold">Sin conexión</h1>
            <p className="text-texto-suave">{error.message} Reintentando…</p>
          </>
        ) : (
          <p className="text-texto-suave">Cargando…</p>
        )}
      </div>
    </PantallaCentrada>
  )
}
