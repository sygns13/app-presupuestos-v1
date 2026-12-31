// Comprueba un entorno ya desplegado. Uso: node scripts/humo.mjs http://localhost:5180
// Con HUMO_USUARIO y HUMO_CLAVE recorre además entrar, crear, anotar, leer y eliminar una planilla.
import { randomUUID } from 'node:crypto'
import { setTimeout as esperar } from 'node:timers/promises'

const base = process.argv[2]
if (!base) {
  console.error('Uso: node scripts/humo.mjs URL')
  process.exit(2)
}
const { origin, protocol, host } = new URL(base)
const https = protocol === 'https:'
const { HUMO_USUARIO: username, HUMO_CLAVE: password } = process.env

const pedir = (ruta, opciones) =>
  fetch(new URL(ruta, base), { signal: AbortSignal.timeout(8000), ...opciones })

const casos = {
  'web responde': async () => {
    const r = await pedir('/')
    return r.status === 200 && (await r.text()).includes('<title>Finanzas personales</title>')
  },
  'cabeceras de seguridad': async () => {
    const r = await Promise.all(['/', '/api/salud'].map((ruta) => pedir(ruta)))
    return r.every(
      ({ headers: h }) =>
        h.get('content-security-policy')?.includes("default-src 'self'") &&
        (!https || h.get('strict-transport-security')?.startsWith('max-age=')),
    )
  },
  'documentación de la API cerrada': async () => (await pedir('/api/docs')).status === 404,
  'API y BD sanas': async () => {
    const r = await pedir('/api/salud')
    return r.status === 200 && (await r.json()).estado === 'ok'
  },
}
if (https)
  casos['HTTP redirige a HTTPS'] = async () => {
    const r = await pedir(`http://${host}/`, { redirect: 'manual' })
    return [301, 308].includes(r.status) && r.headers.get('location')?.startsWith(`${origin}/`)
  }
if (username && password)
  casos['entrar, crear, anotar, leer y eliminar'] = async () => {
    const headers = { Origin: origin, 'Content-Type': 'application/json' }
    const api = async (method, ruta, cuerpo, esperado = 200) => {
      const r = await pedir(`/api${ruta}`, { method, headers, body: cuerpo && JSON.stringify(cuerpo) })
      if (r.status !== esperado) throw new Error(`${method} ${ruta}: ${r.status}`)
      return r
    }
    const galleta = (await api('POST', '/auth/login', { username, password })).headers.get('set-cookie')
    if (https && !/;\s*secure/i.test(galleta)) throw new Error('La cookie no es Secure')
    headers.Cookie = galleta.split(';')[0]
    const datos = { nombre: 'Comprobación', saldo_inicial: '0' }
    const nueva = { ...datos, mes_inicio: '2027-01', num_meses: 1, moneda: 'PEN' }
    const { id } = await (await api('POST', '/planillas', nueva, 201)).json()
    try {
      const montos = [{ id: randomUUID(), fecha: '2027-01-05', importe: '10.50' }]
      const conceptos = [{ id: randomUUID(), tipo: 'INGRESO', nombre: 'Prueba', montos }]
      await api('PUT', `/planillas/${id}`, { ...datos, version: 1, conceptos })
      const leida = await (await api('GET', `/planillas/${id}`)).json()
      if (leida.conceptos[0].montos[0].importe !== '10.50') throw new Error('No se leyó lo anotado')
    } finally {
      await api('DELETE', `/planillas/${id}`, undefined, 204)
      await api('POST', '/auth/logout', undefined, 204)
    }
    return true
  }

// Recién publicado, el proxy puede tardar en emitir el certificado: 30 s de margen entre todos.
let margen = https ? 6 : 0
let fallos = 0
for (const [nombre, probar] of Object.entries(casos)) {
  const intentar = () => probar().catch((e) => (console.error(String(e.cause ?? e)), false))
  let ok = await intentar()
  while (!ok && margen-- > 0) {
    await esperar(5000)
    ok = await intentar()
  }
  if (!ok) fallos++
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}`)
}
process.exitCode = fallos ? 1 : 0
