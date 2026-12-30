// Genera los tipos TypeScript desde el OpenAPI. Con --comprobar solo compara.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const destino = join(raiz, 'frontend/src/api/schema.d.ts')
const requerir = createRequire(join(raiz, 'frontend/package.json'))
const generador = await import(pathToFileURL(requerir.resolve('openapi-typescript')).href)
const openapiTS = generador.default.default ?? generador.default
const { astToString } = generador.astToString ? generador : generador.default

const json = execFileSync('uv', ['run', '--frozen', 'python', '-m', 'app.openapi'], {
  cwd: join(raiz, 'backend'),
  encoding: 'utf8',
})
const nuevo = `// Generado por scripts/contrato.mjs. No editar.\n${astToString(await openapiTS(JSON.parse(json)))}`

if (process.argv.includes('--comprobar')) {
  const actual = existsSync(destino) ? readFileSync(destino, 'utf8').replaceAll('\r\n', '\n') : ''
  if (actual !== nuevo) {
    console.error('Tipos desfasados con la API. Ejecuta: node scripts/contrato.mjs')
    process.exit(1)
  }
  console.log('Contrato al día')
} else {
  writeFileSync(destino, nuevo)
  console.log('Tipos generados')
}
