import { useState } from 'react'
import { enlace } from '../../componentes/estilos'
import type { AlmacenHoja, Foto } from './almacen'

function describir({ estado, avisos }: Foto) {
  switch (estado.tipo) {
    case 'reintentando':
      return 'Sin guardar. Reintentando…'
    case 'conflicto':
      return 'Esta planilla cambió en otra pestaña.'
    case 'rechazado':
      return `Sin guardar. ${estado.mensaje}`
    default:
      if (avisos.length) return 'Corrige lo marcado para guardarlo'
      return estado.tipo === 'guardando' ? 'Guardando…' : 'Guardado'
  }
}

export function EstadoGuardado({ almacen, foto }: { almacen: AlmacenHoja; foto: Foto }) {
  const [cargando, setCargando] = useState(false)
  const { tipo } = foto.estado
  const bien = tipo === 'guardado' && !foto.avisos.length
  const mal = foto.avisos.length > 0 || !['guardado', 'guardando'].includes(tipo)

  async function recargar() {
    setCargando(true)
    await almacen.recargar().catch(() => undefined)
    setCargando(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <p role="status" className={mal ? 'text-egreso font-medium' : 'text-texto-suave'}>
        {bien && <span aria-hidden="true">✓ </span>}
        {describir(foto)}
      </p>
      {tipo === 'conflicto' && (
        <button
          type="button"
          onClick={recargar}
          disabled={cargando}
          className={`${enlace} underline`}
        >
          Cargar la última versión
        </button>
      )}
    </div>
  )
}
