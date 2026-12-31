import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { formatearMarca, marcasEje, type Columna } from '../../dominio/grafico'
import { formatearDinero, type Moneda } from '../../dominio/importe'

export type PropsGrafico = { columnas: Columna[]; por: 'mes' | 'año'; moneda: Moneda }

const IZQUIERDA = 64
const DERECHA = 8
const ARRIBA = 18
const ABAJO = 24
/** Por debajo, el recuadro flotante taparía las barras: los valores van fijos encima. */
const ANGOSTO = 480
/** Lo que necesita cada nombre escrito al pie: "ene", "2027". */
const ANCHO_NOMBRE = { mes: 32, año: 40 }

/**
 * Barras de ingresos y egresos por mes o por año y, debajo, el acumulado si lo hay.
 * Va en otro panel porque puede ser mucho mayor y aplastaría las barras.
 * El egreso es una barra clara con contorno: se distingue también sin color.
 */
export default function Grafico({ columnas, por, moneda }: PropsGrafico) {
  const marco = useRef<HTMLDivElement>(null)
  const [ancho, setAncho] = useState(0)
  const [activo, setActivo] = useState<number | null>(null)

  useLayoutEffect(() => {
    const observador = new ResizeObserver(([e]) => setAncho(Math.floor(e!.contentRect.width)))
    observador.observe(marco.current!)
    return () => observador.disconnect()
  }, [])

  const banda = Math.max(0, ancho - IZQUIERDA - DERECHA) / columnas.length
  const centro = (i: number) => IZQUIERDA + banda * (i + 0.5)
  const dinero = (centimos: number) => formatearDinero(centimos, moneda)
  const filas = (i: number) => {
    const { ingresos, egresos, acumulado } = columnas[i]!
    const valores: [string, number][] = [
      ['Ingresos', ingresos],
      ['Egresos', egresos],
      ['Balance', ingresos - egresos],
    ]
    if (acumulado !== undefined) valores.push(['Acumulado', acumulado])
    return valores
  }
  const enTexto = (i: number) =>
    `${columnas[i]!.titulo}: ${filas(i)
      .map(([nombre, v]) => `${nombre.toLowerCase()} ${dinero(v)}`)
      .join(', ')}`

  function alPulsar(e: KeyboardEvent) {
    const i = activo ?? 0
    const ultimo = columnas.length - 1
    const destinos: Record<string, number> = {
      ArrowRight: Math.min(i + 1, ultimo),
      ArrowUp: Math.min(i + 1, ultimo),
      ArrowLeft: Math.max(i - 1, 0),
      ArrowDown: Math.max(i - 1, 0),
      Home: 0,
      End: ultimo,
    }
    const destino = destinos[e.key]
    if (destino === undefined) return
    e.preventDefault()
    setActivo(destino)
  }

  function alApuntar(x: number) {
    const i = Math.floor((x - marco.current!.getBoundingClientRect().left - IZQUIERDA) / banda)
    setActivo(i >= 0 && i < columnas.length ? i : null)
  }

  // Con el dedo no hay "salir": lo tocado se queda.
  const alSalir = (e: PointerEvent) => e.pointerType !== 'touch' && setActivo(null)
  const angosto = ancho < ANGOSTO
  const alCostado = Math.min(banda / 2, 30) + 4

  const comun = { ancho, banda, centro, columnas, minimo: ANCHO_NOMBRE[por], activo }
  const acumulado = columnas.flatMap((c) => c.acumulado ?? [])
  return (
    <div
      ref={marco}
      // Un deslizador sobre las columnas: con las flechas se lee lo mismo que con el ratón.
      role="slider"
      tabIndex={0}
      aria-label={`Gráfico por ${por}`}
      aria-valuemin={1}
      aria-valuemax={columnas.length}
      aria-valuenow={(activo ?? 0) + 1}
      aria-valuetext={enTexto(activo ?? 0)}
      onKeyDown={alPulsar}
      onFocus={() => setActivo((i) => i ?? 0)}
      onBlur={() => setActivo(null)}
      onPointerMove={(e) => alApuntar(e.clientX)}
      onPointerDown={(e) => alApuntar(e.clientX)}
      onPointerLeave={alSalir}
      className="relative touch-pan-y rounded-sm outline-offset-8 select-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <p className="font-medium">Ingresos y egresos por {por}</p>
        <p className="text-texto-suave flex gap-4 text-sm">
          <Leyenda clase="bg-ingreso">Ingresos</Leyenda>
          <Leyenda clase="border-egreso bg-egreso-claro border-[1.5px]">Egresos</Leyenda>
        </p>
      </div>
      {angosto && (
        <div
          className={`bg-fondo mt-2 rounded-lg px-3 py-2 text-sm ${acumulado.length ? 'min-h-31' : 'min-h-25'}`}
        >
          {activo === null ? (
            <p className="text-texto-suave">Toca un {por} para ver sus importes.</p>
          ) : (
            <Valores titulo={columnas[activo]!.titulo} filas={filas(activo)} dinero={dinero} />
          )}
        </div>
      )}
      <Panel {...comun} alto={190} valores={columnas.flatMap((c) => [c.ingresos, c.egresos])}>
        {(y) =>
          columnas.map((c, i) => {
            const grosor = Math.max(2, Math.min(24, banda * 0.36))
            return (
              <g key={c.titulo}>
                <Barra x={centro(i) - grosor - 1} ancho={grosor} base={y(0)} tope={y(c.ingresos)} clase="fill-ingreso" />
                <Barra x={centro(i) + 1} ancho={grosor} base={y(0)} tope={y(c.egresos)} contorno clase="fill-egreso-claro stroke-egreso" />
              </g>
            )
          })
        }
      </Panel>
      {acumulado.length > 0 && (
        <>
          <div className="mt-3 flex items-baseline justify-between gap-4">
            <p className="font-medium">Acumulado</p>
            <p className="text-texto-suave text-sm">
              Al final <span className="text-texto font-semibold">{dinero(acumulado.at(-1)!)}</span>
            </p>
          </div>
          <Panel {...comun} alto={140} valores={acumulado} tramos={3}>
            {(y) => {
              const puntos = acumulado.map((v, i) => [centro(i), y(v)] as const)
              return (
                <>
                  <polyline
                    points={puntos.map((p) => p.join()).join(' ')}
                    className="stroke-secundario fill-none stroke-2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {puntos.map(([cx, cy], i) => (
                    <circle key={i} cx={cx} cy={cy} r={activo === i ? 5 : 4} className="fill-secundario stroke-superficie stroke-2" />
                  ))}
                </>
              )
            }}
          </Panel>
        </>
      )}
      {activo !== null && !angosto && (
        <div
          className="rounded-tarjeta border-borde bg-superficie pointer-events-none absolute top-8 z-10 border px-3 py-2 text-sm shadow-md"
          style={
            centro(activo) < ancho / 2
              ? { left: centro(activo) + alCostado }
              : { right: ancho - centro(activo) + alCostado }
          }
        >
          <Valores titulo={columnas[activo]!.titulo} filas={filas(activo)} dinero={dinero} />
        </div>
      )}
    </div>
  )
}

type PropsValores = {
  titulo: string
  filas: readonly (readonly [nombre: string, centimos: number])[]
  dinero: (centimos: number) => string
}

const Valores = ({ titulo, filas, dinero }: PropsValores) => (
  <>
    <p className="text-texto-suave">{titulo}</p>
    <dl className="mt-1 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5">
      {filas.map(([nombre, v]) => (
        <div key={nombre} className="contents">
          <dt className="text-texto-suave">{nombre}</dt>
          <dd className="text-right font-semibold whitespace-nowrap tabular-nums">{dinero(v)}</dd>
        </div>
      ))}
    </dl>
  </>
)

const Leyenda = ({ clase, children }: { clase: string; children: string }) => (
  <span className="flex items-center gap-1.5">
    <span aria-hidden="true" className={`size-3 rounded-[3px] ${clase}`} />
    {children}
  </span>
)

type PropsPanel = {
  ancho: number
  alto: number
  banda: number
  centro: (i: number) => number
  columnas: Columna[]
  /** Ancho que necesita cada nombre al pie. */
  minimo: number
  activo: number | null
  valores: number[]
  tramos?: number
  /** Recibe la posición vertical de un valor. */
  children: (y: (centimos: number) => number) => ReactNode
}

/** Eje, nombres al pie y columna activa; lo demás lo dibuja cada gráfico. */
function Panel({
  ancho,
  alto,
  banda,
  centro,
  columnas,
  minimo,
  activo,
  valores,
  tramos,
  children,
}: PropsPanel) {
  const marcas = marcasEje(Math.min(...valores), Math.max(...valores), tramos)
  const [min, max] = [marcas[0]!, marcas.at(-1)!]
  const util = alto - ARRIBA - ABAJO
  // Si no caben todos los nombres, se salta algunos contando desde el último.
  const salto = Math.ceil(minimo / Math.max(banda, 1))
  const escrito = (c: Columna, i: number) =>
    salto === 1 ? c.corto : (c.inicial ?? ((columnas.length - 1 - i) % salto === 0 ? c.corto : ''))
  const y = (v: number) => ARRIBA + (max === min ? util : ((max - v) / (max - min)) * util)
  return (
    <svg width={ancho} height={alto} aria-hidden="true" className="block">
      {activo !== null && (
        <rect
          x={centro(activo) - banda / 2}
          y={ARRIBA}
          width={banda}
          height={util}
          className="fill-fondo"
        />
      )}
      {marcas.map((m) => (
        <g key={m}>
          <line
            x1={IZQUIERDA}
            x2={ancho - DERECHA}
            y1={y(m)}
            y2={y(m)}
            className={m === 0 ? 'stroke-borde-campo' : 'stroke-borde'}
          />
          <text
            x={IZQUIERDA - 8}
            y={y(m) + 4}
            textAnchor="end"
            className="fill-texto-suave text-xs tabular-nums"
          >
            {formatearMarca(m, marcas)}
          </text>
        </g>
      ))}
      {children(y)}
      {columnas.map((c, i) => (
        <text
          key={c.titulo}
          x={centro(i)}
          y={alto - 6}
          textAnchor="middle"
          className={`text-xs capitalize ${activo === i ? 'fill-texto font-semibold' : 'fill-texto-suave'}`}
        >
          {escrito(c, i)}
        </text>
      ))}
    </svg>
  )
}

type PropsBarra = {
  x: number
  ancho: number
  base: number
  tope: number
  contorno?: boolean
  clase: string
}

/** Barra desde la base, con el extremo redondeado. */
function Barra({ x, ancho, base, tope, contorno = false, clase }: PropsBarra) {
  if (base - tope < 0.5) return null
  // El contorno se dibuja hacia dentro: ambas barras miden lo mismo.
  const m = contorno ? 0.75 : 0
  const [izq, der, arriba] = [x + m, x + ancho - m, Math.min(tope + m, base)]
  const r = Math.min(4, (der - izq) / 2, base - arriba)
  const d = `M${izq},${base}V${arriba + r}Q${izq},${arriba} ${izq + r},${arriba}H${der - r}Q${der},${arriba} ${der},${arriba + r}V${base}Z`
  return <path d={d} strokeWidth={contorno ? 1.5 : undefined} className={clase} />
}
