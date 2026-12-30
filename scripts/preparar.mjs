// Crea .env con claves aleatorias (si no existe) y el esquema "finanzas" con sus roles.
// Se puede repetir sin riesgo: no borra ni reemplaza datos.
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const rutaEnv = join(raiz, '.env')

if (!existsSync(rutaEnv)) {
  const plantilla = readFileSync(join(raiz, '.env.example'), 'utf8')
  const texto = plantilla.replace(/^(FINANZAS_\w+_CLAVE)=$/gm, (_, k) => `${k}=${randomBytes(24).toString('hex')}`)
  writeFileSync(rutaEnv, texto, { mode: 0o600, flag: 'wx' })
  console.log('.env creado con claves nuevas')
}

const env = parseEnv(readFileSync(rutaEnv, 'utf8'))
for (const k of ['PG_CONTENEDOR', 'PG_ADMIN_USUARIO', 'PG_BD', 'FINANZAS_OWNER_CLAVE', 'FINANZAS_APP_CLAVE']) {
  if (!env[k]) {
    console.error(`Falta ${k} en .env`)
    process.exit(1)
  }
}

const r = spawnSync(
  'docker',
  [
    'exec', '-i', '-e', 'FINANZAS_OWNER_CLAVE', '-e', 'FINANZAS_APP_CLAVE',
    env.PG_CONTENEDOR, 'psql', '-X', '-q', '-U', env.PG_ADMIN_USUARIO, '-d', env.PG_BD,
  ],
  {
    input: readFileSync(join(raiz, 'infra/postgres/01-esquema.sql')),
    env: { ...process.env, ...env },
    stdio: ['pipe', 'inherit', 'inherit'],
  },
)
if (r.status !== 0) {
  console.error('No se pudo preparar la base.')
  process.exit(1)
}
console.log(`Esquema "finanzas" listo en ${env.PG_CONTENEDOR}/${env.PG_BD}`)
