import { ErrorApi } from '../../api/cliente'
import type { components } from '../../api/schema'
import { abrirHoja, cerrarHoja, faltaNombre, firmar, type Hoja } from '../../dominio/hoja'
import { mesesDelPeriodo, type Mes } from '../../dominio/periodo'

type Planilla = components['schemas']['Planilla']
type PlanillaContenido = components['schemas']['PlanillaContenido']

export const ESPERA_MS = 800
const REINTENTO_MAX_MS = 30_000

export type Estado =
  | { tipo: 'guardado' }
  | { tipo: 'guardando' }
  | { tipo: 'reintentando' }
  | { tipo: 'conflicto' }
  | { tipo: 'rechazado'; mensaje: string }

/** `meses`: el periodo. No se edita con la hoja; su lista solo cambia si cambia el periodo. */
export type Foto = { hoja: Hoja; meses: Mes[]; estado: Estado; avisos: string[] }

export type Conexion = {
  guardar: (contenido: PlanillaContenido) => Promise<Planilla>
  leer: () => Promise<Planilla>
  alGuardar?: (planilla: Planilla) => void
  alFallar?: (error: unknown) => void
}

/** Sin respuesta o 5xx: no se sabe si el servidor llegó a guardar. */
const esIncierto = (e: unknown) => !(e instanceof ErrorApi) || e.estado === 0 || e.estado >= 500

/**
 * Hoja en edición y su autoguardado. Vive fuera de React para que un cambio
 * pendiente se guarde aunque se salga de la pantalla.
 */
export class AlmacenHoja {
  private foto: Foto
  private version: number
  /** Firma del último contenido que el servidor confirmó. */
  private confirmada: string
  /** Firmas de envíos sin respuesta: alguno pudo haberse guardado. */
  private inciertas: string[] = []
  private temporizador: ReturnType<typeof setTimeout> | undefined
  private envio: Promise<void> | undefined
  private fallos = 0
  private eliminada = false
  private invalidas = new Map<string, string>()
  private oyentes = new Set<() => void>()
  /** Mientras el detalle está abierto no se adopta una versión nueva del servidor. */
  congelada = false

  constructor(
    planilla: Planilla,
    private readonly conexion: Conexion,
  ) {
    this.version = planilla.version
    this.confirmada = firmar(planilla)
    this.foto = {
      hoja: abrirHoja(planilla),
      meses: mesesDelPeriodo(planilla.mes_inicio, planilla.num_meses),
      estado: { tipo: 'guardado' },
      avisos: [],
    }
  }

  suscribir = (oyente: () => void) => {
    this.oyentes.add(oyente)
    return () => void this.oyentes.delete(oyente)
  }

  leer = () => this.foto

  /** Hay algo que se perdería al cerrar la ventana. */
  get pendiente() {
    if (this.eliminada) return false
    return this.foto.estado.tipo !== 'guardado' || this.foto.avisos.length > 0
  }

  cambiar = (cambio: (hoja: Hoja) => Hoja) => {
    const hoja = cambio(this.foto.hoja)
    if (hoja === this.foto.hoja) return
    const { tipo } = this.foto.estado
    // En conflicto no se guarda; reintentando, el próximo intento ya llevará este cambio.
    const seguir = tipo === 'conflicto' || tipo === 'reintentando'
    this.emitir({ hoja, ...(seguir ? {} : { estado: { tipo: 'guardando' } }) })
    if (!seguir) this.programar(ESPERA_MS)
  }

  /** Marca o desmarca una celda cuyo texto no se puede guardar. */
  marcar = (clave: string, motivo: string | null) => {
    if ((this.invalidas.get(clave) ?? null) === motivo) return
    if (motivo) this.invalidas.set(clave, motivo)
    else this.invalidas.delete(clave)
    this.emitir({})
  }

  /** Guarda ya lo pendiente. Devuelve si todo quedó guardado. */
  vaciar = async () => {
    await this.envio
    if (['guardando', 'reintentando', 'rechazado'].includes(this.foto.estado.tipo))
      await this.enviar()
    return !this.pendiente
  }

  /** Datos recién leídos del servidor: se adoptan solo si no hay nada propio en juego. */
  recibir = (planilla: Planilla) => {
    if (this.pendiente || this.congelada || this.envio || planilla.version <= this.version) return
    this.adoptar(planilla)
  }

  /** Descarta lo propio y toma la última versión del servidor. */
  recargar = async () => this.adoptar(await this.conexion.leer())

  /**
   * Hace un cambio que no es de contenido, como el periodo, y adopta lo que devuelve la API.
   * Antes hay que guardar todo lo propio: ver `vaciar`.
   */
  aplicar = async (accion: (version: number) => Promise<Planilla>) => {
    const planilla = await accion(this.version)
    this.adoptar(planilla)
    this.conexion.alGuardar?.(planilla)
  }

  private adoptar(planilla: Planilla) {
    clearTimeout(this.temporizador)
    this.temporizador = undefined
    this.version = planilla.version
    this.confirmada = firmar(planilla)
    this.inciertas = []
    this.fallos = 0
    const meses = mesesDelPeriodo(planilla.mes_inicio, planilla.num_meses)
    const igual = meses.join() === this.foto.meses.join()
    this.emitir({
      hoja: abrirHoja(planilla),
      meses: igual ? this.foto.meses : meses,
      estado: { tipo: 'guardado' },
    })
  }

  private emitir(cambios: Partial<Omit<Foto, 'avisos'>>) {
    const foto = { ...this.foto, ...cambios }
    const avisos = [...this.invalidas.values()]
    if (foto.hoja.conceptos.some(faltaNombre))
      avisos.push('Escribe el nombre del concepto que tiene importes.')
    this.foto = { ...foto, avisos }
    for (const oyente of this.oyentes) oyente()
  }

  private programar(ms: number) {
    clearTimeout(this.temporizador)
    this.temporizador = setTimeout(() => {
      this.temporizador = undefined
      void this.enviar()
    }, ms)
  }

  /** Un solo envío a la vez. Si ya hay uno, al terminar se envía lo que falte. */
  private enviar(): Promise<void> {
    this.envio ??= this.intentar().finally(() => {
      this.envio = undefined
    })
    return this.envio
  }

  private async intentar() {
    for (;;) {
      clearTimeout(this.temporizador)
      this.temporizador = undefined
      const contenido = cerrarHoja(this.foto.hoja)
      const firma = firmar(contenido)
      if (firma === this.confirmada && this.inciertas.length === 0) {
        this.emitir({ estado: { tipo: 'guardado' } })
        return
      }
      try {
        const planilla = await this.conexion.guardar({ version: this.version, ...contenido })
        this.confirmar(planilla.version, firma)
        this.conexion.alGuardar?.(planilla)
      } catch (e) {
        if (!(await this.recuperar(e, firma))) return
      }
      // Si se escribió mientras tanto, se espera la pausa del usuario o se envía ya.
      if (this.temporizador !== undefined) return
    }
  }

  private confirmar(version: number, firma: string) {
    this.version = version
    this.confirmada = firma
    this.inciertas = []
    this.fallos = 0
  }

  /** Devuelve true si se puede seguir enviando. */
  private async recuperar(error: unknown, firma: string): Promise<boolean> {
    if (esIncierto(error)) {
      this.inciertas.push(firma)
      return this.reintentar()
    }
    const e = error as ErrorApi
    if (e.estado === 409) {
      let actual: Planilla
      try {
        actual = await this.conexion.leer()
      } catch (alLeer) {
        if (esIncierto(alLeer)) return this.reintentar()
        return this.rechazar(alLeer as ErrorApi)
      }
      const suya = firmar(actual)
      if (actual.version === this.version + 1 && this.inciertas.includes(suya)) {
        // Era nuestro: se guardó y solo se perdió la respuesta.
        this.confirmar(actual.version, suya)
        return true
      }
      this.emitir({ estado: { tipo: 'conflicto' } })
      return false
    }
    return this.rechazar(e)
  }

  private reintentar() {
    this.emitir({ estado: { tipo: 'reintentando' } })
    this.programar(Math.min(1000 * 2 ** this.fallos++, REINTENTO_MAX_MS))
    return false
  }

  private rechazar(e: ErrorApi) {
    this.eliminada = e.estado === 404
    this.emitir({ estado: { tipo: 'rechazado', mensaje: e.campos.general ?? e.message } })
    this.conexion.alFallar?.(e)
    return false
  }
}
