import type { AlmacenHoja } from './almacen'

/**
 * Hojas abiertas, o ya cerradas pero con cambios por guardar.
 * La clave incluye al usuario: nadie recibe la hoja pendiente de otra persona.
 */
type Entrada = { almacen: AlmacenHoja; usos: number }
const entradas = new Map<string, Entrada>()

export const claveHoja = (username: string, id: string) => `${username}/${id}`

export function hojaAbierta(clave: string, crear: () => AlmacenHoja | undefined) {
  const actual = entradas.get(clave)
  if (actual) return actual.almacen
  const almacen = crear()
  if (almacen) entradas.set(clave, { almacen, usos: 0 })
  return almacen
}

/** Marca la hoja como visible. Al dejar de estarlo, guarda lo pendiente y la suelta. */
export function retenerHoja(clave: string) {
  const entrada = entradas.get(clave)
  if (!entrada) return () => undefined
  entrada.usos++
  // Un rechazo anterior (p. ej. sesión vencida) puede haberse resuelto.
  if (entrada.almacen.leer().estado.tipo === 'rechazado') void entrada.almacen.vaciar()

  return () => {
    entrada.usos--
    const soltar = () => {
      if (entrada.usos > 0 || entradas.get(clave) !== entrada) return
      if (!entrada.almacen.pendiente) entradas.delete(clave)
    }
    // En otro turno: React puede volver a montar la pantalla enseguida.
    setTimeout(() => {
      if (entrada.usos > 0) return
      if (entrada.almacen.leer().estado.tipo === 'guardando') void entrada.almacen.vaciar()
      entrada.almacen.suscribir(soltar)
      soltar()
    })
  }
}

/** Guarda lo pendiente de una planilla. Devuelve si no queda nada por guardar. */
export async function guardarHoja(id: string) {
  for (const [clave, { almacen }] of entradas)
    if (clave.endsWith(`/${id}`)) return almacen.vaciar()
  return true
}

export const guardarHojas = () =>
  Promise.all(Array.from(entradas.values(), (e) => e.almacen.vaciar()))

/** Olvida las hojas de cualquier otro usuario. */
export function descartarHojas(salvoUsername?: string) {
  for (const clave of entradas.keys())
    if (salvoUsername === undefined || !clave.startsWith(`${salvoUsername}/`)) entradas.delete(clave)
}

window.addEventListener('beforeunload', (e) => {
  if (Array.from(entradas.values()).some((x) => x.almacen.pendiente)) e.preventDefault()
})

window.addEventListener('online', () => {
  for (const { almacen } of entradas.values())
    if (almacen.leer().estado.tipo === 'reintentando') void almacen.vaciar()
})
