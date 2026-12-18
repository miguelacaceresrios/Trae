// Servidor de TRÁE: sirve la web (carpeta dist) y la API en el mismo puerto.
//   npm run build      → compila la web
//   npm run servidor   → arranca en http://localhost:8787
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { respaldar, registrarError, CARPETA_RESPALDOS, CARPETA_FOTOS } from './basedatos.js'
import { ErrorTrae, abrirSesion, cerrarSesion, crearUsuario, iniciarSesion, limitar, usuarioDe } from './auth.js'
import * as reglas from './reglas.js'

const PUERTO = Number(process.env.PORT) || 8787
const WEB = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist')

// ---------- Tiempo real (Server-Sent Events) ----------
// Cada cambio avisa a todos los conectados; ellos recargan lo que pueden ver.
const oyentes = new Set()
function avisarCambio() {
  for (const res of oyentes) res.write('event: cambio\ndata: {}\n\n')
}
setInterval(() => {
  for (const res of oyentes) res.write(': latido\n\n')
}, 25000)

// ---------- Utilidades HTTP ----------

function responder(res, estado, cuerpo) {
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(cuerpo))
}

async function leerCuerpo(req, max = 100_000) {
  let datos = ''
  for await (const trozo of req) {
    datos += trozo
    if (datos.length > max) throw new ErrorTrae('Solicitud demasiado grande', 413)
  }
  if (!datos) return {}
  try {
    return JSON.parse(datos)
  } catch {
    throw new ErrorTrae('Solicitud inválida')
  }
}

const ipDe = (req) => String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()
const tokenDe = (req) => (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || null

// ---------- API ----------

async function api(req, res, ruta) {
  const token = tokenDe(req)
  const usuario = usuarioDe(token)
  const ip = ipDe(req)
  const M = req.method
  let m0

  if (M === 'GET' && ruta === '/eventos') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' })
    res.write(': conectado\n\n')
    oyentes.add(res)
    req.on('close', () => oyentes.delete(res))
    return
  }

  if (M === 'GET' && ruta === '/estado') return responder(res, 200, reglas.estado(usuario))
  if (M === 'GET' && (m0 = ruta.match(/^\/fotos\/([\w-]+\.(?:webp|jpg))$/))) {
    const archivo = join(CARPETA_FOTOS, m0[1])
    if (!existsSync(archivo)) throw new ErrorTrae('No encontrado', 404)
    res.writeHead(200, { 'Content-Type': TIPOS[extname(archivo)], 'Cache-Control': 'public, max-age=31536000, immutable' })
    return createReadStream(archivo).pipe(res)
  }
  if (M === 'GET' && ruta === '/salud') return responder(res, 200, { ok: true, hora: new Date().toISOString() })

  const cuerpo = M === 'POST' ? await leerCuerpo(req, ruta.startsWith('/fotos/') ? 450_000 : 100_000) : {}
  let m

  // Cliente (sin cuenta)
  if (M === 'POST' && ruta === '/pedidos') {
    limitar(`pedido:${ip}`, 12, 3600e3)
    const id = reglas.crearPedido(cuerpo)
    avisarCambio()
    return responder(res, 201, { id })
  }
  if (M === 'POST' && ruta === '/pedidos/ver') return responder(res, 200, reglas.verPedidos(cuerpo.ids))
  if (M === 'POST' && ruta === '/cupones/validar') {
    limitar(`cupon:${ip}`, 60, 600e3)
    return responder(res, 200, reglas.validarCupon(cuerpo))
  }
  if (M === 'POST' && (m = ruta.match(/^\/pedidos\/([\w-]+)\/cancelar$/))) {
    reglas.cancelarPorCliente(m[1])
    avisarCambio()
    return responder(res, 200, { ok: true })
  }

  // Sesión
  if (M === 'POST' && ruta === '/auth/login') {
    limitar(`login:${ip}`, 10, 15 * 60e3)
    return responder(res, 200, { token: iniciarSesion(cuerpo.email, cuerpo.password) })
  }
  if (M === 'POST' && ruta === '/auth/logout') {
    cerrarSesion(token)
    return responder(res, 200, { ok: true })
  }
  if (M === 'POST' && ruta === '/auth/registro-comercio') {
    limitar(`registro:${ip}`, 5, 3600e3)
    const id = crearUsuario({ email: cuerpo.email, password: cuerpo.password, nombre: cuerpo.nombre, telefono: cuerpo.telefono, rol: 'comercio' })
    reglas.crearComercioPendiente(id, cuerpo.comercio)
    avisarCambio()
    return responder(res, 201, { token: abrirSesion(id) })
  }

  // Paneles (requieren sesión)
  if (M === 'POST' && (m = ruta.match(/^\/pedidos\/([\w-]+)\/estado$/))) {
    reglas.cambiarEstado(usuario, m[1], cuerpo.estado)
    avisarCambio()
    return responder(res, 200, { ok: true })
  }
  if (M === 'POST' && (m = ruta.match(/^\/pedidos\/([\w-]+)\/domiciliario$/))) {
    reglas.asignarDomiciliario(usuario, m[1], cuerpo.domiciliarioId)
    avisarCambio()
    return responder(res, 200, { ok: true })
  }
  if (M === 'POST' && (m = ruta.match(/^\/guardar\/(\w+)$/))) {
    const id = reglas.guardar(usuario, m[1], cuerpo)
    avisarCambio()
    return responder(res, 200, { id })
  }
  if (M === 'POST' && (m = ruta.match(/^\/eliminar\/(\w+)$/))) {
    reglas.eliminar(usuario, m[1], cuerpo.id)
    avisarCambio()
    return responder(res, 200, { ok: true })
  }
  if (M === 'POST' && (m = ruta.match(/^\/fotos\/(comercios|productos)\/([\w-]+)$/))) {
    limitar(`foto:${usuario?.id || ip}`, 60, 3600e3)
    const foto = reglas.guardarFoto(usuario, m[1], m[2], cuerpo.datos)
    avisarCambio()
    return responder(res, 200, { foto })
  }
  if (M === 'POST' && ruta === '/usuarios/restablecer') {
    return responder(res, 200, reglas.restablecerClave(usuario, cuerpo.comercioId))
  }
  if (M === 'POST' && ruta === '/config') {
    reglas.guardarConfig(usuario, cuerpo)
    avisarCambio()
    return responder(res, 200, { ok: true })
  }

  throw new ErrorTrae('No encontrado', 404)
}

// ---------- Archivos de la web ----------

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
}

function servirArchivo(req, res, ruta) {
  let archivo = normalize(join(WEB, decodeURIComponent(ruta)))
  if (!archivo.startsWith(WEB)) archivo = join(WEB, 'index.html')
  if (!existsSync(archivo) || statSync(archivo).isDirectory()) archivo = join(WEB, 'index.html')
  if (!existsSync(archivo)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end('Falta compilar la web: ejecuta "npm run build".')
  }
  const inmutable = archivo.includes(`${join('dist', 'assets')}`)
  res.writeHead(200, {
    'Content-Type': TIPOS[extname(archivo)] || 'application/octet-stream',
    'Cache-Control': inmutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  createReadStream(archivo).pipe(res)
}

// ---------- Servidor ----------

const servidor = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  const ruta = new URL(req.url, 'http://x').pathname
  try {
    if (ruta.startsWith('/api/')) return await api(req, res, ruta.slice(4))
    if (req.method !== 'GET' && req.method !== 'HEAD') return responder(res, 405, { error: 'Método no permitido' })
    servirArchivo(req, res, ruta)
  } catch (e) {
    if (e instanceof ErrorTrae) return responder(res, e.estado, { error: e.message })
    registrarError(`${req.method} ${ruta}`, e)
    responder(res, 500, { error: 'Algo salió mal en el servidor. Intenta de nuevo.' })
  }
})

// Respaldo al arrancar y cada 24 horas
function respaldoDiario() {
  try {
    console.log('Respaldo guardado en', respaldar())
  } catch (e) {
    registrarError('respaldo', e)
  }
}
respaldoDiario()
setInterval(respaldoDiario, 24 * 3600e3)

servidor.listen(PUERTO, '0.0.0.0', () => {
  console.log(`TRÁE listo en http://localhost:${PUERTO}  (respaldos en ${CARPETA_RESPALDOS})`)
})

// Errores que no se atraparon: quedan en el registro antes de que el proceso se reinicie.
process.on('uncaughtException', (e) => {
  registrarError('proceso', e)
  process.exit(1)
})
