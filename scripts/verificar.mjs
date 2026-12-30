// Puerta de calidad. Uso: node scripts/verificar.mjs [--paso 1|2|3]
// Cada paso ejecuta sus comprobaciones en paralelo; si un paso falla, no sigue.
import { spawn } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const back = join(raiz, 'backend')
const front = join(raiz, 'frontend')
const URL_TEST = 'http://localhost:5181'
const BD = 'finanzas_test'

// Entorno desechable: claves fijas, solo accesible desde esta máquina.
const envTest = {
  PG_HOST: 'db',
  PG_PUERTO: '5432',
  PG_BD: BD,
  FINANZAS_OWNER_CLAVE: 'owner-pruebas',
  FINANZAS_APP_CLAVE: 'app-pruebas',
  ETIQUETA: 'test',
  TEST_OWNER_URL: `postgresql+psycopg://finanzas_owner:owner-pruebas@127.0.0.1:5441/${BD}`,
  TEST_APP_URL: `postgresql+psycopg://finanzas_app:app-pruebas@127.0.0.1:5441/${BD}`,
  E2E_URL: URL_TEST,
}

const compose = (...args) => [
  'docker',
  ['compose', '-p', 'finanzas-test', '-f', 'compose.yaml', '-f', 'compose.test.yaml', ...args],
  raiz,
]
const py = (...args) => ['uv', ['run', '--frozen', ...args], back]
const js = (bin, ...args) => ['node', [join(front, 'node_modules', bin), ...args], front]

const pasos = {
  1: async () =>
    enParalelo({
      ruff: py('ruff', 'check', '.'),
      formato: py('ruff', 'format', '--check', '.'),
      mypy: py('mypy'),
      'pytest unidad': py('pytest', 'tests/unit'),
      eslint: js('eslint/bin/eslint.js', '.', '--max-warnings', '0'),
      tsc: js('typescript/bin/tsc', '--noEmit'),
      vitest: js('vitest/vitest.mjs', 'run'),
      'peso del JS': ['node', ['scripts/peso.mjs'], front],
      contrato: ['node', ['scripts/contrato.mjs', '--comprobar'], raiz],
    }),
  2: async () => {
    await limpiar()
    return (
      (await enParalelo({ 'BD de pruebas': compose('up', '-d', '--wait', 'db') })) &&
      (await enParalelo({
        'pytest integración': py('pytest', 'tests/integration'),
        'imágenes Docker': compose('build'),
        // Vulnerabilidades altas o críticas en lo que llega a producción.
        'npm audit': ['npm audit --omit=dev --audit-level=high', [], front, { shell: true }],
        'uv audit': ['uv', ['audit', '--frozen', '--no-dev'], back],
      }))
    )
  },
  3: async () => {
    // Datos limpios: no heredar los de integración.
    await limpiar()
    return (
      (await enParalelo({ 'entorno de pruebas': compose('up', '-d', '--build', '--wait', 'web') })) &&
      (await enParalelo({ humo: ['node', ['scripts/humo.mjs', URL_TEST], raiz] })) &&
      (await enParalelo({ playwright: js('@playwright/test/cli.js', 'test') }))
    )
  },
}

function ejecutar([cmd, args, cwd, opciones]) {
  return new Promise((resolver) => {
    let salida = ''
    const p = spawn(cmd, args, {
      cwd,
      env: { ...process.env, ...envTest },
      windowsHide: true,
      ...opciones,
    })
    p.stdout.on('data', (d) => (salida += d))
    p.stderr.on('data', (d) => (salida += d))
    p.on('error', (e) => resolver({ codigo: 1, salida: String(e) }))
    p.on('close', (codigo) => resolver({ codigo, salida }))
  })
}

async function enParalelo(comprobaciones) {
  const resultados = await Promise.all(
    Object.entries(comprobaciones).map(async ([nombre, orden]) => {
      const inicio = performance.now()
      const { codigo, salida } = await ejecutar(orden)
      const s = ((performance.now() - inicio) / 1000).toFixed(1)
      console.log(`${codigo === 0 ? 'OK   ' : 'FALLA'} ${nombre} (${s} s)`)
      return { nombre, codigo, salida }
    }),
  )
  const fallos = resultados.filter((r) => r.codigo !== 0)
  for (const f of fallos) console.log(`\n--- ${f.nombre} ---\n${f.salida}`)
  return fallos.length === 0
}

// Solo borra el proyecto Compose "finanzas-test".
const limpiar = () => ejecutar(compose('down', '-v', '--remove-orphans'))

const i = process.argv.indexOf('--paso')
const elegidos = i === -1 ? ['1', '2', '3'] : [process.argv[i + 1]]
if (elegidos.some((n) => !(n in pasos))) {
  console.error('Uso: node scripts/verificar.mjs [--paso 1|2|3]')
  process.exit(2)
}

let ok = true
for (const n of elegidos) {
  console.log(`\nPaso ${n}`)
  ok = await pasos[n]()
  if (!ok) break
}
if (elegidos.some((n) => n !== '1')) await limpiar()
console.log(ok ? '\nTodo en verde' : '\nHay fallos')
process.exitCode = ok ? 0 : 1
