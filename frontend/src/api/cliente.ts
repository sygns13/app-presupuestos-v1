import type { components } from './schema'

type CuerpoError = components['schemas']['ErrorRespuesta']

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
    readonly campos: Record<string, string> = {},
    /** Meses afectados, en MONTOS_FUERA_DE_PERIODO. */
    readonly meses: string[] = [],
  ) {
    super(mensaje)
  }
}

export async function pedir<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/api${ruta}`, { signal: AbortSignal.timeout(20_000), ...opciones })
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
      cuerpo?.campos ?? {},
      cuerpo?.meses ?? [],
    )
  }
  return (r.status === 204 ? undefined : await r.json()) as T
}

export const enviar = <T>(metodo: 'POST' | 'PUT' | 'DELETE', ruta: string, cuerpo?: unknown) =>
  pedir<T>(ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  })
