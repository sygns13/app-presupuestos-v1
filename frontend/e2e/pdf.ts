import type { Page } from '@playwright/test'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'

/** Medidas en puntos; `y` crece hacia arriba. */
export type Texto = { texto: string; x: number; fin: number; y: number; letra: number }
export type Pagina = { ancho: number; alto: number; filas: Texto[][] }

/** Imprime a PDF como lo haría el navegador y devuelve su texto, por página y por fila. */
export async function imprimir(page: Page): Promise<Pagina[]> {
  const datos = new Uint8Array(await page.pdf({ preferCSSPageSize: true }))
  const lectura = getDocument({ data: datos, verbosity: 0 })
  const pdf = await lectura.promise
  const paginas: Pagina[] = []
  for (let n = 1; n <= pdf.numPages; n++) {
    const pagina = await pdf.getPage(n)
    const { width: ancho, height: alto } = pagina.getViewport({ scale: 1 })
    const trozos = (await pagina.getTextContent()).items
      .flatMap((i) => ('str' in i && i.str.trim() ? [i] : []))
      .map((i) => {
        const [, , , letra, x, y] = i.transform as number[]
        return { texto: i.str, x: x!, fin: x! + i.width, y: y!, letra: Math.abs(letra!) }
      })
      .sort((a, b) => (Math.abs(a.y - b.y) > 1 ? b.y - a.y : a.x - b.x))
    const filas: Texto[][] = []
    for (const t of trozos) {
      const fila = filas.at(-1)
      const previo = fila?.at(-1)
      if (!fila || !previo || Math.abs(previo.y - t.y) > 1) filas.push([t])
      else if (t.x - previo.fin < 3) {
        // Mismo texto partido en trozos: "Ene" + "2027".
        const espacio = t.x - previo.fin > 0.8 && !/\s$/.test(previo.texto) ? ' ' : ''
        previo.texto += espacio + t.texto
        previo.fin = t.fin
      } else fila.push(t)
    }
    paginas.push({ ancho, alto, filas })
  }
  await lectura.destroy()
  return paginas
}

export const textos = (paginas: Pagina[]) =>
  paginas.map((p) => p.filas.map((f) => f.map((t) => t.texto.trim())))
