// Utilidades para las pruebas: levanta un servidor TRÁE aislado
// (base de datos temporal y puerto libre) y ofrece atajos para la API.
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const ADMIN = { email: 'admin@prueba.test', password: 'clave-de-prueba' }

function puertoLibre() {
  return new Promise((ok, mal) => {
    const s = createServer()
    s.once('error', mal)
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => ok(port))
    })
  })
}

function herramienta(env, ...args) {
  const r = spawnSync(process.execPath, ['--no-warnings', join(RAIZ, 'server', 'herramientas.js'), ...args], { env, encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`Falló "${args[0]}": ${r.stderr || r.stdout}`)
}

// Cada llamada usa una IP distinta (los límites por IP no se cruzan entre pruebas).
let contadorIp = 0
export const ipNueva = () => {
  contadorIp++
  return `10.9.${(contadorIp >> 8) & 255}.${contadorIp & 255}`
}

// Celulares válidos y únicos: 3 + 9 dígitos.
let contadorTel = 0
export const celularNuevo = () => `3${String(100000000 + ++contadorTel).slice(-9)}`

export async function levantarServidor() {
  const datos = mkdtempSync(join(tmpdir(), 'trae-pruebas-'))
  const puerto = await puertoLibre()
  const env = { ...process.env, TRAE_DATOS: datos, PORT: String(puerto), TRAE_RESPALDO_COPIA: join(datos, 'copia-externa') }

  herramienta(env, 'admin', ADMIN.email, ADMIN.password, 'Admin pruebas')
  herramienta(env, 'sembrar')

  const proceso = spawn(process.execPath, ['--no-warnings', join(RAIZ, 'server', 'index.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] })
  let salida = ''
  proceso.stdout.on('data', (d) => (salida += d))
  proceso.stderr.on('data', (d) => (salida += d))

  const base = `http://127.0.0.1:${puerto}`
  const limite = Date.now() + 15000
  for (;;) {
    try {
      const r = await fetch(`${base}/api/salud`)
      if (r.ok) break
    } catch {}
    if (Date.now() > limite || proceso.exitCode !== null) throw new Error(`El servidor no arrancó:\n${salida}`)
    await new Promise((r) => setTimeout(r, 100))
  }

  async function api(ruta, { cuerpo, token, ip = ipNueva(), metodo, crudo } = {}) {
    const headers = { 'x-forwarded-for': ip }
    if (token) headers.authorization = `Bearer ${token}`
    if (cuerpo !== undefined || crudo !== undefined) headers['content-type'] = 'application/json'
    const r = await fetch(`${base}/api${ruta}`, {
      method: metodo || (cuerpo !== undefined || crudo !== undefined ? 'POST' : 'GET'),
      headers,
      body: crudo !== undefined ? crudo : cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    })
    const texto = await r.text()
    let datos
    try {
      datos = JSON.parse(texto)
    } catch {
      datos = texto
    }
    return { estado: r.status, datos, headers: r.headers }
  }

  async function apagar() {
    proceso.kill()
    await new Promise((r) => (proceso.exitCode !== null ? r() : proceso.once('exit', r)))
    rmSync(datos, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }

  return { base, api, apagar, datos }
}

// Fecha en Colombia (UTC-5) desplazada `dias` respecto a hoy, AAAA-MM-DD.
export const diaCO = (dias = 0) => new Date(Date.now() - 5 * 3600e3 + dias * 864e5).toISOString().slice(0, 10)
