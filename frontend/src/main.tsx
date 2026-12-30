import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { LimiteError } from './app/LimiteError'
import { Rutas } from './app/Rutas'
import './estilos.css'
import { crearClienteConsultas } from './features/auth/sesion'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={crearClienteConsultas()}>
      <BrowserRouter>
        <LimiteError>
          <Rutas />
        </LimiteError>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
