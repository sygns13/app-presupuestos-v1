import { Component, type ReactNode } from 'react'
import { botonPrimario } from '../componentes/estilos'
import { PantallaCentrada } from '../componentes/PantallaCentrada'

type Props = { children: ReactNode; respaldo?: ReactNode }

/** Un fallo al dibujar no deja la pantalla en blanco. */
export class LimiteError extends Component<Props, { fallo: boolean }> {
  override state = { fallo: false }

  static getDerivedStateFromError() {
    return { fallo: true }
  }

  override render() {
    if (!this.state.fallo) return this.props.children
    return this.props.respaldo ?? <ErrorInesperado />
  }
}

function ErrorInesperado() {
  return (
    <PantallaCentrada>
      <div role="alert" className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Algo salió mal</h1>
        <p className="text-texto-suave">
          Lo que ya estaba guardado sigue a salvo. Recarga la página para continuar.
        </p>
      </div>
      <button type="button" onClick={() => window.location.reload()} className={botonPrimario}>
        Recargar
      </button>
    </PantallaCentrada>
  )
}
