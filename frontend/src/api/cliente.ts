import type { components } from './schema'

type CuerpoError = components['schemas']['ErrorRespuesta']
export type Salud = components['schemas']['Salud']

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje)
  }
}

export async function pedir<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/api${ruta}`, opciones)
  } catch {
    throw new ErrorApi(0, 'SIN_CONEXION', 'No hay conexión con el servidor.')
  }
  if (!r.ok) {
    // Un 502 de nginx llega como HTML, no como JSON.
    const cuerpo = (await r.json().catch(() => null)) as CuerpoError | null
    throw new ErrorApi(
      r.status,
      cuerpo?.codigo ?? 'ERROR_SERVIDOR',
      cuerpo?.mensaje ?? 'El servidor no responde.',
    )
  }
  return (await r.json()) as T
}

export const obtenerSalud = () => pedir<Salud>('/salud')
