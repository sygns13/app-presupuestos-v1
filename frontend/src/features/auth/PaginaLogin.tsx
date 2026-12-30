import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation } from 'react-router'
import { botonPrimario, campoTexto } from '../../componentes/estilos'
import { PantallaCentrada } from '../../componentes/PantallaCentrada'
import { useTitulo } from '../../componentes/useTitulo'
import { EsperaSesion } from './EsperaSesion'
import { consultaSesion, useEntrar, type Credenciales } from './sesion'

export function PaginaLogin() {
  useTitulo('Entrar')
  const { data, error } = useQuery(consultaSesion)
  // `state` lo pone la propia app; una URL externa no puede fijarlo.
  const desde = (useLocation().state as { desde?: string } | null)?.desde ?? '/'

  if (!data) return <EsperaSesion error={error} />
  if (data.usuario) return <Navigate to={desde} replace />
  return (
    <PantallaCentrada>
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Finanzas personales</h1>
        <p className="text-texto-suave">Entra para ver tus ingresos, tus gastos y lo que te queda.</p>
      </div>
      {data.vencida && (
        <p role="status" className="rounded-tarjeta border-borde bg-superficie border p-3 text-sm">
          Tu sesión venció. Vuelve a entrar para seguir donde estabas.
        </p>
      )}
      <Formulario />
    </PantallaCentrada>
  )
}

function Formulario() {
  const entrar = useEntrar()
  const [visible, setVisible] = useState(false)
  const { register, handleSubmit, setFocus, formState } = useForm<Credenciales>()
  const { errors } = formState

  const enviar = handleSubmit((datos) =>
    entrar.mutate(datos, { onError: () => setFocus('password', { shouldSelect: true }) }),
  )

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="username" className="font-medium">
          Usuario
        </label>
        <input
          id="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          maxLength={50}
          className={campoTexto}
          aria-invalid={Boolean(errors.username)}
          aria-describedby={errors.username && 'username-error'}
          {...register('username', { validate: (v) => v.trim() !== '' || 'Escribe tu usuario.' })}
        />
        <ErrorCampo id="username-error" mensaje={errors.username?.message} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="password" className="font-medium">
          Contraseña
        </label>
        <div className="relative">
          <input
            id="password"
            type={visible ? 'text' : 'password'}
            autoComplete="current-password"
            maxLength={200}
            className={`${campoTexto} pr-24`}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password && 'password-error'}
            {...register('password', { required: 'Escribe tu contraseña.' })}
          />
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="text-primario absolute inset-y-1 right-1 rounded-md px-3 text-sm font-medium"
          >
            {visible ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
        <ErrorCampo id="password-error" mensaje={errors.password?.message} />
      </div>
      <p role="alert" className="text-egreso text-sm empty:hidden">
        {entrar.error?.message}
      </p>
      <button type="submit" disabled={entrar.isPending} className={`${botonPrimario} w-full`}>
        {entrar.isPending ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  )
}

function ErrorCampo({ id, mensaje }: { id: string; mensaje?: string | undefined }) {
  if (!mensaje) return null
  return (
    <p id={id} className="text-egreso text-sm">
      {mensaje}
    </p>
  )
}
