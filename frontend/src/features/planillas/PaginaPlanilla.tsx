import { useParams } from 'react-router'
import { ErrorApi } from '../../api/cliente'
import { NoEncontrada } from '../../app/NoEncontrada'
import { Cargando, ErrorCarga, Esqueleto } from '../../componentes/Avisos'
import { Volver } from '../../componentes/Volver'
import { Hoja } from '../hoja/Hoja'
import { useAlmacen } from '../hoja/useAlmacen'

export function PaginaPlanilla() {
  const { id = '' } = useParams()
  return <Contenido key={id} id={id} />
}

function Contenido({ id }: { id: string }) {
  const { almacen, planilla, error, reintentar } = useAlmacen(id)

  // 422: el identificador de la dirección no tiene forma válida.
  if (!planilla && error instanceof ErrorApi && [404, 422].includes(error.estado))
    return <NoEncontrada titulo="No encontramos esta planilla" />
  return (
    <main tabIndex={-1} className="mx-auto max-w-[110rem] px-4 py-6 sm:px-6">
      {almacen && planilla ? (
        <Hoja almacen={almacen} planilla={planilla} />
      ) : (
        <>
          <Volver />
          <div className="mt-3">
            {error ? (
              <ErrorCarga
                titulo="No se pudo abrir la planilla"
                error={error}
                alReintentar={reintentar}
              />
            ) : (
              <Cargando>
                <Esqueleto className="h-8 w-64" />
                <Esqueleto className="mt-6 h-72" />
              </Cargando>
            )}
          </div>
        </>
      )}
    </main>
  )
}
