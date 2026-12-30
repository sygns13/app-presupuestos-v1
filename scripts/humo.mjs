// Comprueba un entorno ya desplegado. Uso: node scripts/humo.mjs http://localhost:5180
const base = process.argv[2]
if (!base) {
  console.error('Uso: node scripts/humo.mjs URL')
  process.exit(2)
}

const pedir = (ruta) => fetch(new URL(ruta, base), { signal: AbortSignal.timeout(8000) })
const casos = {
  'web responde': async () => {
    const r = await pedir('/')
    return r.status === 200 && (await r.text()).includes('<title>Finanzas personales</title>')
  },
  'cabeceras de seguridad': async () => {
    const r = await Promise.all(['/', '/api/salud'].map(pedir))
    return r.every((x) => x.headers.get('content-security-policy')?.includes("default-src 'self'"))
  },
  'documentación de la API cerrada': async () => (await pedir('/api/docs')).status === 404,
  'API y BD sanas': async () => {
    const r = await pedir('/api/salud')
    return r.status === 200 && (await r.json()).estado === 'ok'
  },
}

let fallos = 0
for (const [nombre, probar] of Object.entries(casos)) {
  const ok = await probar().catch((e) => (console.error(String(e.cause ?? e)), false))
  if (!ok) fallos++
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}`)
}
process.exitCode = fallos ? 1 : 0
