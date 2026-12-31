// Publica en el VPS el commit actual, o vuelve a una versión guardada allí. Ver docs/operacion.md.
// Uso: node scripts/desplegar.mjs [--version COMMIT]
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { createGzip } from 'node:zlib'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(raiz)
const env = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}
const salir = (mensaje) => {
  console.error(mensaje)
  process.exit(1)
}
for (const k of ['DOMINIO', 'VPS_SSH', 'VPS_RUTA', 'VPS_RED_PROXY', 'VPS_CERTIFICADOS'])
  if (!/^[\w@./-]+$/.test(env[k] ?? '')) salir(`Falta ${k} en .env, o tiene caracteres no válidos.`)
const { VPS_SSH: destino, VPS_RUTA: ruta } = env

function local(cmd, args, opciones = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], ...opciones })
  if (r.status !== 0) salir(`Falló: ${cmd} ${args[0]}`)
  return (r.stdout ?? '').trim()
}
/** Ejecuta un guion de bash en el VPS; se detiene al primer error. */
const remoto = (guion, ...args) =>
  local('ssh', [destino, 'bash', '-s', '--', ...args], {
    input: `set -euo pipefail\n${guion}`,
    stdio: ['pipe', 'pipe', 'inherit'],
  })
/** Envía la salida de un comando local a un comando del VPS. */
async function enviar(cmd, args, comandoRemoto, ...filtros) {
  const origen = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'] })
  const ssh = spawn('ssh', [destino, comandoRemoto], { stdio: ['pipe', 'inherit', 'inherit'] })
  const fin = (p) => new Promise((ok) => p.on('close', ok))
  const codigos = Promise.all([fin(origen), fin(ssh)])
  await pipeline(origen.stdout, ...filtros, ssh.stdin)
  if ((await codigos).some((c) => c !== 0)) salir(`Falló el envío: ${cmd} ${args[0]}`)
}

const i = process.argv.indexOf('--version')
const volver = i !== -1
const version = volver ? process.argv[i + 1] : local('git', ['rev-parse', '--short=10', 'HEAD'])
if (!/^[0-9a-f]{7,40}$/.test(version ?? '')) salir('Uso: node scripts/desplegar.mjs [--version COMMIT]')

if (volver) {
  remoto('test -f "$1/versiones/$2.tar.gz" || { echo "No está guardada. Hay:" >&2; ls "$1/versiones" >&2; exit 1; }', ruta, version)
} else {
  if (local('git', ['status', '--porcelain'])) salir('Hay cambios sin commit: se publica solo lo que está en git.')
  console.log(`1/4 Construir ${version}`)
  const imagenes = ['api', 'web'].map((n) => `finanzas/${n}:${version}`)
  local('docker', ['compose', '-f', 'compose.yaml', 'build', '--quiet'], {
    env: { ...process.env, ETIQUETA: version },
  })

  console.log('2/4 Enviar')
  remoto('mkdir -p "$1/versiones"; chmod 700 "$1/versiones"', ruta)
  await enviar('git', ['-c', 'core.autocrlf=false', 'archive', version, 'compose.yaml', 'compose.prod.yaml', 'infra/postgres'], `tar -x -C ${ruta}`)
  const archivo = `${ruta}/versiones/${version}.tar.gz`
  await enviar('docker', ['save', ...imagenes], `cat > ${archivo}.parcial && mv ${archivo}.parcial ${archivo}`, createGzip())

  // Solo la primera vez: secretos propios de producción, que no salen del VPS.
  if (remoto('test -f "$1/.env" && echo si || echo no', ruta) === 'no') {
    const clave = () => randomBytes(24).toString('hex')
    const texto = [
      'COMPOSE_FILE=compose.yaml:compose.prod.yaml',
      'ETIQUETA=',
      `DOMINIO=${env.DOMINIO}`,
      `RED_PROXY=${env.VPS_RED_PROXY}`,
      `CERTIFICADOS=${env.VPS_CERTIFICADOS}`,
      'PG_HOST=db',
      'PG_BD=finanzas',
      `POSTGRES_CLAVE=${clave()}`,
      `FINANZAS_OWNER_CLAVE=${clave()}`,
      `FINANZAS_APP_CLAVE=${clave()}`,
      `INGRESOS_SUGERIDOS='${(env.INGRESOS_SUGERIDOS ?? 'Sueldo,Otros ingresos').replaceAll("'", '')}'`,
      '',
    ].join('\n')
    local('ssh', [destino, `umask 077; set -C; cat > ${ruta}/.env`], { input: texto, stdio: ['pipe', 'pipe', 'inherit'] })
    console.log('    .env de producción creado')
  }
}

// Al volver atrás no se migra: la versión anterior no conoce las migraciones nuevas.
console.log(`${volver ? 'Volver a' : '3/4 Publicar'} ${version}`)
remoto(
  `cd "$1"; nueva=$2; migrar=$3
  anterior=$(sed -n 's/^ETIQUETA=//p' .env)
  docker load -q < "versiones/$nueva.tar.gz" >&2
  publicar() { ETIQUETA=$1 docker compose up -d --no-build --no-deps --wait --wait-timeout 90 api web </dev/null >&2; }
  if [ "$migrar" = si ]; then
    export ETIQUETA=$nueva
    docker compose up -d --wait db </dev/null >&2
    docker compose run --rm -T migrate </dev/null >&2
  fi
  if ! publicar "$nueva"; then
    ETIQUETA=$nueva docker compose logs --tail 30 api web >&2
    if [ -n "$anterior" ]; then echo "Se repone $anterior" >&2; publicar "$anterior"; fi
    exit 1
  fi
  sed -i "s/^ETIQUETA=.*/ETIQUETA=$nueva/" .env
  # Quedan la versión en marcha y las 2 anteriores.
  ls -t versiones/*.tar.gz | tail -n +4 | xargs -r rm --`,
  ruta, version, volver ? 'no' : 'si',
)

console.log(volver ? 'Comprobar' : '4/4 Comprobar')
local('node', ['scripts/humo.mjs', `https://${env.DOMINIO}`], { stdio: 'inherit' })
