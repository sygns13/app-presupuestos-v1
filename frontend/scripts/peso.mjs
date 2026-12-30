// S6-CA5 y CA6: tamaño del JS que se descarga al abrir la app.
import { gzipSync } from 'node:zlib'
import { build } from 'vite'

const MAXIMO_KB = 200
const { output } = await build({ logLevel: 'error', build: { write: false } })
const trozos = new Map(output.filter((o) => o.type === 'chunk').map((o) => [o.fileName, o]))

const iniciales = new Set()
const incluir = (nombre) => {
  if (iniciales.has(nombre)) return
  iniciales.add(nombre)
  trozos.get(nombre).imports.forEach(incluir)
}
incluir([...trozos.values()].find((c) => c.isEntry).fileName)

const kb = [...iniciales].reduce((s, n) => s + gzipSync(trozos.get(n).code).length, 0) / 1024
console.log(`JS inicial: ${kb.toFixed(0)} KB comprimido (máximo ${MAXIMO_KB})`)
const conGrafico = [...iniciales].some((n) =>
  Object.keys(trozos.get(n).modules).some((m) => m.endsWith('/Grafico.tsx')),
)
if (conGrafico) console.log('El gráfico está en el JS inicial')
process.exitCode = kb > MAXIMO_KB || conGrafico ? 1 : 0
