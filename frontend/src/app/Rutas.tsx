import { Route, Routes } from 'react-router'
import { PaginaLogin } from '../features/auth/PaginaLogin'
import { RutaPrivada } from '../features/auth/RutaPrivada'
import { MisPlanillas } from '../features/planillas/MisPlanillas'
import { NoEncontrada } from './NoEncontrada'

export function Rutas() {
  return (
    <Routes>
      <Route path="/login" element={<PaginaLogin />} />
      <Route element={<RutaPrivada />}>
        <Route index element={<MisPlanillas />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  )
}
