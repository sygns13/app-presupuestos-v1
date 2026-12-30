/** El dinero se maneja en céntimos enteros; nunca con decimales. */
export const MAX_CENTIMOS = 99_999_999_999

export type Lectura = { ok: true; centimos: number | null } | { ok: false; motivo: string }

const mal = (motivo: string): Lectura => ({ ok: false, motivo })

/**
 * Lee lo que escribe una persona: 1200 · 1200.5 · 1200,50 · 1,200.50 · 1.200,50.
 * Un único separador seguido de 3 cifras es de miles. Vacío = null.
 */
export function leerImporte(texto: string, { negativo = false } = {}): Lectura {
  const limpio = texto.replace(/\s/g, '').replace('−', '-')
  if (limpio === '') return { ok: true, centimos: null }

  const m = /^(-?)([\d.,]*\d)$/.exec(limpio)
  if (!m) return mal('Escribe solo números, por ejemplo 1200.50.')
  const [, signo, numero = ''] = m
  if (signo && !negativo) return mal('El importe no puede ser negativo.')

  const partes = separar(numero)
  if (!partes) return mal('No se entiende el importe. Escríbelo así: 1200.50.')
  const [enteros, decimales] = partes
  if (decimales.length > 2) return mal('Usa como máximo 2 decimales.')

  const centimos = Number(enteros + decimales.padEnd(2, '0'))
  if (centimos > MAX_CENTIMOS) return mal('El máximo es 999,999,999.99.')
  return { ok: true, centimos: signo && centimos ? -centimos : centimos }
}

/** Devuelve [enteros, decimales] o null si los separadores no son coherentes. */
function separar(numero: string): [string, string] | null {
  const separadores = numero.match(/[.,]/g) ?? []
  const ultimo = separadores.at(-1)
  if (!ultimo) return [numero, '']

  const corte = numero.lastIndexOf(ultimo)
  const antes = numero.slice(0, corte)
  const despues = numero.slice(corte + 1)
  const esMiles = (n: string, sep: string) =>
    new RegExp(`^[1-9]\\d{0,2}(\\${sep}\\d{3})+$`).test(n)

  if (new Set(separadores).size === 2) {
    const miles = separadores[0]!
    return esMiles(antes, miles) ? [antes.replaceAll(miles, ''), despues] : null
  }
  if (esMiles(numero, ultimo)) return [numero.replaceAll(ultimo, ''), '']
  return separadores.length === 1 ? [antes || '0', despues] : null
}

const formato = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 120050 → "1,200.50"; los negativos usan el signo menos tipográfico. */
export const formatearImporte = (centimos: number) =>
  (centimos < 0 ? '−' : '') + formato.format(Math.abs(centimos) / 100)

export const MONEDAS = {
  PEN: { simbolo: 'S/.', nombre: 'Soles (S/.)' },
  USD: { simbolo: 'US$', nombre: 'Dólares (US$)' },
  EUR: { simbolo: '€', nombre: 'Euros (€)' },
} as const
export type Moneda = keyof typeof MONEDAS

export const formatearDinero = (centimos: number, moneda: Moneda) =>
  `${centimos < 0 ? '−' : ''}${MONEDAS[moneda].simbolo} ${formatearImporte(Math.abs(centimos))}`

/** "1200.50" (API) → 120050 */
export const desdeApi = (importe: string) => Math.round(Number(importe) * 100)

/** 120050 → "1200.50" (API) */
export function haciaApi(centimos: number) {
  const abs = String(Math.abs(centimos)).padStart(3, '0')
  return `${centimos < 0 ? '-' : ''}${abs.slice(0, -2)}.${abs.slice(-2)}`
}
