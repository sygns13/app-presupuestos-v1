import { Route, Routes } from 'react-router'
import { PaginaLogin } from '../features/auth/PaginaLogin'
import { RutaPrivada } from '../features/auth/RutaPrivada'
import { PaginaImprimir } from '../features/impresion/PaginaImprimir'
import { MisPlanillas } from '../features/planillas/MisPlanillas'
import { PaginaPlanilla } from '../features/planillas/PaginaPlanilla'
import { NoEncontrada } from './NoEncontrada'

export function Rutas() {
  return (
    <Routes>
      <Route path="/login" element={<PaginaLogin />} />
      <Route element={<RutaPrivada />}>
        <Route index element={<MisPlanillas />} />
        <Route path="planillas/:id" element={<PaginaPlanilla />} />
        <Route path="planillas/:id/imprimir" element={<PaginaImprimir />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  )
}
